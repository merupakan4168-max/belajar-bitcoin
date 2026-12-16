import { bytesToHex, hexToBytes, sha256, sha256dFast } from '../../crypto/hash';
import { computeTapLeaf } from '../../crypto/segwitTaproot';
import {
  computeTransactionSighash,
  signAndVerifyEcdsa,
  signAndVerifySchnorrBip340,
  taggedHash,
  type SighashBaseFlag,
  type SighashInputItem,
  type SighashOutputItem,
} from '../../crypto/signatures';
import {
  reverseBytes,
  writeCompactSize,
  writeUint32LE as writeU32LE,
  writeUint64LE,
} from '../../crypto/tx';

function writeU64LE(n: number): Uint8Array {
  return writeUint64LE(BigInt(n));
}

// Model murni Slice 5 (Fase 2.1): memecah preimage BIP 143 / SigMsg BIP 341
// existing menjadi segmen atomik per field. Semua nilai dihitung dari
// computeTransactionSighash + komponen hash yang sama dengan crypto existing;
// urutan segmen dijamin menyatu persis menjadi preimageHex hasil crypto
// (diuji di tests/crypto/preimage-map-model.test.ts).

export interface PreimageMapParams {
  baseFlag: SighashBaseFlag;
  anyoneCanPay: boolean;
  out1AmountSat: number;
  out2AmountSat: number;
  input1Sequence: number;
}

export interface PreimageSegment {
  id: string;
  label: string;
  byteCount: number;
  hex: string;
  committed: boolean;
  omitted?: boolean;
  note: string;
}

const G_XONLY = '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const SCRIPT_CODE_P2WPKH = '76a914751e76e8199196d454941c45d1b3a323f1433bd688ac';

export const PREIMAGE_MAP_DEFAULTS: PreimageMapParams = {
  baseFlag: 'ALL',
  anyoneCanPay: false,
  out1AmountSat: 450000,
  out2AmountSat: 45000,
  input1Sequence: 0xfffffffd,
};

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function txidInternal(displayHex: string): Uint8Array {
  const bytes = hexToBytes(displayHex).bytes ?? new Uint8Array(32);
  return reverseBytes(bytes);
}

function spkBytes(hex: string): Uint8Array {
  return hexToBytes(hex).bytes ?? new Uint8Array(0);
}

function buildTxParams(params: PreimageMapParams) {
  const inputs: SighashInputItem[] = [
    {
      txidDisplayHex: 'a1b2c3d4'.repeat(8),
      vout: 0,
      amountSat: 500000,
      sequence: 0xfffffffd,
      scriptPubKeyHex: '5120' + G_XONLY,
    },
    {
      txidDisplayHex: '09876543'.repeat(8),
      vout: 1,
      amountSat: 100000,
      sequence: params.input1Sequence,
      scriptPubKeyHex: '0014' + '751e76e8199196d454941c45d1b3a323f1433bd6',
    },
  ];
  const outputs: SighashOutputItem[] = [
    { label: 'Output #0 (Penerima Utama)', amountSat: Math.max(0, params.out1AmountSat), scriptPubKeyHex: '0014' + '11'.repeat(20) },
    { label: 'Output #1 (Kembalian)', amountSat: Math.max(0, params.out2AmountSat), scriptPubKeyHex: '5120' + '22'.repeat(32) },
  ];
  return { inputs, outputs };
}

function seg(
  id: string,
  label: string,
  bytes: Uint8Array,
  committed: boolean,
  note: string,
  omitted = false
): PreimageSegment {
  return { id, label, byteCount: bytes.length, hex: bytesToHex(bytes), committed, omitted, note };
}
const ZERO32 = new Uint8Array(32);
function zeroSeg(id: string, label: string, note: string): PreimageSegment {
  return seg(id, label, new Uint8Array(32), false, note);
}
function omittedSeg(id: string, label: string, note: string): PreimageSegment {
  return { id, label, byteCount: 0, hex: '', committed: false, omitted: true, note };
}

export interface PreimageMapResult {
  scheme: 'bip143' | 'bip341';
  sighashLabel: string;
  sighashTypeByte: number;
  digestHex: string;
  preimageByteLength: number;
  preimageHex: string;
  segments: PreimageSegment[];
  // BIP 341 (Slice 5.1): byte-stream TapSighash = epoch (1 byte 0x00) || SigMsg.
  // Epoch BUKAN bagian SigMsg; sigMsgByteLength = preimageByteLength - epochByteLength.
  // Untuk BIP 143 tidak ada epoch: epochByteLength = 0 dan sigMsgByteLength = preimageByteLength.
  epochByteLength: number;
  sigMsgByteLength: number;
}

export function buildPreimageMap(
  scheme: 'bip143' | 'bip341',
  params: PreimageMapParams
): PreimageMapResult {
  const flag: SighashBaseFlag =
    scheme === 'bip143' && params.baseFlag === 'DEFAULT' ? 'ALL' : params.baseFlag;
  const acp = flag === 'DEFAULT' ? false : params.anyoneCanPay;
  const { inputs, outputs } = buildTxParams(params);
  const inputIndex = 0;
  const currentIn = inputs[inputIndex];

  const crypto = computeTransactionSighash({
    scheme,
    baseFlag: flag,
    anyoneCanPay: acp,
    version: 2,
    locktime: 0,
    inputIndex,
    inputs,
    outputs,
    scriptCodeHex: SCRIPT_CODE_P2WPKH,
  });

  const segments: PreimageSegment[] = [];

  if (scheme === 'bip143') {
    const prevoutsBuf = concatBytes(
      ...inputs.map((inp) => concatBytes(txidInternal(inp.txidDisplayHex), writeU32LE(inp.vout)))
    );
    const hashPrevouts = acp ? ZERO32 : sha256dFast(prevoutsBuf).digestBytes;
    const seqBuf = concatBytes(...inputs.map((inp) => writeU32LE(inp.sequence)));
    const seqLocked = !acp && flag !== 'NONE' && flag !== 'SINGLE';
    const hashSequence = seqLocked ? sha256dFast(seqBuf).digestBytes : ZERO32;

    const outpoint = concatBytes(txidInternal(currentIn.txidDisplayHex), writeU32LE(currentIn.vout));
    const scriptCodeRaw = spkBytes(SCRIPT_CODE_P2WPKH);
    const scriptCodeWithLen = concatBytes(writeCompactSize(scriptCodeRaw.length), scriptCodeRaw);

    let hashOutputs: Uint8Array;
    let hashOutputsNote: string;
    if (flag !== 'NONE' && flag !== 'SINGLE') {
      const outsBuf = concatBytes(
        ...outputs.map((out) =>
          concatBytes(writeU64LE(out.amountSat), writeCompactSize(spkBytes(out.scriptPubKeyHex).length), spkBytes(out.scriptPubKeyHex))
        )
      );
      hashOutputs = sha256dFast(outsBuf).digestBytes;
      hashOutputsNote = 'SHA256d seluruh output (nilai + scriptPubKey).';
    } else if (flag === 'SINGLE') {
      const t = outputs[inputIndex];
      hashOutputs = sha256dFast(
        concatBytes(writeU64LE(t.amountSat), writeCompactSize(spkBytes(t.scriptPubKeyHex).length), spkBytes(t.scriptPubKeyHex))
      ).digestBytes;
      hashOutputsNote = `SHA256d hanya output #${inputIndex} yang sejajar dengan input yang ditandatangani.`;
    } else {
      hashOutputs = ZERO32;
      hashOutputsNote = 'Diganti nol oleh SIGHASH_NONE: penerima boleh diubah siapa pun.';
    }

    segments.push(
      seg('version', 'nVersion', writeU32LE(2), true, 'Versi transaksi selalu dikomit.'),
      acp
        ? zeroSeg('hashPrevouts', 'hashPrevouts', 'ANYONECANPAY: diganti 0×32 — input lain bebas ditambah.')
        : seg('hashPrevouts', 'hashPrevouts', hashPrevouts, true, 'SHA256d daftar seluruh outpoint (txid internal + vout).'),
      seqLocked
        ? seg('hashSequence', 'hashSequence', hashSequence, true, 'SHA256d seluruh nSequence input.')
        : zeroSeg('hashSequence', 'hashSequence', 'Diganti 0×32: nSequence input lain boleh diubah (NONE/SINGLE/ACP).'),
      seg('outpoint', 'Outpoint input ini', outpoint, true, 'TXID internal-order (display dibalik) + vout LE, 36 byte.'),
      seg('scriptCode', 'scriptCode: CompactSize (1B) + script (25B)', scriptCodeWithLen, true, 'Prefix CompactSize 0x19 (1 byte untuk panjang 25) + script 76a914<20 byte>88ac (25 byte) = total 26 byte — scriptPubKey bentuk P2PKH dari witness program, sesuai BIP 143.'),
      seg('amount', 'Amount input ini', writeU64LE(currentIn.amountSat), true, 'Jumlah satoshi UTXO yang dibelanjakan, 8 byte LE.'),
      seg('nSequence', 'nSequence input ini', writeU32LE(currentIn.sequence), true, 'Sequence input yang ditandatangani selalu dikomit.'),
      seg('hashOutputs', 'hashOutputs', hashOutputs, flag !== 'NONE', hashOutputsNote),
      seg('locktime', 'nLockTime', writeU32LE(0), true, 'Locktime transaksi.'),
      seg('sighashType', 'sighashType', writeU32LE(crypto.sighashTypeByte), true, '4 byte LE tipe sighash di akhir preimage BIP 143.')
    );
  } else {
    const shaPrevouts = sha256(
      concatBytes(...inputs.map((inp) => concatBytes(txidInternal(inp.txidDisplayHex), writeU32LE(inp.vout))))
    );
    const shaAmounts = sha256(concatBytes(...inputs.map((inp) => writeU64LE(inp.amountSat))));
    const shaScriptPubKeys = sha256(
      concatBytes(
        ...inputs.map((inp) => {
          const spk = spkBytes(inp.scriptPubKeyHex);
          return concatBytes(writeCompactSize(spk.length), spk);
        })
      )
    );
    const shaSequences = sha256(concatBytes(...inputs.map((inp) => writeU32LE(inp.sequence))));
    const outsBytes = concatBytes(
      ...outputs.map((out) => {
        const spk = spkBytes(out.scriptPubKeyHex);
        return concatBytes(writeU64LE(out.amountSat), writeCompactSize(spk.length), spk);
      })
    );
    const shaOutputsAll = flag === 'DEFAULT' || flag === 'ALL' ? sha256(outsBytes) : null;
    const shaSingle =
      flag === 'SINGLE'
        ? sha256(
            concatBytes(
              writeU64LE(outputs[inputIndex].amountSat),
              writeCompactSize(spkBytes(outputs[inputIndex].scriptPubKeyHex).length),
              spkBytes(outputs[inputIndex].scriptPubKeyHex)
            )
          )
        : null;
    const curSpk = spkBytes(currentIn.scriptPubKeyHex);

    segments.push(
      seg('epoch', 'Epoch 0x00', new Uint8Array([0x00]), true, 'Prefix epoch 1 byte di depan SigMsg dalam masukan hash_TapSighash (BIP 341). Epoch bukan bagian SigMsg: byte-stream = 0x00 ‖ SigMsg.'),
      seg('hashType', 'hash_type', new Uint8Array([crypto.sighashTypeByte & 0xff]), true, `Byte tipe sighash: ${crypto.sighashLabel}.`),
      seg('version', 'nVersion', writeU32LE(2), true, 'Versi transaksi (setelah hash_type pada SigMsg BIP 341).'),
      seg('locktime', 'nLockTime', writeU32LE(0), true, 'Locktime transaksi.'),
      acp
        ? omittedSeg('shaPrevouts', 'sha_prevouts', 'Dihilangkan oleh ANYONECANPAY — bukan diisi nol seperti BIP 143.')
        : seg('shaPrevouts', 'sha_prevouts', shaPrevouts, true, 'SHA256 tunggal (bukan SHA256d) seluruh outpoint.'),
      acp
        ? omittedSeg('shaAmounts', 'sha_amounts', 'Dihilangkan oleh ANYONECANPAY.')
        : seg('shaAmounts', 'sha_amounts', shaAmounts, true, 'SHA256 tunggal seluruh amount input — perangkat signing offline bisa memeriksa fee sebenarnya.'),
      acp
        ? omittedSeg('shaScriptPubKeys', 'sha_scriptpubkeys', 'Dihilangkan oleh ANYONECANPAY.')
        : seg('shaScriptPubKeys', 'sha_scriptpubkeys', shaScriptPubKeys, true, 'SHA256 tunggal seluruh scriptPubKey yang dibelanjakan (memperbaiki BIP 143).'),
      acp
        ? omittedSeg('shaSequences', 'sha_sequences', 'Dihilangkan oleh ANYONECANPAY.')
        : seg('shaSequences', 'sha_sequences', shaSequences, true, 'SHA256 tunggal seluruh nSequence — tetap dikomit bahkan untuk NONE/SINGLE pada BIP 341.'),
      shaOutputsAll
        ? seg('shaOutputs', 'sha_outputs', shaOutputsAll, true, 'SHA256 tunggal seluruh output (CTxOut).')
        : flag === 'NONE'
          ? omittedSeg('shaOutputs', 'sha_outputs', 'Dihilangkan oleh SIGHASH_NONE.')
          : omittedSeg('shaOutputs', 'sha_outputs', 'Untuk SINGLE, sha_single_output diletakkan di akhir SigMsg (lihat segmen terakhir).'),
      seg('spendType', 'spend_type', new Uint8Array([0x00]), true, 'Key-path tanpa annex, ext_flag=0 → (0×2)+0 = 0x00.')
    );

    if (acp) {
      segments.push(
        seg('outpoint', 'Outpoint input ini', concatBytes(txidInternal(currentIn.txidDisplayHex), writeU32LE(currentIn.vout)), true, '36 byte: txid internal + vout.'),
        seg('amount', 'Amount input ini', writeU64LE(currentIn.amountSat), true, '8 byte LE.'),
        seg('scriptPubKey', 'scriptPubKey input ini', concatBytes(writeCompactSize(curSpk.length), curSpk), true, 'CompactSize + scriptPubKey UTXO yang dibelanjakan (35 byte untuk P2TR).'),
        seg('nSequence', 'nSequence input ini', writeU32LE(currentIn.sequence), true, '4 byte LE.')
      );
    } else {
      segments.push(
        seg('inputIndex', 'input_index', writeU32LE(inputIndex), true, 'Indeks input yang ditandatangani (4 byte LE).')
      );
    }

    if (shaSingle) {
      segments.push(
        seg('shaSingleOutput', 'sha_single_output', shaSingle, true, `SHA256 output #${inputIndex} saja, di akhir SigMsg khusus SINGLE.`)
      );
    }
  }

  const epochByteLength = scheme === 'bip341' ? 1 : 0;
  return {
    scheme,
    sighashLabel: crypto.sighashLabel,
    sighashTypeByte: crypto.sighashTypeByte,
    digestHex: crypto.sighashHex,
    preimageByteLength: crypto.preimageByteLength,
    preimageHex: crypto.preimageHex,
    segments,
    epochByteLength,
    sigMsgByteLength: crypto.preimageByteLength - epochByteLength,
  };
}

// Ekstensi Tapscript BIP 342 untuk OP_CHECKSIG di script-path:
// SigMsg(hash_type, ext_flag=1) || ext, dengan
// ext = tapleaf_hash(32) || key_version 0x00 (1) || codesep_pos (4 LE).
// spend_type menjadi (1×2)+annex = 0x02 (tanpa annex).
// Nilai dihitung nyata untuk script contoh tanpa OP_CODESEPARATOR
// (codesep_pos = 0xffffffff); simulator kripto existing hanya menghitung
// SigMsg key-path (ext_flag=0), jadi digest ekstensi ini dihitung model
// secara eksplisit dari segmen yang sama dan diuji terhadap taggedHash.
export interface TapscriptExtensionResult {
  scriptHex: string;
  tapleafHashHex: string;
  spendTypeByte: number;
  keyVersionHex: string;
  codesepPosHex: string;
  sigMsgWithExtHex: string;
  digestHex: string;
}

export function buildTapscriptExtension(
  params: PreimageMapParams,
  scriptHex = '20' + G_XONLY + 'ac'
): TapscriptExtensionResult {
  const keypath = buildPreimageMap('bip341', { ...params, baseFlag: params.baseFlag === 'DEFAULT' ? 'DEFAULT' : params.baseFlag, anyoneCanPay: params.anyoneCanPay });
  const tapleaf = computeTapLeaf(scriptHex);
  if (!tapleaf) throw new Error(`Script untuk TapLeaf tidak valid: ${scriptHex}`);
  const extBytes = concatBytes(
    hexToBytes(tapleaf.leafHashHex).bytes!,
    new Uint8Array([0x00]),
    new Uint8Array([0xff, 0xff, 0xff, 0xff])
  );
  const sigMsgBytes = concatBytes(
    ...keypath.segments.map((s) => {
      if (s.id === 'spendType') return new Uint8Array([0x02]);
      return hexToBytes(s.hex).bytes ?? new Uint8Array(0);
    })
  );
  const withExt = concatBytes(sigMsgBytes, extBytes);
  const digest = taggedHash('TapSighash', withExt);
  return {
    scriptHex,
    tapleafHashHex: tapleaf.leafHashHex,
    spendTypeByte: 0x02,
    keyVersionHex: '00',
    codesepPosHex: 'ffffffff',
    sigMsgWithExtHex: bytesToHex(withExt),
    digestHex: bytesToHex(digest),
  };
}

export interface SigningFlowStep {
  title: string;
  value: string;
  note: string;
}

export interface EcdsaSigningFlow {
  algorithm: 'ECDSA';
  digestHex: string;
  nonceKHex: string;
  rHex: string;
  sRawHex: string;
  sLowHex: string;
  wasLowSNormApplied: boolean;
  derWithSighashHex: string;
  verifiedOk: boolean;
  steps: SigningFlowStep[];
}

export interface SchnorrSigningFlow {
  algorithm: 'BIP340-Schnorr';
  digestHex: string;
  effectivePrivKeyHex: string;
  wasPrivNegatedForEvenY: boolean;
  nonceKHex: string;
  rPointXHex: string;
  wasNonceNegatedForEvenY: boolean;
  challengeEHex: string;
  sHex: string;
  signature64Hex: string;
  verifiedOk: boolean;
  steps: SigningFlowStep[];
}

const DEMO_PRIV = 3n;

export function buildEcdsaFlow(digestHex: string, sighashTypeByte: number): EcdsaSigningFlow {
  const digestBytes = hexToBytes(digestHex).bytes!;
  const res = signAndVerifyEcdsa(DEMO_PRIV, digestBytes, sighashTypeByte === 0 ? 0x01 : sighashTypeByte);
  return {
    algorithm: 'ECDSA',
    digestHex,
    nonceKHex: res.nonceKHex,
    rHex: res.rHex,
    sRawHex: res.sRawHex,
    sLowHex: res.sLowHex,
    wasLowSNormApplied: res.wasLowSNormApplied,
    derWithSighashHex: res.derWithSighashHex,
    verifiedOk: res.verifiedOk,
    steps: [
      { title: '1 · Preimage (BIP 143)', value: 'lihat peta segmen', note: 'Serialisasi yang dikomit; bukan yang ditandatangani langsung.' },
      { title: '2 · Message digest', value: digestHex, note: 'SHA256d(preimage) — inilah z yang masuk ke ECDSA.' },
      { title: '3 · Nonce RFC 6979', value: res.nonceKHex, note: 'Deterministik HMAC-SHA256 dari kunci privat + digest (bits2octets). Bukan RNG bebas.' },
      { title: '4 · Signature (r, s)', value: `r=${res.rHex.slice(0, 16)}… s=${res.sLowHex.slice(0, 16)}…`, note: `DER ${res.derWithSighashHex.length / 2} byte; low-S${res.wasLowSNormApplied ? ' dinormalisasi' : ''}; terverifikasi: ${res.verifiedOk ? 'ya' : 'tidak'}.` },
    ],
  };
}

export function buildSchnorrFlow(digestHex: string): SchnorrSigningFlow {
  const digestBytes = hexToBytes(digestHex).bytes!;
  const res = signAndVerifySchnorrBip340(DEMO_PRIV, digestBytes, new Uint8Array(32));
  return {
    algorithm: 'BIP340-Schnorr',
    digestHex,
    effectivePrivKeyHex: res.effectivePrivKeyHex,
    wasPrivNegatedForEvenY: res.wasPrivNegatedForEvenY,
    nonceKHex: res.nonceKHex,
    rPointXHex: res.rPointXHex,
    wasNonceNegatedForEvenY: res.wasNonceNegatedForEvenY,
    challengeEHex: res.challengeEHex,
    sHex: res.sHex,
    signature64Hex: res.signature64Hex,
    verifiedOk: res.verifiedOk,
    steps: [
      { title: '1 · SigMsg (BIP 341)', value: 'lihat peta segmen', note: 'Pesan terstruktur; digest adalah TapSighash dari SigMsg.' },
      { title: '2 · Message digest', value: digestHex, note: 'hash_TapSighash(0x00 ‖ SigMsg) — tagged hash, bukan SHA256d.' },
      { title: '3 · Nonce BIP 340', value: res.nonceKHex, note: 'Dari aux_rand (di demo: nol) + tagged hash atas kunci efektif & pesan; dinormalisasi ke R genap. Berbeda dari RFC 6979.' },
      { title: '4 · Signature 64 byte', value: `${res.rPointXHex.slice(0, 16)}…‖${res.sHex.slice(0, 16)}…`, note: `s = k + e·d′; terverifikasi: ${res.verifiedOk ? 'ya' : 'tidak'}.` },
    ],
  };
}
