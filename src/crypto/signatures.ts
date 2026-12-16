import { bytesToHex, hexToBytes, sha256, sha256dFast, utf8ToBytes } from './hash';
import {
  bigIntToHex32,
  ECPoint,
  pointAdd,
  pointDouble,
  SECP256K1_G,
  SECP256K1_N,
  SECP256K1_P,
  secp256k1DecompressY,
} from './secp256k1';

// ============================================================================
// CATATAN KEAMANAN (wajib dibaca):
// Implementasi di file ini adalah replika edukasi. JavaScript BigInt TIDAK
// constant-time: hasil operasi bocor lewat timing/cache. JANGAN PERNAH
// memakai file ini dengan kunci privat / seed asli. Ini bukan wallet dan
// bukan production-grade; untuk dana nyata gunakan libsecp256k1 di Bitcoin
// Core / hardware wallet yang teraudit.
// ============================================================================

function mod(a: bigint, m: bigint): bigint {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modInv(a: bigint, m: bigint): bigint {
  let t = 0n;
  let newT = 1n;
  let r = m;
  let newR = mod(a, m);
  while (newR !== 0n) {
    const q = r / newR;
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1n) throw new Error('Invers modular tidak ada');
  return t < 0n ? t + m : t;
}

export function bytesToBigInt(bytes: Uint8Array): bigint {
  let acc = 0n;
  for (let i = 0; i < bytes.length; i++) {
    acc = (acc << 8n) | BigInt(bytes[i]);
  }
  return acc;
}

export function bigIntToBytes32(n: bigint): Uint8Array {
  const cleanHex = mod(n, 1n << 256n).toString(16).padStart(64, '0');
  return hexToBytes(cleanHex).bytes!;
}

export function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function writeU32LE(val: number): Uint8Array {
  const b = new Uint8Array(4);
  const v = new DataView(b.buffer);
  v.setUint32(0, val >>> 0, true);
  return b;
}

function writeU64LE(val: number | bigint): Uint8Array {
  const b = new Uint8Array(8);
  const v = new DataView(b.buffer);
  v.setBigUint64(0, BigInt(val), true);
  return b;
}

function writeCompactSize(n: number): Uint8Array {
  if (n < 0xfd) return new Uint8Array([n]);
  const b = new Uint8Array(3);
  b[0] = 0xfd;
  new DataView(b.buffer).setUint16(1, n, true);
  return b;
}

export function pointMul(k: bigint, base: ECPoint = SECP256K1_G): ECPoint | null {
  const scalar = mod(k, SECP256K1_N);
  if (scalar === 0n) return null;
  let acc: ECPoint | null = null;
  let addend: ECPoint | null = base;
  let s = scalar;
  while (s > 0n) {
    if (s & 1n) {
      acc = pointAdd(acc, addend, SECP256K1_P);
    }
    addend = pointDouble(addend, SECP256K1_P);
    s >>= 1n;
  }
  return acc;
}

export function liftX(xBytes32: Uint8Array): ECPoint | null {
  if (xBytes32.length !== 32) return null;
  const x = bytesToBigInt(xBytes32);
  if (x >= SECP256K1_P) return null;
  const xHex = bigIntToHex32(x);
  const decomp = secp256k1DecompressY(xHex, false);
  if (!decomp.valid) return null;
  return {
    x,
    y: BigInt('0x' + decomp.yHex),
  };
}

// BIP 340 / BIP 341 Tagged Hash: SHA256(SHA256(tag) || SHA256(tag) || msg)
export function taggedHash(tag: string, msg: Uint8Array): Uint8Array {
  const tagDigest = sha256(utf8ToBytes(tag));
  return sha256(concatBytes(tagDigest, tagDigest, msg));
}

// RFC 2104 HMAC-SHA256 (for deterministic RFC 6979 nonces)
export function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;
  let k = key;
  if (k.length > blockSize) {
    k = sha256(k);
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(k, 0);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = paddedKey[i] ^ 0x5c;
    iKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const innerHash = sha256(concatBytes(iKeyPad, message));
  return sha256(concatBytes(oKeyPad, innerHash));
}

// RFC 6979 section 2.3.4 (bits2octets): interpretasikan h1 sebagai integer
// dari bit-bit paling kiri sejumlah qlen (256 untuk secp256k1), kurangi mod q,
// lalu keluarkan sebagai int2octets 32 byte. Tanpa langkah ini hash yang
// kebetulan >= n akan menghasilkan nonce yang berbeda dari RFC 6979.
export function bits2octetsRfc6979(h1: Uint8Array): Uint8Array {
  const leftmost = h1.slice(0, 32);
  const z2 = mod(bytesToBigInt(leftmost), SECP256K1_N);
  return bigIntToBytes32(z2);
}

// RFC 6979 deterministic k generation for secp256k1 (HMAC-SHA256).
// privKeyBytes32 = int2octets(x); msgHash32 = h1 (hash pesan). Di dalam,
// h1 selalu dilewatkan bits2octets terlebih dahulu sesuai RFC 6979.
export function generateRfc6979Nonce(privKeyBytes32: Uint8Array, msgHash32: Uint8Array): bigint {
  const hashOctets = bits2octetsRfc6979(msgHash32);
  let v: Uint8Array = new Uint8Array(32).fill(0x01);
  let k: Uint8Array = new Uint8Array(32).fill(0x00);

  k = hmacSha256(k, concatBytes(v, new Uint8Array([0x00]), privKeyBytes32, hashOctets));
  v = hmacSha256(k, v);
  k = hmacSha256(k, concatBytes(v, new Uint8Array([0x01]), privKeyBytes32, hashOctets));
  v = hmacSha256(k, v);

  for (let attempt = 0; attempt < 64; attempt++) {
    v = hmacSha256(k, v);
    const candidate = bytesToBigInt(v);
    if (candidate >= 1n && candidate < SECP256K1_N) {
      return candidate;
    }
    k = hmacSha256(k, concatBytes(v, new Uint8Array([0x00])));
    v = hmacSha256(k, v);
  }
  throw new Error('Gagal menghasilkan nonce RFC 6979');
}

function encodeDerInt(val: bigint): Uint8Array {
  let hex = val.toString(16);
  if (hex.length % 2 === 1) hex = '0' + hex;
  const raw = hexToBytes(hex).bytes!;
  // If high bit is set, prepend 0x00 so DER treats it as positive integer
  if (raw[0] & 0x80) {
    return concatBytes(new Uint8Array([0x00]), raw);
  }
  return raw;
}

// --- Low-S dalam konteks Bitcoin (jangan disalahartikan sebagai hukum matematika) ---
// Pasangan (r, s) dan (r, n - s) DUA-DUANYA memenuhi persamaan verifikasi ECDSA.
// Yang membatasinya adalah aturan Bitcoin:
// - BIP 146 (SCRIPT_VERIFY_LOW_S) menjadikannya syarat KONSESUS untuk tanda
//   tangan di witness SegWit v0.
// - Untuk input legacy (pra-SegWit), tanda tangan high-S tetap diterima
//   konsensus, tetapi node menolaknya sebagai non-standard di lapisan relay
//   (kebijakan mempool, bukan konsensus).
// Penanda tangan edukasi di file ini SELALU menormalisasi ke low-S, sedangkan
// verifyEcdsaRaw di bawah adalah verifikasi matematis murni (menerima keduanya).
export const ECDSA_LOW_S_LIMIT = SECP256K1_N >> 1n;

export function isLowS(s: bigint): boolean {
  return s >= 1n && s <= ECDSA_LOW_S_LIMIT;
}

// Parse signature DER yang ketat (satu-satunya bentuk yang diterima stack
// Bitcoin untuk CHECKSIG). Byte sighash opsional di akhir (mis. 0x01) boleh
// ikut dan akan dipotong. Mengembalikan null untuk encoding apa pun yang
// tidak kanonis: panjang salah, r/s nol, integer negatif, atau padding 0x00
// yang tidak perlu.
export function parseDerSignature(derBytes: Uint8Array): { r: bigint; s: bigint } | null {
  const readInt = (start: number): { value: bigint; next: number } | null => {
    if (start + 2 > derBytes.length) return null;
    if (derBytes[start] !== 0x02) return null;
    const len = derBytes[start + 1];
    if (len === 0 || start + 2 + len > derBytes.length) return null;
    const raw = derBytes.slice(start + 2, start + 2 + len);
    if (raw[0] & 0x80) return null; // negatif: tidak valid untuk r/s
    if (raw[0] === 0x00) {
      // 0x00 hanya sah bila byte berikutnya punya bit tinggi (nilai positif besar)
      if (len === 1 || (raw[1] & 0x80) === 0) return null;
    }
    const value = bytesToBigInt(raw);
    if (value === 0n) return null;
    return { value, next: start + 2 + len };
  };

  if (derBytes.length < 8 || derBytes[0] !== 0x30) return null;
  const bodyLen = derBytes[1];
  const hasSighashByte = derBytes.length === bodyLen + 3;
  if (derBytes.length !== bodyLen + 2 && !hasSighashByte) return null;

  const rPart = readInt(2);
  if (!rPart) return null;
  const sPart = readInt(rPart.next);
  if (!sPart) return null;
  if (sPart.next !== 2 + bodyLen) return null;
  return { r: rPart.value, s: sPart.value };
}

export interface EcdsaSignatureResult {
  valid: boolean;
  error?: string;
  privKeyHex: string;
  pubKeyCompressedHex: string;
  msgHashHex: string;
  nonceKHex: string;
  rPointXHex: string;
  rPointYHex: string;
  rHex: string;
  sRawHex: string;
  sLowHex: string;
  wasLowSNormApplied: boolean;
  derCompactHex: string;
  derWithSighashHex: string;
  derByteLengthWithSighash: number;
  verifiedOk: boolean;
}

export function signAndVerifyEcdsa(
  privKeyBigInt: bigint,
  msgHash32: Uint8Array,
  sighashByte: number = 0x01,
  customNonceOverride?: bigint
): EcdsaSignatureResult {
  if (privKeyBigInt < 1n || privKeyBigInt >= SECP256K1_N) {
    return {
      valid: false,
      error: 'Kunci privat di luar rentang sah [1, n - 1].',
      privKeyHex: '',
      pubKeyCompressedHex: '',
      msgHashHex: bytesToHex(msgHash32),
      nonceKHex: '',
      rPointXHex: '',
      rPointYHex: '',
      rHex: '',
      sRawHex: '',
      sLowHex: '',
      wasLowSNormApplied: false,
      derCompactHex: '',
      derWithSighashHex: '',
      derByteLengthWithSighash: 0,
      verifiedOk: false,
    };
  }

  const privBytes = bigIntToBytes32(privKeyBigInt);
  const pubPt = pointMul(privKeyBigInt, SECP256K1_G)!;
  const pubPrefix = (pubPt.y & 1n) === 0n ? '02' : '03';
  const pubKeyCompressedHex = pubPrefix + bigIntToHex32(pubPt.x);

  const k =
    customNonceOverride && customNonceOverride >= 1n && customNonceOverride < SECP256K1_N
      ? customNonceOverride
      : generateRfc6979Nonce(privBytes, msgHash32);

  const R = pointMul(k, SECP256K1_G)!;
  const r = mod(R.x, SECP256K1_N);
  const z = mod(bytesToBigInt(msgHash32), SECP256K1_N);
  const kInv = modInv(k, SECP256K1_N);
  const sRaw = mod(kInv * (z + r * privKeyBigInt), SECP256K1_N);

  const halfN = ECDSA_LOW_S_LIMIT;
  const wasLowSNormApplied = sRaw > halfN;
  const sLow = wasLowSNormApplied ? SECP256K1_N - sRaw : sRaw;

  const rDer = encodeDerInt(r);
  const sDer = encodeDerInt(sLow);
  const seqBody = concatBytes(
    new Uint8Array([0x02, rDer.length]),
    rDer,
    new Uint8Array([0x02, sDer.length]),
    sDer
  );
  const derCompact = concatBytes(new Uint8Array([0x30, seqBody.length]), seqBody);
  const derWithSighash = concatBytes(derCompact, new Uint8Array([sighashByte & 0xff]));

  const verifiedOk = verifyEcdsaRaw(msgHash32, r, sLow, pubPt);

  return {
    valid: true,
    privKeyHex: bytesToHex(privBytes),
    pubKeyCompressedHex,
    msgHashHex: bytesToHex(msgHash32),
    nonceKHex: bigIntToHex32(k),
    rPointXHex: bigIntToHex32(R.x),
    rPointYHex: bigIntToHex32(R.y),
    rHex: bigIntToHex32(r),
    sRawHex: bigIntToHex32(sRaw),
    sLowHex: bigIntToHex32(sLow),
    wasLowSNormApplied,
    derCompactHex: bytesToHex(derCompact),
    derWithSighashHex: bytesToHex(derWithSighash),
    derByteLengthWithSighash: derWithSighash.length,
    verifiedOk,
  };
}

export function verifyEcdsaRaw(
  msgHash32: Uint8Array,
  r: bigint,
  s: bigint,
  pubPt: ECPoint
): boolean {
  if (r < 1n || r >= SECP256K1_N || s < 1n || s >= SECP256K1_N) return false;
  const z = mod(bytesToBigInt(msgHash32), SECP256K1_N);
  const w = modInv(s, SECP256K1_N);
  const u1 = mod(z * w, SECP256K1_N);
  const u2 = mod(r * w, SECP256K1_N);
  const p1 = pointMul(u1, SECP256K1_G);
  const p2 = pointMul(u2, pubPt);
  const RCheck = pointAdd(p1, p2, SECP256K1_P);
  if (!RCheck) return false;
  return mod(RCheck.x, SECP256K1_N) === r;
}

// Educational demonstration of catastrophic nonce reuse:
// When same k produces (r, s1) for z1 and (r, s2) for z2:
// k = (z1 - z2) / (s1 - s2) mod n, then d = (s1 * k - z1) / r mod n
export function recoverPrivateKeyFromNonceReuse(
  z1: bigint,
  z2: bigint,
  r: bigint,
  s1: bigint,
  s2: bigint
): { ok: boolean; recoveredKHex: string; recoveredPrivKeyHex: string; error?: string } {
  const sDiff = mod(s1 - s2, SECP256K1_N);
  if (sDiff === 0n || r === 0n) {
    return {
      ok: false,
      recoveredKHex: '',
      recoveredPrivKeyHex: '',
      error: 'Pesan 1 dan Pesan 2 identik sehingga s1 = s2.',
    };
  }
  const zDiff = mod(z1 - z2, SECP256K1_N);
  const k = mod(zDiff * modInv(sDiff, SECP256K1_N), SECP256K1_N);
  const d = mod((s1 * k - z1) * modInv(r, SECP256K1_N), SECP256K1_N);
  return {
    ok: true,
    recoveredKHex: bigIntToHex32(k),
    recoveredPrivKeyHex: bigIntToHex32(d),
  };
}

// BIP 340 Schnorr Signatures
export interface SchnorrBip340Result {
  valid: boolean;
  error?: string;
  privKeyInputHex: string;
  effectivePrivKeyHex: string;
  wasPrivNegatedForEvenY: boolean;
  xOnlyPubKeyHex: string;
  auxRandHex: string;
  msgHashHex: string;
  nonceKHex: string;
  rPointXHex: string;
  rPointYHex: string;
  wasNonceNegatedForEvenY: boolean;
  challengeEHex: string;
  sHex: string;
  signature64Hex: string;
  verifiedOk: boolean;
}

export function signAndVerifySchnorrBip340(
  privKeyBigInt: bigint,
  msg32: Uint8Array,
  auxRand32: Uint8Array = new Uint8Array(32)
): SchnorrBip340Result {
  if (privKeyBigInt < 1n || privKeyBigInt >= SECP256K1_N) {
    return {
      valid: false,
      error: 'Kunci privat di luar rentang sah [1, n - 1].',
      privKeyInputHex: '',
      effectivePrivKeyHex: '',
      wasPrivNegatedForEvenY: false,
      xOnlyPubKeyHex: '',
      auxRandHex: bytesToHex(auxRand32),
      msgHashHex: bytesToHex(msg32),
      nonceKHex: '',
      rPointXHex: '',
      rPointYHex: '',
      wasNonceNegatedForEvenY: false,
      challengeEHex: '',
      sHex: '',
      signature64Hex: '',
      verifiedOk: false,
    };
  }

  const P = pointMul(privKeyBigInt, SECP256K1_G)!;
  const pHasEvenY = (P.y & 1n) === 0n;
  const d = pHasEvenY ? privKeyBigInt : SECP256K1_N - privKeyBigInt;

  const dBytes = bigIntToBytes32(d);
  const pxBytes = bigIntToBytes32(P.x);
  const auxHash = taggedHash('BIP0340/aux', auxRand32);
  const tBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    tBytes[i] = dBytes[i] ^ auxHash[i];
  }

  const rand = taggedHash('BIP0340/nonce', concatBytes(tBytes, pxBytes, msg32));
  const kPrime = mod(bytesToBigInt(rand), SECP256K1_N);
  if (kPrime === 0n) {
    throw new Error('Nonce Schnorr bernilai nol');
  }

  const R = pointMul(kPrime, SECP256K1_G)!;
  const rHasEvenY = (R.y & 1n) === 0n;
  const k = rHasEvenY ? kPrime : SECP256K1_N - kPrime;
  const rxBytes = bigIntToBytes32(R.x);

  const eBytes = taggedHash('BIP0340/challenge', concatBytes(rxBytes, pxBytes, msg32));
  const e = mod(bytesToBigInt(eBytes), SECP256K1_N);
  const s = mod(k + e * d, SECP256K1_N);

  const sig64 = concatBytes(rxBytes, bigIntToBytes32(s));
  const verifiedOk = verifySchnorrBip340(pxBytes, msg32, sig64);

  return {
    valid: true,
    privKeyInputHex: bigIntToHex32(privKeyBigInt),
    effectivePrivKeyHex: bytesToHex(dBytes),
    wasPrivNegatedForEvenY: !pHasEvenY,
    xOnlyPubKeyHex: bytesToHex(pxBytes),
    auxRandHex: bytesToHex(auxRand32),
    msgHashHex: bytesToHex(msg32),
    nonceKHex: bigIntToHex32(k),
    rPointXHex: bytesToHex(rxBytes),
    rPointYHex: bigIntToHex32(R.y),
    wasNonceNegatedForEvenY: !rHasEvenY,
    challengeEHex: bigIntToHex32(e),
    sHex: bigIntToHex32(s),
    signature64Hex: bytesToHex(sig64),
    verifiedOk,
  };
}

// BIP 340 mengizinkan pesan dengan panjang apa pun (termasuk 0 byte sama
// seperti vektor uji resmi); parameter msg32 di bawah hanya nama historis.
export function verifySchnorrBip340(
  pxBytes32: Uint8Array,
  msg32: Uint8Array,
  sig64: Uint8Array
): boolean {
  if (pxBytes32.length !== 32 || sig64.length !== 64) return false;
  const P = liftX(pxBytes32);
  if (!P) return false;

  const rxBytes = sig64.slice(0, 32);
  const r = bytesToBigInt(rxBytes);
  const s = bytesToBigInt(sig64.slice(32, 64));
  if (r >= SECP256K1_P || s >= SECP256K1_N) return false;

  const eBytes = taggedHash('BIP0340/challenge', concatBytes(rxBytes, pxBytes32, msg32));
  const e = mod(bytesToBigInt(eBytes), SECP256K1_N);

  // R = s*G - e*P = s*G + (n - e)*P
  const sG = pointMul(s, SECP256K1_G);
  const negEP = pointMul(mod(SECP256K1_N - e, SECP256K1_N), P);
  const R = pointAdd(sG, negEP, SECP256K1_P);
  if (!R) return false;
  if ((R.y & 1n) !== 0n) return false;
  return R.x === r;
}

// Sighash Flag Simulator (BIP 143 SegWit v0 & BIP 341 Taproot TapSighash)
export type SighashBaseFlag = 'ALL' | 'NONE' | 'SINGLE' | 'DEFAULT';

export interface SighashInputItem {
  txidDisplayHex: string;
  vout: number;
  amountSat: number;
  sequence: number;
  scriptPubKeyHex: string;
}

export interface SighashOutputItem {
  label: string;
  amountSat: number;
  scriptPubKeyHex: string;
}

export interface SighashFieldBreakdown {
  name: string;
  byteCount: number;
  hex: string;
  committed: boolean;
  note: string;
}

export interface SighashComputationResult {
  scheme: 'legacy' | 'bip143' | 'bip341';
  sighashTypeByte: number;
  sighashLabel: string;
  preimageHex: string;
  preimageByteLength: number;
  sighashHex: string;
  fields: SighashFieldBreakdown[];
}

function txidToInternalBytes(displayHex: string): Uint8Array {
  const bytes = hexToBytes(displayHex).bytes ?? new Uint8Array(32);
  return new Uint8Array(bytes).reverse();
}

export function computeTransactionSighash(params: {
  // 'legacy' = sighash pra-SegWit (scriptSig diganti scriptCode, serialisasi
  // transaksi utuh). Dibedakan eksplisit dari BIP 143 dan BIP 341 karena
  // algoritme, batasan flag, dan bug historisnya berbeda.
  scheme: 'legacy' | 'bip143' | 'bip341';
  baseFlag: SighashBaseFlag;
  anyoneCanPay: boolean;
  version: number;
  locktime: number;
  inputIndex: number;
  inputs: SighashInputItem[];
  outputs: SighashOutputItem[];
  scriptCodeHex: string; // used for BIP 143 P2WPKH scriptCode (1976a914<20B>88ac)
}): SighashComputationResult {
  const {
    scheme,
    baseFlag,
    anyoneCanPay,
    version,
    locktime,
    inputIndex,
    inputs,
    outputs,
    scriptCodeHex,
  } = params;

  const baseCode =
    baseFlag === 'DEFAULT'
      ? 0x00
      : baseFlag === 'ALL'
      ? 0x01
      : baseFlag === 'NONE'
      ? 0x02
      : 0x03;

  const effectiveAnyoneCanPay = baseFlag === 'DEFAULT' ? false : anyoneCanPay;
  const sighashTypeByte = baseCode | (effectiveAnyoneCanPay ? 0x80 : 0x00);

  const labelParts: string[] = [
    baseFlag === 'DEFAULT' ? 'SIGHASH_DEFAULT (0x00)' : `SIGHASH_${baseFlag}`,
  ];
  if (effectiveAnyoneCanPay) labelParts.push('SIGHASH_ANYONECANPAY');
  const sighashLabel = labelParts.join(' | ');

  const currentIn = inputs[inputIndex] ?? inputs[0];

  if (scheme === 'legacy') {
    const isNone = baseFlag === 'NONE';
    const isSingle = baseFlag === 'SINGLE';
    const scriptCodeRaw = hexToBytes(scriptCodeHex).bytes ?? new Uint8Array(0);

    // Bug historis SIGHASH_SINGLE legacy: bila indeks input tidak punya
    // output pasangan, Bitcoin Core mengembalikan uint256(1) sebagai
    // sighash (bukan hash apa pun). Perilaku ini dipertahankan konsensus.
    if (isSingle && inputIndex >= outputs.length) {
      const one = new Uint8Array(32);
      one[0] = 0x01;
      return {
        scheme: 'legacy',
        sighashTypeByte,
        sighashLabel,
        preimageHex: '',
        preimageByteLength: 0,
        sighashHex: bytesToHex(one),
        fields: [
          {
            name: 'Bug historis SIGHASH_SINGLE',
            byteCount: 0,
            hex: '',
            committed: true,
            note: `inputIndex (${inputIndex}) >= jumlah output (${outputs.length}): sighash legacy = uint256(1). Ini bug lama yang tidak pernah diperbaiki demi kompatibilitas konsensus.`,
          },
        ],
      };
    }

    const keptIndices = effectiveAnyoneCanPay
      ? [inputIndex]
      : inputs.map((_, i) => i);

    const vinParts = keptIndices.map((i) => {
      const inp = inputs[i];
      const isCurrent = i === inputIndex;
      const scriptSig = isCurrent ? scriptCodeRaw : new Uint8Array(0);
      const sequence = isCurrent || (!isNone && !isSingle) ? inp.sequence : 0;
      return concatBytes(
        txidToInternalBytes(inp.txidDisplayHex),
        writeU32LE(inp.vout),
        writeCompactSize(scriptSig.length),
        scriptSig,
        writeU32LE(sequence)
      );
    });
    const vinPart = concatBytes(writeCompactSize(vinParts.length), ...vinParts);

    let voutPart: Uint8Array;
    if (isNone) {
      voutPart = writeCompactSize(0);
    } else if (isSingle) {
      const outs: Uint8Array[] = [];
      for (let i = 0; i <= inputIndex; i++) {
        if (i === inputIndex) {
          const spk = hexToBytes(outputs[i].scriptPubKeyHex).bytes ?? new Uint8Array(0);
          outs.push(concatBytes(writeU64LE(outputs[i].amountSat), writeCompactSize(spk.length), spk));
        } else {
          // Output sebelum indeks target dikosongkan (nilai 0, script kosong).
          outs.push(concatBytes(writeU64LE(0), writeCompactSize(0)));
        }
      }
      voutPart = concatBytes(writeCompactSize(outs.length), ...outs);
    } else {
      const outs = outputs.map((out) => {
        const spk = hexToBytes(out.scriptPubKeyHex).bytes ?? new Uint8Array(0);
        return concatBytes(writeU64LE(out.amountSat), writeCompactSize(spk.length), spk);
      });
      voutPart = concatBytes(writeCompactSize(outs.length), ...outs);
    }

    const nVersionBytes = writeU32LE(version);
    const nLocktimeBytes = writeU32LE(locktime);
    const sigTypeBytes = writeU32LE(sighashTypeByte);

    const preimage = concatBytes(vinPart, voutPart);
    const fullPreimage = concatBytes(nVersionBytes, preimage, nLocktimeBytes, sigTypeBytes);
    const digest = sha256dFast(fullPreimage).digestBytes;

    return {
      scheme: 'legacy',
      sighashTypeByte,
      sighashLabel,
      preimageHex: bytesToHex(fullPreimage),
      preimageByteLength: fullPreimage.length,
      sighashHex: bytesToHex(digest),
      fields: [
        {
          name: 'nVersion',
          byteCount: 4,
          hex: bytesToHex(nVersionBytes),
          committed: true,
          note: 'Versi transaksi selalu dikunci.',
        },
        {
          name: 'vin (scriptSig input ini = scriptCode, input lain kosong)',
          byteCount: vinPart.length,
          hex: bytesToHex(vinPart),
          committed: !effectiveAnyoneCanPay,
          note: effectiveAnyoneCanPay
            ? 'ANYONECANPAY: hanya input ini yang ada di vin; input lain bebas ditambah.'
            : 'Serialisasi transaksi legacy utuh dengan scriptCode menggantikan scriptSig input yang ditandatangani.',
        },
        {
          name: 'vout',
          byteCount: voutPart.length,
          hex: bytesToHex(voutPart),
          committed: !isNone,
          note: isNone
            ? 'SIGHASH_NONE: seluruh output dihapus — siapa pun boleh mengubah penerima.'
            : isSingle
            ? `SIGHASH_SINGLE: output dipotong sampai indeks #${inputIndex}; output sebelumnya dikosongkan.`
            : 'Seluruh daftar output dikunci.',
        },
        {
          name: 'nLockTime + sighashType',
          byteCount: 8,
          hex: bytesToHex(concatBytes(nLocktimeBytes, sigTypeBytes)),
          committed: true,
          note: 'Mengunci nLockTime serta 4 byte tipe sighash di akhir preimage legacy.',
        },
      ],
    };
  }

  if (scheme === 'bip143') {
    const zero32 = new Uint8Array(32);

    const prevoutsBuf = concatBytes(
      ...inputs.map((inp) => concatBytes(txidToInternalBytes(inp.txidDisplayHex), writeU32LE(inp.vout)))
    );
    const hashPrevouts = effectiveAnyoneCanPay
      ? zero32
      : sha256dFast(prevoutsBuf).digestBytes;

    const seqBuf = concatBytes(...inputs.map((inp) => writeU32LE(inp.sequence)));
    const hashSequence =
      effectiveAnyoneCanPay || baseFlag === 'NONE' || baseFlag === 'SINGLE'
        ? zero32
        : sha256dFast(seqBuf).digestBytes;

    const outpoint = concatBytes(
      txidToInternalBytes(currentIn.txidDisplayHex),
      writeU32LE(currentIn.vout)
    );
    const scriptCodeRaw = hexToBytes(scriptCodeHex).bytes ?? new Uint8Array(0);
    const scriptCodeWithLen = concatBytes(writeCompactSize(scriptCodeRaw.length), scriptCodeRaw);
    const amountBytes = writeU64LE(currentIn.amountSat);
    const sequenceBytes = writeU32LE(currentIn.sequence);

    let hashOutputs: Uint8Array;
    if (baseFlag !== 'NONE' && baseFlag !== 'SINGLE') {
      const outsBuf = concatBytes(
        ...outputs.map((out) => {
          const spk = hexToBytes(out.scriptPubKeyHex).bytes ?? new Uint8Array(0);
          return concatBytes(writeU64LE(out.amountSat), writeCompactSize(spk.length), spk);
        })
      );
      hashOutputs = sha256dFast(outsBuf).digestBytes;
    } else if (baseFlag === 'SINGLE' && inputIndex < outputs.length) {
      const targetOut = outputs[inputIndex];
      const spk = hexToBytes(targetOut.scriptPubKeyHex).bytes ?? new Uint8Array(0);
      hashOutputs = sha256dFast(
        concatBytes(writeU64LE(targetOut.amountSat), writeCompactSize(spk.length), spk)
      ).digestBytes;
    } else {
      hashOutputs = zero32;
    }

    const nVersionBytes = writeU32LE(version);
    const nLocktimeBytes = writeU32LE(locktime);
    const sigTypeBytes = writeU32LE(sighashTypeByte);

    const preimage = concatBytes(
      nVersionBytes,
      hashPrevouts,
      hashSequence,
      outpoint,
      scriptCodeWithLen,
      amountBytes,
      sequenceBytes,
      hashOutputs,
      nLocktimeBytes,
      sigTypeBytes
    );

    const digest = sha256dFast(preimage).digestBytes;

    return {
      scheme: 'bip143',
      sighashTypeByte,
      sighashLabel,
      preimageHex: bytesToHex(preimage),
      preimageByteLength: preimage.length,
      sighashHex: bytesToHex(digest),
      fields: [
        {
          name: 'nVersion',
          byteCount: 4,
          hex: bytesToHex(nVersionBytes),
          committed: true,
          note: 'Versi transaksi selalu dikunci.',
        },
        {
          name: 'hashPrevouts',
          byteCount: 32,
          hex: bytesToHex(hashPrevouts),
          committed: !effectiveAnyoneCanPay,
          note: effectiveAnyoneCanPay
            ? 'Diisi 00..00 karena ANYONECANPAY: input lain bebas ditambah/diubah.'
            : 'Mengunci seluruh daftar input transaksi.',
        },
        {
          name: 'hashSequence',
          byteCount: 32,
          hex: bytesToHex(hashSequence),
          committed: !effectiveAnyoneCanPay && baseFlag !== 'NONE' && baseFlag !== 'SINGLE',
          note:
            !effectiveAnyoneCanPay && baseFlag !== 'NONE' && baseFlag !== 'SINGLE'
              ? 'Mengunci seluruh nSequence input.'
              : 'Diisi 00..00: nSequence input lain boleh diubah.',
        },
        {
          name: 'outpoint + scriptCode + amount + nSequence',
          byteCount: 36 + scriptCodeWithLen.length + 12,
          hex: bytesToHex(concatBytes(outpoint, scriptCodeWithLen, amountBytes, sequenceBytes)),
          committed: true,
          note: 'Input yang ditandatangani (beserta jumlah satoshi aslinya) selalu dikunci.',
        },
        {
          name: 'hashOutputs',
          byteCount: 32,
          hex: bytesToHex(hashOutputs),
          committed: baseFlag !== 'NONE',
          note:
            baseFlag === 'NONE'
              ? 'Diisi 00..00 (SIGHASH_NONE): siapa pun boleh mengubah daftar output penerima!'
              : baseFlag === 'SINGLE'
              ? `Hanya mengunci 1 output di indeks #${inputIndex}; output lain boleh ditambah.`
              : 'Mengunci seluruh daftar output penerima dan nilainya.',
        },
        {
          name: 'nLockTime + sighashType',
          byteCount: 8,
          hex: bytesToHex(concatBytes(nLocktimeBytes, sigTypeBytes)),
          committed: true,
          note: 'Mengunci nLockTime serta jenis sighash agar penyerang tidak bisa mengganti flag.',
        },
      ],
    };
  }

  // BIP 341 Taproot Key-Path SigMsg (TapSighash)
  const epoch = new Uint8Array([0x00]);
  const hashTypeByteArr = new Uint8Array([sighashTypeByte & 0xff]);
  const nVersionBytes = writeU32LE(version);
  const nLocktimeBytes = writeU32LE(locktime);

  const shaPrevouts = sha256(
    concatBytes(
      ...inputs.map((inp) => concatBytes(txidToInternalBytes(inp.txidDisplayHex), writeU32LE(inp.vout)))
    )
  );
  const shaAmounts = sha256(concatBytes(...inputs.map((inp) => writeU64LE(inp.amountSat))));
  const shaScriptPubKeys = sha256(
    concatBytes(
      ...inputs.map((inp) => {
        const spk = hexToBytes(inp.scriptPubKeyHex).bytes ?? new Uint8Array(0);
        return concatBytes(writeCompactSize(spk.length), spk);
      })
    )
  );
  const shaSequences = sha256(concatBytes(...inputs.map((inp) => writeU32LE(inp.sequence))));

  const outsBytes = concatBytes(
    ...outputs.map((out) => {
      const spk = hexToBytes(out.scriptPubKeyHex).bytes ?? new Uint8Array(0);
      return concatBytes(writeU64LE(out.amountSat), writeCompactSize(spk.length), spk);
    })
  );
  const shaOutputs =
    baseFlag === 'DEFAULT' || baseFlag === 'ALL'
      ? sha256(outsBytes)
      : baseFlag === 'SINGLE' && inputIndex < outputs.length
      ? (() => {
          const t = outputs[inputIndex];
          const spk = hexToBytes(t.scriptPubKeyHex).bytes ?? new Uint8Array(0);
          return sha256(concatBytes(writeU64LE(t.amountSat), writeCompactSize(spk.length), spk));
        })()
      : null;

  const spendType = new Uint8Array([0x00]); // key-path without annex
  const parts: Uint8Array[] = [epoch, hashTypeByteArr, nVersionBytes, nLocktimeBytes];

  if (!effectiveAnyoneCanPay) {
    parts.push(shaPrevouts, shaAmounts, shaScriptPubKeys, shaSequences);
  }
  if ((baseFlag === 'DEFAULT' || baseFlag === 'ALL') && shaOutputs) {
    parts.push(shaOutputs);
  }
  parts.push(spendType);

  if (effectiveAnyoneCanPay) {
    const spk = hexToBytes(currentIn.scriptPubKeyHex).bytes ?? new Uint8Array(0);
    parts.push(
      txidToInternalBytes(currentIn.txidDisplayHex),
      writeU32LE(currentIn.vout),
      writeU64LE(currentIn.amountSat),
      concatBytes(writeCompactSize(spk.length), spk),
      writeU32LE(currentIn.sequence)
    );
  } else {
    parts.push(writeU32LE(inputIndex));
  }

  if (baseFlag === 'SINGLE' && shaOutputs) {
    parts.push(shaOutputs);
  }

  const sigMsg = concatBytes(...parts);
  const digest = taggedHash('TapSighash', sigMsg);

  return {
    scheme: 'bip341',
    sighashTypeByte,
    sighashLabel,
    preimageHex: bytesToHex(sigMsg),
    preimageByteLength: sigMsg.length,
    sighashHex: bytesToHex(digest),
    fields: [
      {
        name: 'Epoch (0x00) + hash_type + nVersion + nLockTime',
        byteCount: 10,
        hex: bytesToHex(concatBytes(epoch, hashTypeByteArr, nVersionBytes, nLocktimeBytes)),
        committed: true,
        note: 'Header TapSighash beserta flag sighash (0x00 = SIGHASH_DEFAULT setara ALL).',
      },
      {
        name: 'sha_prevouts + sha_amounts + sha_scriptpubkeys + sha_sequences',
        byteCount: effectiveAnyoneCanPay ? 0 : 128,
        hex: effectiveAnyoneCanPay
          ? '<dihilangkan oleh ANYONECANPAY>'
          : bytesToHex(concatBytes(shaPrevouts, shaAmounts, shaScriptPubKeys, shaSequences)),
        committed: !effectiveAnyoneCanPay,
        note: effectiveAnyoneCanPay
          ? 'Hanya data input ini saja yang disertakan; input lain bebas ditambah.'
          : 'Mengunci SEMUA input termasuk scriptPubKey dan jumlah satoshi tiap UTXO input (memperbaiki bug hardware wallet BIP 143).',
      },
      {
        name: 'sha_outputs',
        byteCount: shaOutputs ? 32 : 0,
        hex: shaOutputs ? bytesToHex(shaOutputs) : '<dihilangkan oleh SIGHASH_NONE>',
        committed: baseFlag !== 'NONE',
        note:
          baseFlag === 'NONE'
            ? 'SIGHASH_NONE: output tidak dikunci dalam TapSighash.'
            : baseFlag === 'SINGLE'
            ? `Hanya mengunci 1 output di indeks #${inputIndex}.`
            : 'Mengunci seluruh output transaksi (SHA-256 tunggal).',
      },
      {
        name: effectiveAnyoneCanPay ? 'spend_type + data input tunggal' : 'spend_type + input_index',
        byteCount: effectiveAnyoneCanPay ? 1 + 36 + 8 + 1 + (hexToBytes(currentIn.scriptPubKeyHex).bytes?.length ?? 0) + 4 : 5,
        hex: bytesToHex(
          effectiveAnyoneCanPay
            ? concatBytes(
                spendType,
                txidToInternalBytes(currentIn.txidDisplayHex),
                writeU32LE(currentIn.vout),
                writeU64LE(currentIn.amountSat),
                writeCompactSize(hexToBytes(currentIn.scriptPubKeyHex).bytes?.length ?? 0),
                hexToBytes(currentIn.scriptPubKeyHex).bytes ?? new Uint8Array(0),
                writeU32LE(currentIn.sequence)
              )
            : concatBytes(spendType, writeU32LE(inputIndex))
        ),
        committed: true,
        note: 'Menandai key-path (0x00) serta indeks atau detail input yang ditandatangani.',
      },
    ],
  };
}
