// Pure TypeScript Lightning Network & Bitcoin Layer-2 Engine (edukasi):
// - BOLT #3 per-commitment secret generation (Appendix D) & key derivation (Appendix E):
//   generatePerCommitmentSecret, derivePubkeyFromBasepoint, deriveRevocationPubkey/Privkey.
// - Model output commitment yang dipisahkan: to_local / to_remote / offered HTLC / received HTLC,
//   dengan jalur revocation (CSV) dan batasan yang dinyatakan eksplisit — simulator ini TIDAK
//   membangun/menandatangani commitment transaction BOLT #3 secara lengkap dan bukan node Lightning.
// - Evaluasi breach berbasis output yang dapat disapu (bukan otomatis seluruh saldo kanal),
//   HTLC success/timeout dengan preimage+CLTV, cooperative vs force close, dan channel reserve
//   sebagai parameter negosiasi (bukan angka universal).
// References: BOLT #2, BOLT #3 (Appendices D & E), BOLT #4, BOLT #11, BIP 141, BIP 341

import { bytesToHex, hexToBytes, sha256, utf8ToBytes } from './hash';
import {
  SECP256K1_G,
  SECP256K1_N,
  bigIntToHex32,
  deriveSecp256k1Key,
  parseSecp256k1PublicKeyHex,
  pointAdd,
  validateSecp256k1PrivateKey,
  validateSecp256k1PrivateKeyHex,
  type ECPoint,
} from './secp256k1';
import { bytesToBigInt, pointMul } from './signatures';

export const L1_AVG_SEGWIT_TX_VB = 141; // P2WPKH 1-in 2-out ~141 vB
export const LN_CHANNEL_OPEN_VB = 154; // P2WSH 2-of-2 funding tx ~154 vB
export const LN_COOP_CLOSE_VB = 138; // Cooperative closing tx ~138 vB
export const LN_TAPROOT_COOP_CLOSE_VB = 111; // Taproot MuSig2 key-path close ~111 vB
// Contoh persen reserve yang umum dipakai implementasi saat negosiasi channel_reserve_satoshis
// di BOLT #2. Ini parameter per kanal/per node, BUKAN konstanta protokol universal 1%.
export const DEFAULT_CHANNEL_RESERVE_PCT = 1;

export const BOLT3_MAX_COMMITMENT_INDEX = (1n << 48n) - 1n;

/** Seed demo deterministik dari vektor Appendix E BOLT #3 (HANYA untuk pembelajaran). */
export const BOLT3_DEMO_SEED_HEX =
  '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
/** Revocation basepoint demo dari vektor Appendix E BOLT #3. */
export const BOLT3_DEMO_REVOCATION_BASEPOINT_HEX =
  '036d6caac248af96f6afa7f904f550253a0f3ef3f5aa2fe6838a95b216691468e2';

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function compressPoint(point: ECPoint): string {
  return `${point.y % 2n === 1n ? '03' : '02'}${bigIntToHex32(point.x)}`;
}

function parseHex32(hex: string): { bytes: Uint8Array; error?: string } {
  const clean = hex.trim().replace(/^0x/i, '').toLowerCase();
  if (!/^[0-9a-f]*$/.test(clean) || clean.length % 2 !== 0) {
    return { bytes: new Uint8Array(0), error: 'Harus heksadesimal genap 0–9/a–f (tanpa 0x).' };
  }
  const parsed = hexToBytes(clean);
  if (parsed.error || !parsed.bytes) {
    return { bytes: new Uint8Array(0), error: parsed.error ?? 'Hex tidak valid.' };
  }
  return { bytes: parsed.bytes };
}

function parseSecretScalar(
  hex: string,
  label: string
): { bytes: Uint8Array; value: bigint; error?: string } {
  const validation = validateSecp256k1PrivateKeyHex(hex);
  const parsed = parseHex32(hex);
  if (!validation.valid || validation.error || !validation.value) {
    return { bytes: new Uint8Array(0), value: 0n, error: validation.error ?? `${label} tidak valid.` };
  }
  if (parsed.bytes.length !== 32) {
    return { bytes: new Uint8Array(0), value: 0n, error: `${label} harus tepat 32 byte.` };
  }
  return { bytes: parsed.bytes, value: validation.value };
}

function parsePointHex(
  hex: string,
  label: string
): { point: ECPoint | null; bytes: Uint8Array; error?: string } {
  const result = parseSecp256k1PublicKeyHex(hex);
  if (!result.valid || !result.point) {
    return { point: null, bytes: new Uint8Array(0), error: `${label}: ${result.error ?? 'tidak valid.'}` };
  }
  const seed = hex.trim().replace(/^0x/i, '').toLowerCase();
  const parsed = parseHex32(seed);
  return { point: result.point, bytes: parsed.bytes };
}

// ---------------------------------------------------------------------------
// BOLT #3 — Per-commitment secret generation (Appendix D)
// ---------------------------------------------------------------------------

export interface PerCommitmentSecretResult {
  valid: boolean;
  error?: string;
  secretHex: string;
}

/**
 * generate_from_seed(seed, I) persis BOLT #3:
 *   P = seed
 *   for B in 47 down to 0: if B set in I: flip(B) in P; P = SHA256(P)
 * flip(B) membalik bit (B mod 8) dari byte (B div 8) — bit dihitung LSB-first per byte.
 * Indeks pertama yang dipakai protokol adalah 2^48-1, lalu menurun.
 */
export function generatePerCommitmentSecret(
  seedHex: string,
  index: bigint
): PerCommitmentSecretResult {
  const parsed = parseHex32(seedHex);
  if (parsed.error) return { valid: false, error: `Seed: ${parsed.error}`, secretHex: '' };
  if (parsed.bytes.length !== 32) {
    return { valid: false, error: 'Seed harus tepat 32 byte (64 karakter hex).', secretHex: '' };
  }
  if (typeof index !== 'bigint' || index < 0n || index > BOLT3_MAX_COMMITMENT_INDEX) {
    return {
      valid: false,
      error: 'Indeks commitment harus bilangan bulat 0..2^48-1.',
      secretHex: '',
    };
  }

  let p: Uint8Array = new Uint8Array(parsed.bytes);
  for (let b = 47; b >= 0; b -= 1) {
    if (((index >> BigInt(b)) & 1n) === 1n) {
      const byteIndex = Math.floor(b / 8);
      p[byteIndex] ^= 1 << (b % 8);
      p = sha256(p);
    }
  }
  return { valid: true, secretHex: bytesToHex(p) };
}

/** per_commitment_point = per_commitment_secret * G (compressed). */
export function perCommitmentPointFromSecret(secretHex: string): {
  valid: boolean;
  error?: string;
  pointHex: string;
} {
  const secret = parseSecretScalar(secretHex, 'Per-commitment secret');
  if (secret.error) return { valid: false, error: secret.error, pointHex: '' };
  const derived = deriveSecp256k1Key(secret.value);
  if (!derived.valid) return { valid: false, error: derived.error, pointHex: '' };
  return { valid: true, pointHex: derived.compressedHex };
}

// ---------------------------------------------------------------------------
// BOLT #3 — Key derivation (Appendix E)
//   pubkey  = basepoint + SHA256(per_commitment_point || basepoint) * G
//   revpubkey = revbase * SHA256(revbase || pcp) + pcp * SHA256(pcp || revbase)
// ---------------------------------------------------------------------------

export interface Bolt3PubkeyDerivationResult {
  valid: boolean;
  error?: string;
  pubkeyHex: string;
  tweakHex: string;
}

export function derivePubkeyFromBasepoint(
  perCommitmentPointHex: string,
  basepointHex: string
): Bolt3PubkeyDerivationResult {
  const pcp = parsePointHex(perCommitmentPointHex, 'Per-commitment point');
  if (pcp.error || !pcp.point) return { valid: false, error: pcp.error, pubkeyHex: '', tweakHex: '' };
  const base = parsePointHex(basepointHex, 'Basepoint');
  if (base.error || !base.point) return { valid: false, error: base.error, pubkeyHex: '', tweakHex: '' };

  const tweakBytes = sha256(concatBytes(pcp.bytes, base.bytes));
  const tweak = bytesToBigInt(tweakBytes) % SECP256K1_N;
  const tweakPoint = pointMul(tweak, SECP256K1_G);
  if (!tweakPoint) return { valid: false, error: 'Titik tweak tidak valid.', pubkeyHex: '', tweakHex: '' };
  const added = pointAdd(base.point, tweakPoint);
  if (!added) return { valid: false, error: 'Titik hasil penjumlahan tidak valid.', pubkeyHex: '', tweakHex: '' };
  return {
    valid: true,
    pubkeyHex: compressPoint(added),
    tweakHex: bytesToHex(tweakBytes),
  };
}

export interface Bolt3PrivkeyDerivationResult {
  valid: boolean;
  error?: string;
  privkeyHex: string;
}

/** privkey = basepoint_secret + SHA256(per_commitment_point || basepoint) (mod n). */
export function derivePrivkeyFromBasepointSecret(
  perCommitmentPointHex: string,
  basepointHex: string,
  basepointSecretHex: string
): Bolt3PrivkeyDerivationResult {
  const pcp = parsePointHex(perCommitmentPointHex, 'Per-commitment point');
  if (pcp.error) return { valid: false, error: pcp.error, privkeyHex: '' };
  const base = parsePointHex(basepointHex, 'Basepoint');
  if (base.error) return { valid: false, error: base.error, privkeyHex: '' };
  const secret = parseSecretScalar(basepointSecretHex, 'Basepoint secret');
  if (secret.error) return { valid: false, error: secret.error, privkeyHex: '' };

  const tweak = bytesToBigInt(sha256(concatBytes(pcp.bytes, base.bytes)));
  const priv = (secret.value + tweak) % SECP256K1_N;
  const check = validateSecp256k1PrivateKey(priv);
  if (!check.valid) {
    return { valid: false, error: `Privkey hasil derivasi tidak valid: ${check.error ?? 'di luar rentang.'}`, privkeyHex: '' };
  }
  return { valid: true, privkeyHex: bigIntToHex32(priv) };
}

export function deriveRevocationPubkey(
  revocationBasepointHex: string,
  perCommitmentPointHex: string
): Bolt3PubkeyDerivationResult {
  const revBase = parsePointHex(revocationBasepointHex, 'Revocation basepoint');
  if (revBase.error || !revBase.point) {
    return { valid: false, error: revBase.error, pubkeyHex: '', tweakHex: '' };
  }
  const pcp = parsePointHex(perCommitmentPointHex, 'Per-commitment point');
  if (pcp.error || !pcp.point) {
    return { valid: false, error: pcp.error, pubkeyHex: '', tweakHex: '' };
  }

  const hRevPcp = sha256(concatBytes(revBase.bytes, pcp.bytes));
  const hPcpRev = sha256(concatBytes(pcp.bytes, revBase.bytes));
  const term1 = pointMul(bytesToBigInt(hRevPcp) % SECP256K1_N, revBase.point);
  const term2 = pointMul(bytesToBigInt(hPcpRev) % SECP256K1_N, pcp.point);
  if (!term1 || !term2) {
    return { valid: false, error: 'Hasil perkalian skalar tidak valid.', pubkeyHex: '', tweakHex: '' };
  }
  const sum = pointAdd(term1, term2);
  if (!sum) return { valid: false, error: 'Revocation pubkey hasil penjumlahan tidak valid.', pubkeyHex: '', tweakHex: '' };
  return {
    valid: true,
    pubkeyHex: compressPoint(sum),
    tweakHex: `${bytesToHex(hRevPcp)}:${bytesToHex(hPcpRev)}`,
  };
}

/**
 * revocationprivkey = revbase_secret * SHA256(revbase || pcp)
 *                   + per_commitment_secret * SHA256(pcp || revbase)   (mod n)
 */
export function deriveRevocationPrivkey(
  revocationBasepointSecretHex: string,
  perCommitmentSecretHex: string,
  revocationBasepointHex: string,
  perCommitmentPointHex: string
): Bolt3PrivkeyDerivationResult {
  const revBase = parsePointHex(revocationBasepointHex, 'Revocation basepoint');
  if (revBase.error) return { valid: false, error: revBase.error, privkeyHex: '' };
  const pcp = parsePointHex(perCommitmentPointHex, 'Per-commitment point');
  if (pcp.error) return { valid: false, error: pcp.error, privkeyHex: '' };
  const revSecret = parseSecretScalar(revocationBasepointSecretHex, 'Revocation basepoint secret');
  if (revSecret.error) return { valid: false, error: revSecret.error, privkeyHex: '' };
  const pcpSecret = parseSecretScalar(perCommitmentSecretHex, 'Per-commitment secret');
  if (pcpSecret.error) return { valid: false, error: pcpSecret.error, privkeyHex: '' };

  const h1 = bytesToBigInt(sha256(concatBytes(revBase.bytes, pcp.bytes)));
  const h2 = bytesToBigInt(sha256(concatBytes(pcp.bytes, revBase.bytes)));
  const priv = (revSecret.value * h1 + pcpSecret.value * h2) % SECP256K1_N;
  const check = validateSecp256k1PrivateKey(priv);
  if (!check.valid) {
    return { valid: false, error: `Revocation privkey hasil derivasi tidak valid: ${check.error ?? 'di luar rentang.'}`, privkeyHex: '' };
  }
  return { valid: true, privkeyHex: bigIntToHex32(priv) };
}

// ---------------------------------------------------------------------------
// Model output commitment (perspektif pemilik commitment tx = "local")
// Bukan konstruksi transaksi BOLT #3 lengkap — hanya pemisahan jenis output,
// kondisi spend, dan status revocable agar breach tidak diklaim menyapu 100%.
// ---------------------------------------------------------------------------

export type CommitmentOutputKind = 'to_local' | 'to_remote' | 'offered_htlc' | 'received_htlc';

export interface CommitmentOutputModel {
  kind: CommitmentOutputKind;
  owner: 'local' | 'remote';
  amountSat: number;
  /** Dapat dibelanjakan pihak lawan segera lewat jalur revocation bila commitment dicabut. */
  revocable: boolean;
  /** Termasuk yang dapat disapu honest party pada skenario breach model ini. */
  sweepableOnBreach: boolean;
  conditions: string[];
}

export interface BuildCommitmentOutputsParams {
  localBalanceSat: number;
  remoteBalanceSat: number;
  offeredHtlcSat?: number;
  receivedHtlcSat?: number;
  /** Output di bawah batas ini tidak dibuat (masuk fee) — parameter dust_limit_satoshis BOLT #2. */
  dustLimitSat?: number;
  toSelfDelayBlocks?: number;
  offeredCltvExpiryHeight?: number;
  receivedCltvExpiryHeight?: number;
}

export interface BuildCommitmentOutputsResult {
  outputs: CommitmentOutputModel[];
  trimmedSat: number;
  totalIncludedSat: number;
}

export function buildCommitmentOutputs(
  params: BuildCommitmentOutputsParams
): BuildCommitmentOutputsResult {
  const dust = Math.max(0, Math.floor(params.dustLimitSat ?? 0));
  const delay = Math.max(0, Math.floor(params.toSelfDelayBlocks ?? 144));
  const outputs: CommitmentOutputModel[] = [];
  let trimmedSat = 0;

  const push = (output: CommitmentOutputModel) => {
    if (output.amountSat <= 0) return;
    if (output.amountSat < dust) {
      trimmedSat += output.amountSat;
      return;
    }
    outputs.push(output);
  };

  push({
    kind: 'to_local',
    owner: 'local',
    amountSat: Math.floor(params.localBalanceSat),
    revocable: true,
    sweepableOnBreach: true,
    conditions: [
      `OP_IF <revocationpubkey> OP_ELSE ${delay} OP_CSV OP_DROP <local_delayedpubkey> OP_ENDIF OP_CHECKSIG`,
      'Jalur normal: spend setelah CSV to_self_delay dengan local_delayedsig.',
      'Jalur penalty: revocation_sig segera (tanpa menunggu CSV) bila commitment ini sudah dicabut.',
    ],
  });
  push({
    kind: 'to_remote',
    owner: 'remote',
    amountSat: Math.floor(params.remoteBalanceSat),
    revocable: false,
    sweepableOnBreach: false,
    conditions: [
      'Milik remote — dibelanjakan remote dengan remotepubkey-nya sendiri.',
      'Bukan output yang dapat disapu local lewat revocation; pada breach, remote memang berhak atas bagian ini.',
    ],
  });
  if ((params.offeredHtlcSat ?? 0) > 0) {
    push({
      kind: 'offered_htlc',
      owner: 'local',
      amountSat: Math.floor(params.offeredHtlcSat ?? 0),
      revocable: true,
      sweepableOnBreach: true,
      conditions: [
        `HTLC yang ditawarkan local; klaim remote lewat preimage sebelum CLTV${params.offeredCltvExpiryHeight ? ` #${params.offeredCltvExpiryHeight}` : ''}, refund ke local lewat htlc-timeout sesudahnya.`,
        'Pada commitment yang dicabut, output HTLC tahap kedua juga tunduk pada jalur revocation (disederhanakan di model ini).',
      ],
    });
  }
  if ((params.receivedHtlcSat ?? 0) > 0) {
    push({
      kind: 'received_htlc',
      owner: 'remote',
      amountSat: Math.floor(params.receivedHtlcSat ?? 0),
      revocable: true,
      sweepableOnBreach: true,
      conditions: [
        `HTLC yang diterima local; klaim local lewat preimage sebelum CLTV${params.receivedCltvExpiryHeight ? ` #${params.receivedCltvExpiryHeight}` : ''}, refund ke remote lewat htlc-timeout sesudahnya.`,
        'Pada commitment yang dicabut, output HTLC tahap kedua juga tunduk pada jalur revocation (disederhanakan di model ini).',
      ],
    });
  }

  return {
    outputs,
    trimmedSat,
    totalIncludedSat: outputs.reduce((sum, output) => sum + output.amountSat, 0),
  };
}

// ---------------------------------------------------------------------------
// Channel state & breach evaluation (model edukasi berbasis output)
// ---------------------------------------------------------------------------

export interface ChannelStateSnapshot {
  commitmentIndex: number;
  aliceSat: number;
  bobSat: number;
  /** @deprecated Label lama — sekarang berisi revocationpubkey BOLT #3 terpotong/deprecated. Gunakan revocationPubkeyHex. */
  revocationHashHex: string;
  revocationPubkeyHex?: string;
  perCommitmentPointHex?: string;
  lastAction: string;
}

export interface BreachEvaluation {
  cheater: 'Alice' | 'Bob';
  broadcastedIndex: number;
  latestIndex: number;
  isOldState: boolean;
  penaltyTriggered: boolean;
  /** Alias lama dari sweepableSat untuk kompatibilitas pemanggil lama. */
  sweptSat: number;
  /** Hanya output revocable milik cheater pada commitment yang disiarkan — BUKAN seluruh saldo kanal. */
  sweepableSat: number;
  totalChannelSat: number;
  sweepableOutputs: CommitmentOutputModel[];
  nonSweepableOutputs: CommitmentOutputModel[];
  honestParty: 'Alice' | 'Bob';
  summary: string;
}

/**
 * Evaluasi breach model edukasi. Bila `broadcastOutputs` tidak diberikan, output
 * diestimasi dari saldo state yang disiarkan: to_local milik cheater adalah bagian
 * yang dapat disapu lewat revocation; to_remote milik pihak jujur tetap miliknya.
 */
export function evaluateChannelBreach(
  states: ChannelStateSnapshot[],
  broadcastIndex: number,
  cheater: 'Alice' | 'Bob',
  broadcastOutputs?: CommitmentOutputModel[]
): BreachEvaluation {
  const latest = states[states.length - 1];
  const broadcasted =
    states.find((s) => s.commitmentIndex === broadcastIndex) ?? latest;
  const honestParty = cheater === 'Alice' ? 'Bob' : 'Alice';
  const totalChannelSat = Math.max(0, Math.floor(broadcasted.aliceSat + broadcasted.bobSat));

  const outputsForSummary = (list: CommitmentOutputModel[]) =>
    list.map((o) => `${o.kind} ${o.amountSat.toLocaleString('id-ID')} sat`).join(', ');

  if (broadcasted.commitmentIndex < latest.commitmentIndex) {
    const estimated = buildCommitmentOutputs({
      localBalanceSat: cheater === 'Alice' ? broadcasted.aliceSat : broadcasted.bobSat,
      remoteBalanceSat: cheater === 'Alice' ? broadcasted.bobSat : broadcasted.aliceSat,
    });
    const allOutputs = broadcastOutputs ?? estimated.outputs;
    const sweepableOutputs = allOutputs.filter((o) => o.sweepableOnBreach);
    const nonSweepableOutputs = allOutputs.filter((o) => !o.sweepableOnBreach);
    const sweepableSat = sweepableOutputs.reduce((sum, o) => sum + o.amountSat, 0);
    const nonSweepableSat = nonSweepableOutputs.reduce((sum, o) => sum + o.amountSat, 0);

    return {
      cheater,
      broadcastedIndex: broadcasted.commitmentIndex,
      latestIndex: latest.commitmentIndex,
      isOldState: true,
      penaltyTriggered: true,
      sweptSat: sweepableSat,
      sweepableSat,
      totalChannelSat,
      sweepableOutputs,
      nonSweepableOutputs,
      honestParty,
      summary:
        `${cheater} menyiarkan Commitment #${broadcasted.commitmentIndex} yang sudah dicabut (state terbaru #${latest.commitmentIndex}). ` +
        `${honestParty} dapat menyapu output revocable milik ${cheater} pada commitment itu saja: ${outputsForSummary(sweepableOutputs) || 'tidak ada'} ` +
        `(total ${sweepableSat.toLocaleString('id-ID')} sat). Bagian ${honestParty} sendiri pada commitment yang disiarkan ` +
        `(${outputsForSummary(nonSweepableOutputs) || 'tidak ada'}; ${nonSweepableSat.toLocaleString('id-ID')} sat) tetap milik ${honestParty} — ` +
        `jadi jumlah yang direbut bergantung pada isi commitment yang dicabut, bukan otomatis seluruh saldo kanal ${totalChannelSat.toLocaleString('id-ID')} sat.`,
    };
  }

  return {
    cheater,
    broadcastedIndex: broadcasted.commitmentIndex,
    latestIndex: latest.commitmentIndex,
    isOldState: false,
    penaltyTriggered: false,
    sweptSat: 0,
    sweepableSat: 0,
    totalChannelSat,
    sweepableOutputs: [],
    nonSweepableOutputs: broadcastOutputs ?? [],
    honestParty,
    summary: `State #${broadcasted.commitmentIndex} adalah Commitment terbaru (sah). Pada force close yang sah, to_local tetap menunggu CSV to_self_delay; tidak ada jalur penalty yang terpicu.`,
  };
}

// ---------------------------------------------------------------------------
// HTLC success / timeout dengan preimage + CLTV (model per-hop)
// ---------------------------------------------------------------------------

export function verifyHtlcPreimage(preimageHex: string, paymentHashHex: string): boolean {
  const preimage = parseHex32(preimageHex);
  const hash = parseHex32(paymentHashHex);
  if (preimage.error || hash.error || hash.bytes.length !== 32) return false;
  return bytesToHex(sha256(preimage.bytes)) === bytesToHex(hash.bytes);
}

export interface HtlcOutcomeInput {
  paymentHashHex: string;
  preimageHex?: string;
  cltvExpiryHeight: number;
  currentHeight: number;
}

export interface HtlcOutcomeEvaluation {
  outcome: 'success' | 'pending' | 'timeout';
  preimageValid: boolean | null;
  receiverCanClaim: boolean;
  senderRefunded: boolean;
  reason: string;
}

export function evaluateHtlcOutcome(input: HtlcOutcomeInput): HtlcOutcomeEvaluation {
  const hash = parseHex32(input.paymentHashHex);
  if (hash.error || hash.bytes.length !== 32) {
    return {
      outcome: 'pending',
      preimageValid: null,
      receiverCanClaim: false,
      senderRefunded: false,
      reason: 'Payment hash harus tepat 32 byte; HTLC tidak dapat dievaluasi.',
    };
  }

  if (input.currentHeight >= input.cltvExpiryHeight) {
    return {
      outcome: 'timeout',
      preimageValid: input.preimageHex ? verifyHtlcPreimage(input.preimageHex, input.paymentHashHex) : null,
      receiverCanClaim: false,
      senderRefunded: true,
      reason: `Tinggi blok saat ini (${input.currentHeight}) sudah mencapai/melewati CLTV expiry #${input.cltvExpiryHeight}: jalur timeout berlaku dan dana kembali ke pengirim lewat htlc-timeout.`,
    };
  }

  if (!input.preimageHex) {
    return {
      outcome: 'pending',
      preimageValid: null,
      receiverCanClaim: false,
      senderRefunded: false,
      reason: `Preimage belum diungkap dan CLTV #${input.cltvExpiryHeight} belum tercapai: HTLC masih terkunci (pending).`,
    };
  }

  if (verifyHtlcPreimage(input.preimageHex, input.paymentHashHex)) {
    return {
      outcome: 'success',
      preimageValid: true,
      receiverCanClaim: true,
      senderRefunded: false,
      reason: 'SHA-256(preimage) cocok dengan payment hash sebelum CLTV expiry: penerima dapat mengklaim lewat htlc-success.',
    };
  }
  return {
    outcome: 'pending',
    preimageValid: false,
    receiverCanClaim: false,
    senderRefunded: false,
    reason: 'Preimage yang diberikan tidak cocok dengan payment hash: klaim ditolak; bila sampai CLTV, dana kembali ke pengirim (timeout).',
  };
}

// ---------------------------------------------------------------------------
// Cooperative close vs force close (deskripsi model)
// ---------------------------------------------------------------------------

export type ChannelCloseKind = 'cooperative' | 'force';

export interface ChannelCloseDescription {
  kind: ChannelCloseKind;
  requiresCounterpartySignature: boolean;
  onchainTransactions: string[];
  csvDelayRequired: boolean;
  revokedStatePenaltyPossible: boolean;
  summary: string;
}

export function describeCloseKind(kind: ChannelCloseKind): ChannelCloseDescription {
  if (kind === 'cooperative') {
    return {
      kind,
      requiresCounterpartySignature: true,
      onchainTransactions: ['funding tx (sudah ada)', 'closing tx yang ditandatangani kedua pihak'],
      csvDelayRequired: false,
      revokedStatePenaltyPossible: false,
      summary:
        'Cooperative close: kedua pihak menandatangani closing transaction dengan saldo final terbaru — tidak ada CSV to_self_delay dan tidak ada jalur penalty karena state yang dicabut tidak disiarkan.',
    };
  }
  return {
    kind,
    requiresCounterpartySignature: false,
    onchainTransactions: [
      'funding tx (sudah ada)',
      'commitment tx unilateral',
      'htlc-success / htlc-timeout tx bila ada HTLC in-flight',
      'sweep tx setelah CSV selesai',
    ],
    csvDelayRequired: true,
    revokedStatePenaltyPossible: true,
    summary:
      'Force close: satu pihak menyiarkan commitment terbarunya tanpa tanda tangan lawan — to_local menunggu CSV to_self_delay dan HTLC diselesaikan lewat transaksi tahap kedua. Bila yang disiarkan adalah state lama yang dicabut, jalur revocation dapat menyapu output revocable milik penyiar.',
  };
}

/** Channel reserve = floor(kapasitas * persen), persen adalah parameter negosiasi BOLT #2. */
export function calculateChannelReserveSat(capacitySat: number, reservePercent = DEFAULT_CHANNEL_RESERVE_PCT): number {
  const cap = Math.max(0, Math.floor(capacitySat));
  const pct = Number.isFinite(reservePercent) ? reservePercent : 0;
  if (pct < 0 || pct > 100) return 0;
  return Math.floor((cap * pct) / 100);
}

// ---------------------------------------------------------------------------
// Multi-hop HTLC route (asumsi eksplisit: delta CLTV tetap & fee ppm per hop)
// ---------------------------------------------------------------------------

export interface HtlcHopSpec {
  hopIndex: number;
  from: string;
  to: string;
  amountSat: number;
  routingFeeSat: number;
  cltvExpiryHeight: number;
  cltvDelta: number;
}

export interface HtlcRouteResult {
  preimageSeed: string;
  preimageHex32: string;
  paymentHashHex32: string;
  hops: HtlcHopSpec[];
  totalRoutingFeeSat: number;
  totalSentByAliceSat: number;
  finalReceivedByDaveSat: number;
}

/**
 * Builds a real SHA-256 HTLC payment hash from a secret preimage and derives descending CLTV deltas
 * across Alice -> Bob -> Carol -> Dave so intermediate hops can never lose funds during claim.
 * Asumsi model ini: delta CLTV tetap 60/44/40 blok dan fee 500 ppm + 1 sat per hop perantara
 * (dapat diubah lewat parameter feePpm; delta CLTV adalah penyederhanaan edukasi).
 */
export function buildMultiHopHtlcRoute(
  preimageSeed: string,
  paymentAmountSat: number,
  currentBlockHeight: number,
  feePpm = 500
): HtlcRouteResult {
  const preimageBytes = sha256(utf8ToBytes(`preimage:${preimageSeed || 'satoshi-lightning'}`));
  const paymentHashBytes = sha256(preimageBytes);

  const safeAmount = Math.max(1000, Math.floor(paymentAmountSat));
  const carolFee = 1 + Math.floor((safeAmount * feePpm) / 1_000_000);
  const carolForward = safeAmount;
  const bobForward = carolForward + carolFee;
  const bobFee = 1 + Math.floor((bobForward * feePpm) / 1_000_000);
  const aliceSend = bobForward + bobFee;

  const delta3 = 40; // Carol -> Dave final CLTV delta
  const delta2 = 44; // Bob -> Carol delta
  const delta1 = 60; // Alice -> Bob delta

  const cltv3 = currentBlockHeight + delta3;
  const cltv2 = cltv3 + delta2;
  const cltv1 = cltv2 + delta1;

  const hops: HtlcHopSpec[] = [
    {
      hopIndex: 1,
      from: 'Alice',
      to: 'Bob',
      amountSat: aliceSend,
      routingFeeSat: bobFee,
      cltvExpiryHeight: cltv1,
      cltvDelta: delta1,
    },
    {
      hopIndex: 2,
      from: 'Bob',
      to: 'Carol',
      amountSat: bobForward,
      routingFeeSat: carolFee,
      cltvExpiryHeight: cltv2,
      cltvDelta: delta2,
    },
    {
      hopIndex: 3,
      from: 'Carol',
      to: 'Dave',
      amountSat: carolForward,
      routingFeeSat: 0,
      cltvExpiryHeight: cltv3,
      cltvDelta: delta3,
    },
  ];

  return {
    preimageSeed,
    preimageHex32: bytesToHex(preimageBytes),
    paymentHashHex32: bytesToHex(paymentHashBytes),
    hops,
    totalRoutingFeeSat: bobFee + carolFee,
    totalSentByAliceSat: aliceSend,
    finalReceivedByDaveSat: carolForward,
  };
}

/** Periksa rantai CLTV menurun ketat dan nominal antar-hop tidak naik (kecuali fee hop pertama). */
export function validateHtlcRouteDescent(hops: HtlcHopSpec[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  for (let i = 1; i < hops.length; i += 1) {
    if (!(hops[i].cltvExpiryHeight < hops[i - 1].cltvExpiryHeight)) {
      errors.push(`CLTV hop ${hops[i].hopIndex} harus lebih kecil dari hop sebelumnya.`);
    }
    if (hops[i].amountSat > hops[i - 1].amountSat) {
      errors.push(`Nominal hop ${hops[i].hopIndex} tidak boleh melebihi hop sebelumnya.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export interface ScalingComparisonResult {
  offchainPayments: number;
  feeRateSatVb: number;
  useTaprootClose: boolean;
  onchainAllVbytes: number;
  onchainAllFeeSat: number;
  l2LifecycleVbytes: number;
  l2LifecycleFeeSat: number;
  vbytesSavedPercent: number;
  effectiveFeePerL2TxSat: number;
  l1BlocksNeededIfAllOnchain: number;
}

export function calculateL2ScalingAmortization(
  offchainPayments: number,
  feeRateSatVb: number,
  useTaprootClose = false
): ScalingComparisonResult {
  const n = Math.max(1, Math.floor(offchainPayments));
  const rate = Math.max(1, Math.floor(feeRateSatVb));
  const onchainAllVbytes = n * L1_AVG_SEGWIT_TX_VB;
  const onchainAllFeeSat = onchainAllVbytes * rate;

  const closeVb = useTaprootClose ? LN_TAPROOT_COOP_CLOSE_VB : LN_COOP_CLOSE_VB;
  const l2LifecycleVbytes = LN_CHANNEL_OPEN_VB + closeVb;
  const l2LifecycleFeeSat = l2LifecycleVbytes * rate;

  const vbytesSavedPercent =
    onchainAllVbytes > 0
      ? Math.max(0, ((onchainAllVbytes - l2LifecycleVbytes) / onchainAllVbytes) * 100)
      : 0;
  const effectiveFeePerL2TxSat = l2LifecycleFeeSat / n;
  const l1BlocksNeededIfAllOnchain = onchainAllVbytes / 1_000_000;

  return {
    offchainPayments: n,
    feeRateSatVb: rate,
    useTaprootClose,
    onchainAllVbytes,
    onchainAllFeeSat,
    l2LifecycleVbytes,
    l2LifecycleFeeSat,
    vbytesSavedPercent,
    effectiveFeePerL2TxSat,
    l1BlocksNeededIfAllOnchain,
  };
}
