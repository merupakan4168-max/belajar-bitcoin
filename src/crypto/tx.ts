import {
  decodeBase58Check,
  decodeSegwitAddress,
  encodeBase58Check,
  encodeSegwitAddress,
  getBitcoinAddressNetwork,
  type BitcoinNetworkId,
} from './address';

// Catatan arsitektur (Prompt 4 audit): parseRawTransaction hanya mem.parse
// serialisasi biner. Parser ini BUKAN validator konsensus penuh: ia tidak
// memeriksa UTXO yang dibelanjakan, tanda tangan, maupun aturan blok.
// Pemeriksaan struktur dasar tersedia lewat validateTransactionStructure();
// dust diperlakukan sebagai kebijakan mempool (policy), bukan aturan konsensus.
import { bytesToHex, hexToBytes, sha256dFast } from './hash';

export interface CompactSizeReadResult {
  value: number;
  byteLength: number;
  rawHex: string;
  /** True bila encoding memakai lebar tersingkat yang sah (kanonis). */
  canonical: boolean;
}

/** Batas total uang yang sah menurut konsensus: 21 juta BTC dalam satoshi. */
export const MAX_MONEY_SATOSHIS = 2_100_000_000_000_000n;

export function readCompactSize(bytes: Uint8Array, offset: number): CompactSizeReadResult {
  if (offset >= bytes.length) {
    throw new Error(`Offset ${offset} melebihi panjang transaksi (${bytes.length} byte).`);
  }
  const first = bytes[offset];
  if (first < 0xfd) {
    return {
      value: first,
      byteLength: 1,
      rawHex: first.toString(16).padStart(2, '0'),
      canonical: true,
    };
  }
  if (first === 0xfd) {
    if (offset + 3 > bytes.length) throw new Error('CompactSize 0xfd terpotong.');
    const val = bytes[offset + 1] | (bytes[offset + 2] << 8);
    return {
      value: val,
      byteLength: 3,
      rawHex: bytesToHex(bytes.slice(offset, offset + 3)),
      canonical: val >= 0xfd,
    };
  }
  if (first === 0xfe) {
    if (offset + 5 > bytes.length) throw new Error('CompactSize 0xfe terpotong.');
    const val =
      (bytes[offset + 1] |
        (bytes[offset + 2] << 8) |
        (bytes[offset + 3] << 16) |
        (bytes[offset + 4] << 24)) >>>
      0;
    return {
      value: val,
      byteLength: 5,
      rawHex: bytesToHex(bytes.slice(offset, offset + 5)),
      canonical: val >= 0x10000,
    };
  }
  // 0xff -> 8-byte uint64 LE
  if (offset + 9 > bytes.length) throw new Error('CompactSize 0xff terpotong.');
  const valBig = readUint64LE(bytes, offset + 1);
  if (valBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('CompactSize terlalu besar untuk diproses.');
  }
  return {
    value: Number(valBig),
    byteLength: 9,
    rawHex: bytesToHex(bytes.slice(offset, offset + 9)),
    canonical: valBig >= 0x100000000n,
  };
}

/** Baca CompactSize dan tolak encoding non-kanonis dengan error spesifik. */
export function readCanonicalCompactSize(
  bytes: Uint8Array,
  offset: number,
  label = 'CompactSize'
): CompactSizeReadResult {
  const res = readCompactSize(bytes, offset);
  if (!res.canonical) {
    throw new Error(
      `${label} non-kanonis pada byte ${offset}: nilai ${res.value} harus ditulis dengan ${res.value < 0xfd ? '1 byte' : res.value <= 0xffff ? '3 byte (awalan 0xfd)' : '5 byte (awalan 0xfe)'}, bukan ${res.byteLength} byte (${res.rawHex}).`
    );
  }
  return res;
}

export function writeCompactSize(n: number): Uint8Array {
  if (n < 0 || !Number.isInteger(n)) throw new Error('CompactSize harus bilangan bulat >= 0.');
  if (n < 0xfd) return new Uint8Array([n]);
  if (n <= 0xffff) {
    return new Uint8Array([0xfd, n & 0xff, (n >> 8) & 0xff]);
  }
  if (n <= 0xffffffff) {
    return new Uint8Array([
      0xfe,
      n & 0xff,
      (n >> 8) & 0xff,
      (n >> 16) & 0xff,
      (n >> 24) & 0xff,
    ]);
  }
  const buf = new Uint8Array(9);
  buf[0] = 0xff;
  buf.set(writeUint64LE(BigInt(n)), 1);
  return buf;
}

export function readUint32LE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) throw new Error(`Data uint32 terpotong di byte ${offset}.`);
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

export function readInt32LE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) throw new Error(`Data int32 terpotong di byte ${offset}.`);
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  );
}

export function readUint64LE(bytes: Uint8Array, offset: number): bigint {
  if (offset + 8 > bytes.length) throw new Error(`Data uint64 terpotong di byte ${offset}.`);
  let val = 0n;
  for (let i = 7; i >= 0; i--) {
    val = (val << 8n) | BigInt(bytes[offset + i]);
  }
  return val;
}

export function writeUint32LE(n: number): Uint8Array {
  const u = n >>> 0;
  return new Uint8Array([u & 0xff, (u >> 8) & 0xff, (u >> 16) & 0xff, (u >> 24) & 0xff]);
}

export function writeUint64LE(n: bigint): Uint8Array {
  const out = new Uint8Array(8);
  let cur = n;
  for (let i = 0; i < 8; i++) {
    out[i] = Number(cur & 0xffn);
    cur >>= 8n;
  }
  return out;
}

export function reverseBytes(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[bytes.length - 1 - i];
  }
  return out;
}

export function formatSatoshisToBtc(sats: bigint): string {
  const neg = sats < 0n ? '-' : '';
  const abs = sats < 0n ? -sats : sats;
  const whole = abs / 100_000_000n;
  const frac = (abs % 100_000_000n).toString().padStart(8, '0');
  return `${neg}${whole}.${frac} BTC`;
}

export type TxSpanSection =
  | 'header'
  | 'witness-flag'
  | 'vin'
  | 'vout'
  | 'witness'
  | 'locktime';

export interface TxByteSpan {
  id: string;
  section: TxSpanSection;
  label: string;
  rawHex: string;
  startByte: number;
  endByte: number;
  decodedValue: string;
  explanation: string;
}

export interface ParsedTxInput {
  index: number;
  prevTxidRawHex: string;
  prevTxidDisplay: string;
  voutIndex: number;
  isCoinbase: boolean;
  scriptSigHex: string;
  scriptSigBytesLen: number;
  sequenceHex: string;
  sequenceNumber: number;
  sequenceMeaning: string;
  witnessItems: string[];
}

export interface ParsedTxOutput {
  index: number;
  valueSatoshis: bigint;
  valueBtc: string;
  valueHexLE: string;
  scriptPubKeyHex: string;
  scriptType: string;
  decodedAddress?: string;
  asmSummary: string;
}

export interface ParsedTransaction {
  valid: boolean;
  error?: string;
  rawHex: string;
  totalBytes: number;
  baseBytes: number;
  witnessBytes: number;
  weightUnits: number;
  vBytes: number;
  version: number;
  versionHex: string;
  isSegwit: boolean;
  markerFlagHex?: string;
  inputs: ParsedTxInput[];
  outputs: ParsedTxOutput[];
  locktime: number;
  locktimeHex: string;
  locktimeMeaning: string;
  txid: string;
  wtxid: string;
  spans: TxByteSpan[];
}

function classifyScriptPubKey(
  script: Uint8Array,
  network: BitcoinNetworkId = 'mainnet'
): {
  scriptType: string;
  decodedAddress?: string;
  asmSummary: string;
} {
  const net = getBitcoinAddressNetwork(network);
  const hex = bytesToHex(script);
  // P2PKH: 76 a9 14 <20 bytes> 88 ac (25 bytes)
  if (
    script.length === 25 &&
    script[0] === 0x76 &&
    script[1] === 0xa9 &&
    script[2] === 0x14 &&
    script[23] === 0x88 &&
    script[24] === 0xac
  ) {
    const hash20 = script.slice(3, 23);
    const addr = encodeBase58Check(net.p2pkhVersion, hash20).address;
    return {
      scriptType: 'P2PKH (Legacy)',
      decodedAddress: addr,
      asmSummary: `OP_DUP OP_HASH160 ${bytesToHex(hash20)} OP_EQUALVERIFY OP_CHECKSIG`,
    };
  }
  // P2SH: a9 14 <20 bytes> 87 (23 bytes)
  if (script.length === 23 && script[0] === 0xa9 && script[1] === 0x14 && script[22] === 0x87) {
    const hash20 = script.slice(2, 22);
    const addr = encodeBase58Check(net.p2shVersion, hash20).address;
    return {
      scriptType: 'P2SH (Script Hash)',
      decodedAddress: addr,
      asmSummary: `OP_HASH160 ${bytesToHex(hash20)} OP_EQUAL`,
    };
  }
  // P2WPKH: 00 14 <20 bytes> (22 bytes)
  if (script.length === 22 && script[0] === 0x00 && script[1] === 0x14) {
    const prog = script.slice(2, 22);
    const addr = encodeSegwitAddress(net.bech32Hrp, 0, prog).address;
    return {
      scriptType: 'P2WPKH (Native SegWit v0)',
      decodedAddress: addr,
      asmSummary: `OP_0 ${bytesToHex(prog)}`,
    };
  }
  // P2WSH: 00 20 <32 bytes> (34 bytes)
  if (script.length === 34 && script[0] === 0x00 && script[1] === 0x20) {
    const prog = script.slice(2, 34);
    const addr = encodeSegwitAddress(net.bech32Hrp, 0, prog).address;
    return {
      scriptType: 'P2WSH (SegWit Script v0)',
      decodedAddress: addr,
      asmSummary: `OP_0 ${bytesToHex(prog)}`,
    };
  }
  // P2TR: 51 20 <32 bytes> (34 bytes)
  if (script.length === 34 && script[0] === 0x51 && script[1] === 0x20) {
    const prog = script.slice(2, 34);
    const addr = encodeSegwitAddress(net.bech32Hrp, 1, prog).address;
    return {
      scriptType: 'P2TR (Taproot v1)',
      decodedAddress: addr,
      asmSummary: `OP_1 ${bytesToHex(prog)}`,
    };
  }
  // P2PK uncompressed: 41 <65 bytes> ac (67 bytes)
  if (script.length === 67 && script[0] === 0x41 && script[66] === 0xac) {
    const pub = script.slice(1, 66);
    return {
      scriptType: 'P2PK (Kunci Publik Langsung · Era 2009)',
      asmSummary: `${bytesToHex(pub).slice(0, 18)}... OP_CHECKSIG`,
    };
  }
  // P2PK compressed: 21 <33 bytes> ac (35 bytes)
  if (script.length === 35 && script[0] === 0x21 && script[34] === 0xac) {
    const pub = script.slice(1, 34);
    return {
      scriptType: 'P2PK (Kunci Publik Terkompresi)',
      asmSummary: `${bytesToHex(pub)} OP_CHECKSIG`,
    };
  }
  // OP_RETURN: 6a ...
  if (script.length >= 1 && script[0] === 0x6a) {
    return {
      scriptType: 'OP_RETURN (Data Non-Belanja / Provably Unspendable)',
      asmSummary: `OP_RETURN ${hex.slice(2)}`,
    };
  }

  return {
    scriptType: 'Skrip Khusus / Lainnya',
    asmSummary: hex,
  };
}

function describeSequence(seq: number): string {
  if (seq === 0xffffffff) return 'Final (RBF & relative timelock nonaktif)';
  if (seq === 0xfffffffe) return 'Locktime aktif, RBF nonaktif';
  if (seq <= 0xfffffffd) return 'Opt-in RBF aktif (BIP 125) / Locktime aktif';
  return `0x${seq.toString(16)}`;
}

function describeLocktime(locktime: number): string {
  if (locktime === 0) return '0 (Boleh langsung masuk blok berikutnya)';
  if (locktime < 500_000_000) {
    return `Tinggi Blok >= ${locktime.toLocaleString('id-ID')} (Block-height locktime)`;
  }
  const date = new Date(locktime * 1000).toISOString().replace('T', ' ').slice(0, 19);
  return `Timestamp Unix >= ${locktime} (${date} UTC)`;
}

export function parseRawTransaction(
  hexInput: string,
  network: BitcoinNetworkId = 'mainnet'
): ParsedTransaction {
  const emptyFail = (error: string): ParsedTransaction => ({
    valid: false,
    error,
    rawHex: hexInput,
    totalBytes: 0,
    baseBytes: 0,
    witnessBytes: 0,
    weightUnits: 0,
    vBytes: 0,
    version: 0,
    versionHex: '',
    isSegwit: false,
    inputs: [],
    outputs: [],
    locktime: 0,
    locktimeHex: '',
    locktimeMeaning: '',
    txid: '',
    wtxid: '',
    spans: [],
  });

  const cleanHex = hexInput.replace(/\s+/g, '').toLowerCase();
  if (!cleanHex) return emptyFail('Masukkan hex transaksi mentah terlebih dahulu.');
  const decoded = hexToBytes(cleanHex);
  if (!decoded.bytes) return emptyFail(decoded.error ?? 'Hex transaksi tidak valid.');

  const bytes = decoded.bytes;
  if (bytes.length < 10) {
    return emptyFail('Transaksi terlalu pendek (minimal 10 byte).');
  }

  try {
    let cursor = 0;
    const spans: TxByteSpan[] = [];
    const nonWitnessChunks: Uint8Array[] = [];

    // 1. Version (4 bytes LE)
    const version = readInt32LE(bytes, cursor);
    const versionBytes = bytes.slice(cursor, cursor + 4);
    nonWitnessChunks.push(versionBytes);
    spans.push({
      id: 'version',
      section: 'header',
      label: 'nVersion',
      rawHex: bytesToHex(versionBytes),
      startByte: cursor,
      endByte: cursor + 4,
      decodedValue: `Versi ${version}`,
      explanation:
        '4 byte Little-Endian yang menentukan versi aturan transaksi (versi 1 standar awal, versi 2 mengaktifkan relative timelock BIP 68).',
    });
    cursor += 4;

    // 2. Check SegWit Marker (0x00) + Flag (0x01)
    let isSegwit = false;
    let markerFlagHex: string | undefined;
    if (cursor + 2 <= bytes.length && bytes[cursor] === 0x00 && bytes[cursor + 1] === 0x01) {
      isSegwit = true;
      const mfBytes = bytes.slice(cursor, cursor + 2);
      markerFlagHex = bytesToHex(mfBytes);
      spans.push({
        id: 'marker-flag',
        section: 'witness-flag',
        label: 'SegWit Marker & Flag',
        rawHex: markerFlagHex,
        startByte: cursor,
        endByte: cursor + 2,
        decodedValue: 'Marker 0x00 · Flag 0x01 (Format BIP 144)',
        explanation:
          'Penanda khusus SegWit: byte 0x00 (mustahil jadi jumlah input=0 pada transaksi normal) + 0x01 menandakan data Witness berada di belakang sebelum nLockTime.',
      });
      cursor += 2;
    }

    // 3. Input count (CompactSize)
    const vinCountInfo = readCanonicalCompactSize(bytes, cursor, 'Jumlah input (vin_count)');
    nonWitnessChunks.push(bytes.slice(cursor, cursor + vinCountInfo.byteLength));
    spans.push({
      id: 'vin-count',
      section: 'vin',
      label: 'Jumlah Input (vin_count)',
      rawHex: vinCountInfo.rawHex,
      startByte: cursor,
      endByte: cursor + vinCountInfo.byteLength,
      decodedValue: `${vinCountInfo.value} input`,
      explanation:
        'Angka CompactSize yang memberi tahu parser berapa banyak UTXO lama yang dibelanjakan sebagai input.',
    });
    cursor += vinCountInfo.byteLength;

    if (vinCountInfo.value === 0) {
      return emptyFail('Jumlah input tidak boleh 0.');
    }

    // 4. Parse inputs
    const inputsStartByte = cursor;
    const inputs: ParsedTxInput[] = [];
    for (let i = 0; i < vinCountInfo.value; i++) {
      // Outpoint txid (32 bytes)
      if (cursor + 36 > bytes.length) throw new Error(`Input #${i} terpotong pada Outpoint.`);
      const prevHashBytes = bytes.slice(cursor, cursor + 32);
      const prevTxidRawHex = bytesToHex(prevHashBytes);
      const prevTxidDisplay = bytesToHex(reverseBytes(prevHashBytes));
      const isCoinbase = /^0{64}$/.test(prevTxidRawHex);

      spans.push({
        id: `in-${i}-txid`,
        section: 'vin',
        label: `Input #${i} · Prev TXID`,
        rawHex: prevTxidRawHex,
        startByte: cursor,
        endByte: cursor + 32,
        decodedValue: isCoinbase ? '00...00 (Transaksi Coinbase / Hadiah Blok)' : prevTxidDisplay,
        explanation: isCoinbase
          ? '32 byte nol menandakan input ini bukan berasal dari UTXO lama, melainkan penciptaan koin baru oleh penambang.'
          : '32 byte TXID transaksi sebelumnya tempat UTXO berada (disimpan terbalik / Little-Endian di wire format).',
      });
      cursor += 32;

      // Outpoint vout index (4 bytes LE)
      const voutBytes = bytes.slice(cursor, cursor + 4);
      const voutIndex = readUint32LE(bytes, cursor);
      spans.push({
        id: `in-${i}-vout`,
        section: 'vin',
        label: `Input #${i} · Prev Vout Index`,
        rawHex: bytesToHex(voutBytes),
        startByte: cursor,
        endByte: cursor + 4,
        decodedValue: isCoinbase && voutIndex === 0xffffffff ? '0xffffffff (Coinbase null index)' : `Output #${voutIndex}`,
        explanation:
          '4 byte Little-Endian yang menunjuk indeks output ke-berapa (mulai dari 0) pada transaksi sebelumnya.',
      });
      cursor += 4;

      // scriptSig length (CompactSize) + scriptSig
      const scriptSigLenInfo = readCanonicalCompactSize(bytes, cursor, `Panjang scriptSig input #${i}`);
      spans.push({
        id: `in-${i}-scriptsig-len`,
        section: 'vin',
        label: `Input #${i} · Panjang scriptSig`,
        rawHex: scriptSigLenInfo.rawHex,
        startByte: cursor,
        endByte: cursor + scriptSigLenInfo.byteLength,
        decodedValue: `${scriptSigLenInfo.value} byte`,
        explanation:
          'Panjang skrip pembuka kunci (scriptSig) dalam byte. Pada Native SegWit nilainya 0x00 karena tanda tangan dipindah ke Witness.',
      });
      cursor += scriptSigLenInfo.byteLength;

      if (cursor + scriptSigLenInfo.value > bytes.length) {
        throw new Error(`Input #${i} terpotong pada isi scriptSig.`);
      }
      const scriptSigBytes = bytes.slice(cursor, cursor + scriptSigLenInfo.value);
      const scriptSigHex = bytesToHex(scriptSigBytes);
      if (scriptSigLenInfo.value > 0) {
        spans.push({
          id: `in-${i}-scriptsig`,
          section: 'vin',
          label: `Input #${i} · ${isCoinbase ? 'Data Coinbase' : 'scriptSig'}`,
          rawHex: scriptSigHex,
          startByte: cursor,
          endByte: cursor + scriptSigLenInfo.value,
          decodedValue: isCoinbase
            ? `ASCII: "${Array.from(scriptSigBytes)
                .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
                .join('')}"`
            : `${scriptSigLenInfo.value} byte skrip pembuka`,
          explanation: isCoinbase
            ? 'Pada blok genesis dan blok modern, coinbase scriptSig berisi tinggi blok (BIP 34) serta pesan bebas dari penambang.'
            : 'Berisi tanda tangan digital dan kunci publik untuk membuktikan hak belanja UTXO (transaksi Legacy/P2SH).',
        });
      }
      cursor += scriptSigLenInfo.value;

      // nSequence (4 bytes LE)
      if (cursor + 4 > bytes.length) throw new Error(`Input #${i} terpotong pada nSequence.`);
      const seqBytes = bytes.slice(cursor, cursor + 4);
      const sequenceNumber = readUint32LE(bytes, cursor);
      spans.push({
        id: `in-${i}-seq`,
        section: 'vin',
        label: `Input #${i} · nSequence`,
        rawHex: bytesToHex(seqBytes),
        startByte: cursor,
        endByte: cursor + 4,
        decodedValue: `0x${sequenceNumber.toString(16).padStart(8, '0')} (${describeSequence(sequenceNumber)})`,
        explanation:
          '4 byte pengatur Replace-By-Fee (RBF BIP 125), relative timelock (BIP 68), dan apakah nLockTime diaktifkan.',
      });
      cursor += 4;

      inputs.push({
        index: i,
        prevTxidRawHex,
        prevTxidDisplay,
        voutIndex,
        isCoinbase,
        scriptSigHex,
        scriptSigBytesLen: scriptSigLenInfo.value,
        sequenceHex: bytesToHex(seqBytes),
        sequenceNumber,
        sequenceMeaning: describeSequence(sequenceNumber),
        witnessItems: [],
      });
    }
    nonWitnessChunks.push(bytes.slice(inputsStartByte, cursor));

    // 5. Output count (CompactSize)
    const voutCountInfo = readCanonicalCompactSize(bytes, cursor, 'Jumlah output (vout_count)');
    nonWitnessChunks.push(bytes.slice(cursor, cursor + voutCountInfo.byteLength));
    spans.push({
      id: 'vout-count',
      section: 'vout',
      label: 'Jumlah Output (vout_count)',
      rawHex: voutCountInfo.rawHex,
      startByte: cursor,
      endByte: cursor + voutCountInfo.byteLength,
      decodedValue: `${voutCountInfo.value} output`,
      explanation:
        'Jumlah UTXO baru yang diciptakan oleh transaksi ini (biasanya 1 untuk penerima + 1 untuk kembalian/change).',
    });
    cursor += voutCountInfo.byteLength;

    if (voutCountInfo.value === 0) {
      return emptyFail('Jumlah output tidak boleh 0.');
    }

    // 6. Parse outputs
    const outputsStartByte = cursor;
    const outputs: ParsedTxOutput[] = [];
    for (let j = 0; j < voutCountInfo.value; j++) {
      if (cursor + 8 > bytes.length) throw new Error(`Output #${j} terpotong pada nValue.`);
      const valBytes = bytes.slice(cursor, cursor + 8);
      const valueSatoshis = readUint64LE(bytes, cursor);
      const valueBtc = formatSatoshisToBtc(valueSatoshis);
      spans.push({
        id: `out-${j}-val`,
        section: 'vout',
        label: `Output #${j} · Nilai (nValue)`,
        rawHex: bytesToHex(valBytes),
        startByte: cursor,
        endByte: cursor + 8,
        decodedValue: `${valueSatoshis.toLocaleString('id-ID')} sat (${valueBtc})`,
        explanation:
          '8 byte Little-Endian (uint64) yang menyimpan jumlah satoshi (1 BTC = 100.000.000 satoshi).',
      });
      cursor += 8;

      const spkLenInfo = readCanonicalCompactSize(bytes, cursor, `Panjang scriptPubKey output #${j}`);
      spans.push({
        id: `out-${j}-spk-len`,
        section: 'vout',
        label: `Output #${j} · Panjang scriptPubKey`,
        rawHex: spkLenInfo.rawHex,
        startByte: cursor,
        endByte: cursor + spkLenInfo.byteLength,
        decodedValue: `${spkLenInfo.value} byte`,
        explanation: 'Panjang skrip pengunci (scriptPubKey) dalam byte.',
      });
      cursor += spkLenInfo.byteLength;

      if (cursor + spkLenInfo.value > bytes.length) {
        throw new Error(`Output #${j} terpotong pada isi scriptPubKey.`);
      }
      const spkBytes = bytes.slice(cursor, cursor + spkLenInfo.value);
      const classified = classifyScriptPubKey(spkBytes, network);
      spans.push({
        id: `out-${j}-spk`,
        section: 'vout',
        label: `Output #${j} · scriptPubKey (${classified.scriptType})`,
        rawHex: bytesToHex(spkBytes),
        startByte: cursor,
        endByte: cursor + spkLenInfo.value,
        decodedValue: classified.decodedAddress
          ? `Tujuan: ${classified.decodedAddress}`
          : classified.asmSummary,
        explanation:
          'Aturan kunci (locking script) yang menetapkan syarat siapa yang boleh membelanjakan UTXO baru ini nanti.',
      });
      cursor += spkLenInfo.value;

      outputs.push({
        index: j,
        valueSatoshis,
        valueBtc,
        valueHexLE: bytesToHex(valBytes),
        scriptPubKeyHex: bytesToHex(spkBytes),
        scriptType: classified.scriptType,
        decodedAddress: classified.decodedAddress,
        asmSummary: classified.asmSummary,
      });
    }
    nonWitnessChunks.push(bytes.slice(outputsStartByte, cursor));

    // 7. Parse Witness Stacks if SegWit
    let witnessBytesLen = 0;
    if (isSegwit) {
      const witnessStart = cursor;
      for (let i = 0; i < inputs.length; i++) {
        const stackCountInfo = readCanonicalCompactSize(bytes, cursor, `Jumlah item witness input #${i}`);
        spans.push({
          id: `wit-${i}-count`,
          section: 'witness',
          label: `Witness Input #${i} · Jumlah Item Stack`,
          rawHex: stackCountInfo.rawHex,
          startByte: cursor,
          endByte: cursor + stackCountInfo.byteLength,
          decodedValue: `${stackCountInfo.value} item`,
          explanation:
            'Jumlah elemen data saksi (misal: 2 item pada P2WPKH = tanda tangan + kunci publik) untuk Input ke-' + i + '.',
        });
        cursor += stackCountInfo.byteLength;

        for (let k = 0; k < stackCountInfo.value; k++) {
          const itemLenInfo = readCanonicalCompactSize(bytes, cursor, `Panjang item witness input #${i} #${k}`);
          cursor += itemLenInfo.byteLength;
          if (cursor + itemLenInfo.value > bytes.length) {
            throw new Error(`Witness Input #${i} item #${k} terpotong.`);
          }
          const itemBytes = bytes.slice(cursor - itemLenInfo.byteLength, cursor + itemLenInfo.value);
          const itemData = bytes.slice(cursor, cursor + itemLenInfo.value);
          const itemHex = bytesToHex(itemData);
          inputs[i].witnessItems.push(itemHex);
          spans.push({
            id: `wit-${i}-item-${k}`,
            section: 'witness',
            label: `Witness Input #${i} · Item #${k} (${itemLenInfo.value} byte)`,
            rawHex: bytesToHex(itemBytes),
            startByte: cursor - itemLenInfo.byteLength,
            endByte: cursor + itemLenInfo.value,
            decodedValue:
              itemLenInfo.value === 33
                ? `Kunci Publik Terkompresi (${itemHex.slice(0, 16)}...)`
                : itemLenInfo.value >= 70 && itemLenInfo.value <= 73
                  ? `Tanda Tangan ECDSA DER (${itemLenInfo.value} byte)`
                  : `${itemLenInfo.value} byte data witness`,
            explanation:
              'Data pembuka kunci yang dipisahkan ke blok Witness sehingga tidak memengaruhi TXID dan mendapat diskon 75% weight.',
          });
          cursor += itemLenInfo.value;
        }
      }
      witnessBytesLen = 2 + (cursor - witnessStart); // marker+flag (2) + witness stack
    }

    // 8. Locktime (4 bytes LE)
    if (cursor + 4 > bytes.length) throw new Error('Data nLockTime (4 byte akhir) tidak lengkap.');
    const lockBytes = bytes.slice(cursor, cursor + 4);
    nonWitnessChunks.push(lockBytes);
    const locktime = readUint32LE(bytes, cursor);
    spans.push({
      id: 'locktime',
      section: 'locktime',
      label: 'nLockTime',
      rawHex: bytesToHex(lockBytes),
      startByte: cursor,
      endByte: cursor + 4,
      decodedValue: describeLocktime(locktime),
      explanation:
        '4 byte Little-Endian paling belakang yang menetapkan waktu paling awal transaksi boleh dimasukkan ke dalam blok.',
    });
    cursor += 4;

    if (cursor !== bytes.length) {
      return emptyFail(
        `Ada ${bytes.length - cursor} byte berlebih di ujung data setelah nLockTime.`
      );
    }

    // Compute TXID (non-witness double SHA-256 reversed) & WTXID (full double SHA-256 reversed)
    const baseTotalLen = nonWitnessChunks.reduce((acc, c) => acc + c.length, 0);
    const baseTxBytes = new Uint8Array(baseTotalLen);
    let pos = 0;
    for (const chunk of nonWitnessChunks) {
      baseTxBytes.set(chunk, pos);
      pos += chunk.length;
    }

    const txidHash = sha256dFast(baseTxBytes).digestBytes;
    const txid = bytesToHex(reverseBytes(txidHash));

    const wtxid = isSegwit
      ? bytesToHex(reverseBytes(sha256dFast(bytes).digestBytes))
      : txid;

    const totalBytes = bytes.length;
    const baseBytes = baseTxBytes.length;
    const weightUnits = baseBytes * 3 + totalBytes;
    const vBytes = Math.ceil(weightUnits / 4);

    return {
      valid: true,
      rawHex: cleanHex,
      totalBytes,
      baseBytes,
      witnessBytes: witnessBytesLen,
      weightUnits,
      vBytes,
      version,
      versionHex: bytesToHex(versionBytes),
      isSegwit,
      markerFlagHex,
      inputs,
      outputs,
      locktime,
      locktimeHex: bytesToHex(lockBytes),
      locktimeMeaning: describeLocktime(locktime),
      txid,
      wtxid,
      spans,
    };
  } catch (err) {
    return emptyFail(err instanceof Error ? err.message : 'Gagal membaca byte transaksi.');
  }
}

// Convert Mainnet/Testnet address to scriptPubKey bytes
export function addressToScriptPubKey(address: string): {
  valid: boolean;
  script?: Uint8Array;
  error?: string;
} {
  const addr = address.trim();
  const lower = addr.toLowerCase();
  if (lower.startsWith('bc1') || lower.startsWith('tb1') || lower.startsWith('bcrt1')) {
    const dec = decodeSegwitAddress(addr);
    if (!dec.valid || !dec.programHex || dec.witnessVersion === undefined) {
      return { valid: false, error: dec.error ?? 'Alamat SegWit/Taproot tidak valid.' };
    }
    const prog = hexToBytes(dec.programHex).bytes!;
    const opVer = dec.witnessVersion === 0 ? 0x00 : 0x50 + dec.witnessVersion;
    const out = new Uint8Array(2 + prog.length);
    out[0] = opVer;
    out[1] = prog.length;
    out.set(prog, 2);
    return { valid: true, script: out };
  }

  const b58 = decodeBase58Check(addr);
  if (!b58.valid || !b58.payloadHex || b58.versionByte === undefined) {
    return { valid: false, error: b58.error ?? 'Alamat Base58Check tidak valid.' };
  }
  const hash20 = hexToBytes(b58.payloadHex).bytes!;
  if (hash20.length !== 20) {
    return { valid: false, error: 'Payload alamat harus tepat 20 byte.' };
  }
  if (b58.versionByte === 0x00 || b58.versionByte === 0x6f) {
    // P2PKH: 76 a9 14 <20> 88 ac
    const out = new Uint8Array(25);
    out[0] = 0x76;
    out[1] = 0xa9;
    out[2] = 0x14;
    out.set(hash20, 3);
    out[23] = 0x88;
    out[24] = 0xac;
    return { valid: true, script: out };
  }
  if (b58.versionByte === 0x05 || b58.versionByte === 0xc4) {
    // P2SH: a9 14 <20> 87
    const out = new Uint8Array(23);
    out[0] = 0xa9;
    out[1] = 0x14;
    out.set(hash20, 2);
    out[22] = 0x87;
    return { valid: true, script: out };
  }
  return { valid: false, error: 'Prefix alamat tidak dikenali.' };
}


/**
 * Lapisan presentasi di atas parser: menyajikan hasil parsing apa adanya.
 * Sengaja dipisah dari parseRawTransaction agar jelas bahwa "memparse"
 * tidak sama dengan "memvalidasi".
 */
export function decodeTransaction(
  hexInput: string,
  network: BitcoinNetworkId = 'mainnet'
): ParsedTransaction {
  return parseRawTransaction(hexInput, network);
}

export interface TransactionStructureValidation {
  valid: boolean;
  errors: string[];
  totalOutputSatoshis: bigint;
  maxMoneySatoshis: bigint;
  /** Selalu false: modul ini tidak menerapkan validasi konsensus penuh. */
  consensusValidated: false;
  note: string;
}

/**
 * Pemeriksaan STRUKTUR dasar atas hasil parsing (bukan konsensus):
 * jumlah input/output, nilai output terhadap MAX_MONEY, total output,
 * dan outpoint input yang terduplikasi dalam satu transaksi.
 */
export function validateTransactionStructure(
  parsed: ParsedTransaction
): TransactionStructureValidation {
  const errors: string[] = [];
  if (!parsed.valid) {
    errors.push(parsed.error ?? 'Transaksi tidak valid hasil parsing.');
  }
  if (parsed.inputs.length === 0) errors.push('Transaksi tidak memiliki input.');
  if (parsed.outputs.length === 0) errors.push('Transaksi tidak memiliki output.');

  let total = 0n;
  for (const out of parsed.outputs) {
    if (out.valueSatoshis < 0n) {
      errors.push(`Output #${out.index} bernilai negatif.`);
    }
    if (out.valueSatoshis > MAX_MONEY_SATOSHIS) {
      errors.push(
        `Output #${out.index} (${out.valueSatoshis} sat) melebihi MAX_MONEY (21 juta BTC).`
      );
    }
    total += out.valueSatoshis;
  }
  if (total > MAX_MONEY_SATOSHIS) {
    errors.push(
      `Total output ${total} sat melebihi MAX_MONEY ${MAX_MONEY_SATOSHIS} sat (21 juta BTC).`
    );
  }

  const seen = new Set<string>();
  for (const inp of parsed.inputs) {
    if (inp.isCoinbase) continue;
    const key = `${inp.prevTxidDisplay}:${inp.voutIndex}`;
    if (seen.has(key)) {
      errors.push(
        `Input #${inp.index} menduplikasi outpoint yang sama (${key}) — dua input tidak boleh membelanjakan UTXO yang sama dalam satu transaksi.`
      );
    }
    seen.add(key);
  }

  return {
    valid: errors.length === 0,
    errors,
    totalOutputSatoshis: total,
    maxMoneySatoshis: MAX_MONEY_SATOSHIS,
    consensusValidated: false,
    note: 'Hanya validasi struktur dasar. Kelayakan konsensus penuh (UTXO ada & belum dibelanjakan, tanda tangan sah, aturan blok) tidak diperiksa di modul ini.',
  };
}

function compactSizeByteLength(n: number): number {
  if (n < 0xfd) return 1;
  if (n <= 0xffff) return 3;
  if (n <= 0xffffffff) return 5;
  return 9;
}

export type DustScriptKind = 'p2pkh' | 'p2sh' | 'p2wpkh' | 'p2wsh' | 'p2tr' | 'other';

/** Klasifikasikan jenis scriptPubKey yang relevan untuk estimasi dust. */
export function dustScriptKind(scriptPubKeyHex: string): DustScriptKind {
  const hex = scriptPubKeyHex.trim().toLowerCase();
  if (hex.startsWith('5120') && hex.length === 68) return 'p2tr';
  if (hex.startsWith('0014') && hex.length === 44) return 'p2wpkh';
  if (hex.startsWith('0020') && hex.length === 68) return 'p2wsh';
  if (hex.startsWith('76a914') && hex.endsWith('88ac')) return 'p2pkh';
  if (hex.startsWith('a914') && hex.endsWith('87')) return 'p2sh';
  return 'other';
}

/**
 * Estimasi ambang dust ala Bitcoin Core GetDustThreshold — ini kebijakan
 * MEMPOOL (relay policy), bukan aturan konsensus: transaksi berisi output
 * dust tetap sah secara konsensus, hanya kurang disukai untuk direlay.
 *
 * Rumus edukasi mengikuti Core:
 *   threshold = (ukuranOutput + ukuranInputBelanja) * 3 * feeRateSatPerVb
 * dengan ukuranInputBelanja 148 byte (legacy) / 67 (witness v0) / 57 (Taproot),
 * dan ukuranOutput = 8 (nilai) + CompactSize(scriptPubKey) + scriptPubKey.
 * Output OP_RETURN bersifat provably unspendable sehingga tidak dinilai dust
 * (fungsi mengembalikan null).
 */
export function estimateDustThresholdSat(
  scriptPubKeyHex: string,
  dustRelayFeeSatPerVb = 3
): bigint | null {
  const parsed = hexToBytes(scriptPubKeyHex.trim());
  if (!parsed.bytes || parsed.bytes.length === 0) return null;
  if (parsed.bytes[0] === 0x6a) return null; // OP_RETURN: bukan dust.
  if (!Number.isFinite(dustRelayFeeSatPerVb) || dustRelayFeeSatPerVb < 0) return null;

  const spkLength = parsed.bytes.length;
  const outputSize = 8 + compactSizeByteLength(spkLength) + spkLength;
  const kind = dustScriptKind(scriptPubKeyHex);
  const spendSize = kind === 'p2tr' ? 57 : kind === 'p2wpkh' || kind === 'p2wsh' ? 67 : 148;
  const threshold = (outputSize + spendSize) * 3 * dustRelayFeeSatPerVb;
  return BigInt(Math.ceil(threshold));
}

/** True bila nilai output berada di bawah ambang dust (kebijakan mempool). */
export function isDustOutput(
  valueSatoshis: bigint,
  scriptPubKeyHex: string,
  dustRelayFeeSatPerVb = 3
): boolean {
  const threshold = estimateDustThresholdSat(scriptPubKeyHex, dustRelayFeeSatPerVb);
  if (threshold === null) return false;
  return valueSatoshis < threshold;
}

export interface PracticeUtxo {
  id: string;
  label: string;
  txid: string;
  vout: number;
  amountSat: bigint;
  type: 'P2WPKH' | 'P2PKH';
  address: string;
}

export interface BuildTxParams {
  selectedUtxos: PracticeUtxo[];
  recipientAddress: string;
  sendSat: bigint;
  feeSat: bigint;
  changeAddress: string;
  version?: number;
  locktime?: number;
  enableRbf?: boolean;
  includeSampleWitness?: boolean;
}

export function buildPracticeTransaction(params: BuildTxParams): {
  valid: boolean;
  error?: string;
  parsed?: ParsedTransaction;
  totalInputSat: bigint;
  changeSat: bigint;
} {
  const totalInputSat = params.selectedUtxos.reduce((acc, u) => acc + u.amountSat, 0n);
  if (params.selectedUtxos.length === 0) {
    return {
      valid: false,
      error: 'Pilih minimal 1 koin UTXO sebagai bahan masukan (Input).',
      totalInputSat,
      changeSat: 0n,
    };
  }
  if (params.sendSat <= 0n) {
    return {
      valid: false,
      error: 'Jumlah kirim harus lebih besar dari 0 satoshi.',
      totalInputSat,
      changeSat: 0n,
    };
  }
  if (params.feeSat < 0n) {
    return {
      valid: false,
      error: 'Biaya penambang tidak boleh negatif.',
      totalInputSat,
      changeSat: 0n,
    };
  }
  const needed = params.sendSat + params.feeSat;
  if (totalInputSat < needed) {
    return {
      valid: false,
      error: `Saldo UTXO terpilih (${totalInputSat.toLocaleString('id-ID')} sat) kurang untuk kirim + fee (${needed.toLocaleString('id-ID')} sat). Pilih tambahan UTXO!`,
      totalInputSat,
      changeSat: 0n,
    };
  }

  const changeSat = totalInputSat - needed;
  const recipScriptRes = addressToScriptPubKey(params.recipientAddress);
  if (!recipScriptRes.valid || !recipScriptRes.script) {
    return {
      valid: false,
      error: `Alamat tujuan tidak valid: ${recipScriptRes.error}`,
      totalInputSat,
      changeSat,
    };
  }

  const includeChange = changeSat >= 546n; // Bitcoin Core dust limit awareness
  let changeScript: Uint8Array | null = null;
  if (includeChange) {
    const chRes = addressToScriptPubKey(params.changeAddress);
    if (!chRes.valid || !chRes.script) {
      return {
        valid: false,
        error: `Alamat kembalian tidak valid: ${chRes.error}`,
        totalInputSat,
        changeSat,
      };
    }
    changeScript = chRes.script;
  }

  const useSegwit =
    Boolean(params.includeSampleWitness) &&
    params.selectedUtxos.some((u) => u.type === 'P2WPKH');

  const chunks: Uint8Array[] = [];
  chunks.push(writeUint32LE(params.version ?? 2));
  if (useSegwit) {
    chunks.push(new Uint8Array([0x00, 0x01]));
  }

  // Inputs
  chunks.push(writeCompactSize(params.selectedUtxos.length));
  const seqNum = params.enableRbf ? 0xfffffffd : 0xffffffff;
  const sampleCompressedPub = hexToBytes(
    '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
  ).bytes!;
  // Practice 71-byte ECDSA DER placeholder (valid DER framing for visual structural study only)
  const practiceDerSig = hexToBytes(
    '30440220' +
      '1111111111111111111111111111111111111111111111111111111111111111' +
      '0220' +
      '2222222222222222222222222222222222222222222222222222222222222222' +
      '01'
  ).bytes!;

  for (const utxo of params.selectedUtxos) {
    const txidBytes = reverseBytes(hexToBytes(utxo.txid).bytes!);
    chunks.push(txidBytes);
    chunks.push(writeUint32LE(utxo.vout));
    if (utxo.type === 'P2PKH' && params.includeSampleWitness) {
      // Legacy scriptSig pushes sig + pubkey
      const scriptSig = new Uint8Array(1 + practiceDerSig.length + 1 + sampleCompressedPub.length);
      scriptSig[0] = practiceDerSig.length;
      scriptSig.set(practiceDerSig, 1);
      scriptSig[1 + practiceDerSig.length] = sampleCompressedPub.length;
      scriptSig.set(sampleCompressedPub, 2 + practiceDerSig.length);
      chunks.push(writeCompactSize(scriptSig.length));
      chunks.push(scriptSig);
    } else {
      chunks.push(new Uint8Array([0x00])); // empty scriptSig for P2WPKH or unsigned
    }
    chunks.push(writeUint32LE(seqNum));
  }

  // Outputs
  const outputsList: { sat: bigint; script: Uint8Array }[] = [
    { sat: params.sendSat, script: recipScriptRes.script },
  ];
  if (includeChange && changeScript) {
    outputsList.push({ sat: changeSat, script: changeScript });
  }

  chunks.push(writeCompactSize(outputsList.length));
  for (const out of outputsList) {
    chunks.push(writeUint64LE(out.sat));
    chunks.push(writeCompactSize(out.script.length));
    chunks.push(out.script);
  }

  // Witness stacks if SegWit
  if (useSegwit) {
    for (const utxo of params.selectedUtxos) {
      if (utxo.type === 'P2WPKH') {
        chunks.push(new Uint8Array([0x02])); // 2 stack items
        chunks.push(writeCompactSize(practiceDerSig.length));
        chunks.push(practiceDerSig);
        chunks.push(writeCompactSize(sampleCompressedPub.length));
        chunks.push(sampleCompressedPub);
      } else {
        chunks.push(new Uint8Array([0x00])); // empty witness for non-segwit input
      }
    }
  }

  // nLockTime
  chunks.push(writeUint32LE(params.locktime ?? 0));

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const fullBytes = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    fullBytes.set(c, offset);
    offset += c.length;
  }

  const parsed = parseRawTransaction(bytesToHex(fullBytes));
  return {
    valid: parsed.valid,
    error: parsed.error,
    parsed,
    totalInputSat,
    changeSat,
  };
}
