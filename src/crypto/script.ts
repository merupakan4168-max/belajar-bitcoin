import {
  bytesToHex,
  hash160,
  hexToBytes,
  ripemd160,
  sha256,
  sha256dFast,
  utf8ToBytes,
} from './hash';
import { secp256k1DecompressY } from './secp256k1';

export type ScriptSection = 'unlocking' | 'locking';

export interface ScriptToken {
  id: string;
  rawText: string;
  kind: 'opcode' | 'data';
  opcode?: string;
  opcodeByte?: number;
  dataBytes?: Uint8Array;
  dataHex?: string;
  dataLabel?: string;
  serializedHex: string;
  section: ScriptSection;
  description: string;
}

export interface StackEntry {
  id: string;
  hex: string;
  bytes: Uint8Array;
  byteLength: number;
  label: string;
  numericValue: number | null;
  asciiPreview: string | null;
  isTruthy: boolean;
}

export interface ScriptExecutionStep {
  stepIndex: number; // 0 = initial empty stack, 1..N = after token (stepIndex - 1)
  tokenIndex: number | null; // index into tokens array
  token: ScriptToken | null;
  actionTitle: string;
  actionDetail: string;
  stackBefore: StackEntry[];
  stackAfter: StackEntry[];
  altStackAfter: StackEntry[];
  status: 'init' | 'ok' | 'error';
  errorCode?: string;
  errorMessage?: string;
}

export type ScriptSignatureMode = 'educational' | 'verified';

export interface ScriptExecutionContext {
  locktime: number; // transaction nLockTime
  sequence: number; // input nSequence (0xffffffff disables CLTV/CSV)
  /**
   * Saklar lama mode edukasi: true menganggap signature DER yang
   * formatnya sah sebagai "sah" TANPA verifikasi ECDSA terhadap sighash.
   */
  simulateValidSig: boolean;
  /**
   * Mode tanda tangan eksplisit (Prompt 4).
   * - 'educational' (default): memakai simulateValidSig, hasilnya SIMULASI.
   * - 'verified': hasil berasal dari verifySignature (verifier nyata,
   *   misalnya dari Modul 6). Wajib menyediakan verifySignature.
   */
  signatureMode?: ScriptSignatureMode;
  /**
   * Verifier kriptografi sungguhan untuk mode 'verified': menerima byte
   * signature (termasuk byte sighash di akhir untuk DER) dan byte pubkey.
   * Bila tidak disediakan dalam mode 'verified', OP_CHECKSIG gagal dengan
   * pesan eksplisit — tidak pernah diam-diam dianggap sah.
   */
  verifySignature?: (signatureBytes: Uint8Array, pubkeyBytes: Uint8Array) => boolean;
}

/** Batas-batas consensus/policy yang didokumentasikan untuk simulator ini. */
export const SCRIPT_LIMITS = {
  /** Maksimum elemen pada main stack + altstack selama eksekusi (BIP 62-era). */
  maxStackElements: 1000,
  /** Maksimum ukuran satu elemen yang di-push (520 byte, BIP 62-era). */
  maxElementSize: 520,
  /** Maksimum ukuran scriptPubKey/scriptSig gabungan yang dieksekusi di sini. */
  maxScriptSize: 10_000,
} as const;

/** Opcode yang TIDAK didukung simulator ini, beserta alasannya. */
export const UNSUPPORTED_OPCODES: Array<{ name: string; byte?: number; reason: string }> = [
  { name: 'OP_CAT', byte: 0x7e, reason: 'Disabled sejak awal; tidak dieksekusi.' },
  { name: 'OP_SUBSTR', byte: 0x7f, reason: 'Disabled sejak awal; tidak dieksekusi.' },
  { name: 'OP_LEFT / OP_RIGHT', byte: 0x80, reason: 'Disabled sejak awal; tidak dieksekusi.' },
  { name: 'OP_INVERT / OP_AND / OP_OR / OP_XOR', reason: 'Disabled sejak awal; tidak dieksekusi.' },
  { name: 'OP_2MUL / OP_2DIV', reason: 'Disabled sejak awal; tidak dieksekusi.' },
  { name: 'OP_MUL / OP_DIV / OP_MOD', reason: 'Disabled sejak awal (potensi DoS); tidak dieksekusi.' },
  { name: 'OP_LSHIFT / OP_RSHIFT', reason: 'Tidak pernah aktif di jaringan; tidak dieksekusi.' },
  { name: 'OP_RESERVED (0x50)', byte: 0x50, reason: 'Reserved — menandai script gagal bila dieksekusi; tidak dijalankan di sini.' },
  { name: 'OP_VER (0x62, 0x64, 0x65)', reason: 'Reserved untuk soft fork masa depan; tidak dieksekusi.' },
  { name: 'OP_CHECKSIGADD (Tapscript)', byte: 0xba, reason: 'Opcode Tapscript BIP 342; simulator ini hanya menjalankan script legacy/SegWit v0.' },
  { name: 'OP_CAT versi Tapscript', reason: 'Usulan Tapscript; bukan konsensus aktif, tidak didukung.' },
];

export interface ScriptExecutionResult {
  validParse: boolean;
  parseError?: string;
  tokens: ScriptToken[];
  unlockingHex: string;
  unlockingByteLength: number;
  lockingHex: string;
  lockingByteLength: number;
  combinedHex: string;
  steps: ScriptExecutionStep[];
  finalStack: StackEntry[];
  success: boolean;
  finalErrorCode?: string;
  finalErrorMessage?: string;
  /** Mode tanda tangan yang benar-benar dipakai eksekusi ini. */
  signatureMode: ScriptSignatureMode;
}

// Opcode table matching Bitcoin Core src/script/script.h (enum opcodetype)
export const OPCODE_TABLE: Record<string, { byte: number; desc: string }> = {
  OP_0: { byte: 0x00, desc: 'Menaruh array byte kosong (nilai 0 / False) ke atas stack.' },
  OP_FALSE: { byte: 0x00, desc: 'Alias untuk OP_0: menaruh array byte kosong (False) ke stack.' },
  OP_1NEGATE: { byte: 0x4f, desc: 'Menaruh angka -1 (byte 0x81) ke atas stack.' },
  OP_1: { byte: 0x51, desc: 'Menaruh angka 1 (True) ke atas stack.' },
  OP_TRUE: { byte: 0x51, desc: 'Alias untuk OP_1: menaruh angka 1 (True) ke atas stack.' },
  OP_2: { byte: 0x52, desc: 'Menaruh angka 2 ke atas stack.' },
  OP_3: { byte: 0x53, desc: 'Menaruh angka 3 ke atas stack.' },
  OP_4: { byte: 0x54, desc: 'Menaruh angka 4 ke atas stack.' },
  OP_5: { byte: 0x55, desc: 'Menaruh angka 5 ke atas stack.' },
  OP_6: { byte: 0x56, desc: 'Menaruh angka 6 ke atas stack.' },
  OP_7: { byte: 0x57, desc: 'Menaruh angka 7 ke atas stack.' },
  OP_8: { byte: 0x58, desc: 'Menaruh angka 8 ke atas stack.' },
  OP_9: { byte: 0x59, desc: 'Menaruh angka 9 ke atas stack.' },
  OP_10: { byte: 0x5a, desc: 'Menaruh angka 10 ke atas stack.' },
  OP_11: { byte: 0x5b, desc: 'Menaruh angka 11 ke atas stack.' },
  OP_12: { byte: 0x5c, desc: 'Menaruh angka 12 ke atas stack.' },
  OP_13: { byte: 0x5d, desc: 'Menaruh angka 13 ke atas stack.' },
  OP_14: { byte: 0x5e, desc: 'Menaruh angka 14 ke atas stack.' },
  OP_15: { byte: 0x5f, desc: 'Menaruh angka 15 ke atas stack.' },
  OP_16: { byte: 0x60, desc: 'Menaruh angka 16 ke atas stack.' },
  OP_NOP: { byte: 0x61, desc: 'Tidak melakukan operasi apa pun (No-Op).' },
  OP_IF: { byte: 0x63, desc: 'Jika elemen teratas stack True, jalankan blok kode hingga OP_ELSE/OP_ENDIF.' },
  OP_NOTIF: { byte: 0x64, desc: 'Jika elemen teratas stack False, jalankan blok kode hingga OP_ELSE/OP_ENDIF.' },
  OP_ELSE: { byte: 0x67, desc: 'Membalik kondisi cabang OP_IF / OP_NOTIF saat ini.' },
  OP_ENDIF: { byte: 0x68, desc: 'Menutup blok kondisional OP_IF / OP_NOTIF.' },
  OP_VERIFY: { byte: 0x69, desc: 'Mengambil elemen teratas; menggagalkan skrip seketika jika False.' },
  OP_RETURN: { byte: 0x6a, desc: 'Menandai output unspendable (tidak dapat dibelanjakan selamanya) dan langsung menggagalkan skrip.' },
  OP_TOALTSTACK: { byte: 0x6b, desc: 'Memindahkan elemen teratas dari stack utama ke altstack (stack cadangan).' },
  OP_FROMALTSTACK: { byte: 0x6c, desc: 'Memindahkan elemen teratas dari altstack kembali ke stack utama.' },
  OP_2DROP: { byte: 0x6d, desc: 'Membuang 2 elemen teratas stack.' },
  OP_2DUP: { byte: 0x6e, desc: 'Menggandakan 2 elemen teratas stack dengan urutan yang sama.' },
  OP_DEPTH: { byte: 0x74, desc: 'Menaruh jumlah total elemen yang saat ini berada di stack.' },
  OP_DROP: { byte: 0x75, desc: 'Membuang 1 elemen paling atas dari stack.' },
  OP_DUP: { byte: 0x76, desc: 'Menggandakan elemen paling atas stack dan menaruh salinannya di puncak.' },
  OP_NIP: { byte: 0x77, desc: 'Menghapus elemen kedua dari atas stack (elemen di bawah puncak).' },
  OP_OVER: { byte: 0x78, desc: 'Menyalin elemen kedua dari atas ke puncak stack.' },
  OP_ROT: { byte: 0x7b, desc: 'Memutar 3 elemen teratas: elemen ke-3 naik ke puncak.' },
  OP_SWAP: { byte: 0x7c, desc: 'Menukar posisi 2 elemen teratas di stack.' },
  OP_SIZE: { byte: 0x82, desc: 'Mengukur panjang byte elemen teratas (tanpa membuangnya) dan menaruh hasilnya di atas.' },
  OP_EQUAL: { byte: 0x87, desc: 'Membandingkan 2 elemen teratas secara persis byte-per-byte; menaruh 1 jika sama atau 0 jika beda.' },
  OP_EQUALVERIFY: { byte: 0x88, desc: 'Menjalankan OP_EQUAL lalu OP_VERIFY: gagal total jika 2 elemen teratas tidak identik.' },
  OP_1ADD: { byte: 0x8b, desc: 'Menambah 1 pada bilangan bulat teratas stack.' },
  OP_1SUB: { byte: 0x8c, desc: 'Mengurangi 1 dari bilangan bulat teratas stack.' },
  OP_NOT: { byte: 0x91, desc: 'Jika input 0 ubah menjadi 1; selain 0 ubah menjadi 0.' },
  OP_0NOTEQUAL: { byte: 0x92, desc: 'Menghasilkan 0 jika input adalah 0, selain itu 1.' },
  OP_ADD: { byte: 0x93, desc: 'Menjumlahkan 2 bilangan bulat teratas (a + b).' },
  OP_SUB: { byte: 0x94, desc: 'Mengurangi bilangan kedua dari atas dengan puncak (a - b).' },
  OP_NUMEQUAL: { byte: 0x9c, desc: 'Menguji kesamaan nilai numerik CScriptNum dari 2 item teratas.' },
  OP_NUMEQUALVERIFY: { byte: 0x9d, desc: 'Menjalankan OP_NUMEQUAL lalu langsung gagalkan skrip jika tidak sama.' },
  OP_LESSTHAN: { byte: 0x9f, desc: 'Menghasilkan 1 jika a < b (a di bawah b), else 0.' },
  OP_GREATERTHAN: { byte: 0xa0, desc: 'Menghasilkan 1 jika a > b (a di bawah b), else 0.' },
  OP_MIN: { byte: 0xa3, desc: 'Mengambil nilai terkecil dari 2 bilangan teratas.' },
  OP_MAX: { byte: 0xa4, desc: 'Mengambil nilai terbesar dari 2 bilangan teratas.' },
  OP_RIPEMD160: { byte: 0xa6, desc: 'Mengambil item teratas, menghitung hash RIPEMD-160 (20 byte), lalu menaruhnya kembali.' },
  OP_SHA256: { byte: 0xa8, desc: 'Mengambil item teratas, menghitung hash SHA-256 (32 byte), lalu menaruhnya kembali.' },
  OP_HASH160: { byte: 0xa9, desc: 'Mengambil item teratas lalu menghitung RIPEMD160(SHA256(x)) -> 20 byte.' },
  OP_HASH256: { byte: 0xaa, desc: 'Mengambil item teratas lalu menghitung double-SHA256 -> 32 byte.' },
  OP_CHECKSIG: { byte: 0xac, desc: 'Mengambil pubkey (puncak) dan signature (di bawahnya), memvalidasi tanda tangan transaksi.' },
  OP_CHECKSIGVERIFY: { byte: 0xad, desc: 'Menjalankan OP_CHECKSIG lalu langsung gagalkan skrip jika tanda tangan tidak sah.' },
  OP_CHECKMULTISIG: { byte: 0xae, desc: 'Memeriksa m tanda tangan sah dari n kunci publik (wajib diawali OP_0 dummy menurut BIP 147).' },
  OP_CHECKMULTISIGVERIFY: { byte: 0xaf, desc: 'Menjalankan OP_CHECKMULTISIG lalu langsung gagalkan skrip jika gagal.' },
  OP_CHECKLOCKTIMEVERIFY: { byte: 0xb1, desc: 'BIP 65: Mengecek apakah item teratas <= nLockTime transaksi tanpa membuangnya dari stack.' },
  OP_CLTV: { byte: 0xb1, desc: 'Alias singkat untuk OP_CHECKLOCKTIMEVERIFY (0xb1, BIP 65).' },
  OP_CHECKSEQUENCEVERIFY: { byte: 0xb2, desc: 'BIP 112: Mengecek sequence relatif input (blok atau waktu) tanpa membuang item teratas stack.' },
  OP_CSV: { byte: 0xb2, desc: 'Alias singkat untuk OP_CHECKSEQUENCEVERIFY (0xb2, BIP 112).' },
};

/** Opcode yang BENAR-BENAR dieksekusi simulator ini (alias nama disaring). */
export const SUPPORTED_OPCODES: string[] = Object.keys(OPCODE_TABLE).filter(
  (name) => !['OP_FALSE', 'OP_TRUE', 'OP_CLTV', 'OP_CSV'].includes(name)
);



// Bitcoin Core CastToBool (src/script/interpreter.cpp)
export function castToBool(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] !== 0) {
      // Negative zero (0x80 at the last byte while all preceding bytes are 0) is false
      if (i === bytes.length - 1 && bytes[i] === 0x80) {
        return false;
      }
      return true;
    }
  }
  return false;
}

// Bitcoin Core CScriptNum encoding (little-endian signed magnitude)
export function encodeScriptNum(num: number): Uint8Array {
  if (num === 0) return new Uint8Array(0);
  const result: number[] = [];
  const neg = num < 0;
  let absvalue = Math.abs(num);

  while (absvalue > 0) {
    result.push(absvalue & 0xff);
    absvalue = Math.floor(absvalue / 256);
  }

  if (result[result.length - 1] & 0x80) {
    result.push(neg ? 0x80 : 0x00);
  } else if (neg) {
    result[result.length - 1] |= 0x80;
  }

  return new Uint8Array(result);
}

// Bitcoin Core CScriptNum decoding (max 4 bytes by default, 5 bytes for CLTV)
export function decodeScriptNum(
  bytes: Uint8Array,
  maxBytes = 4
): { ok: true; value: number } | { ok: false; error: string } {
  if (bytes.length === 0) return { ok: true, value: 0 };
  if (bytes.length > maxBytes) {
    return {
      ok: false,
      error: `SCRIPT_ERR_UNKNOWN_ERROR: CScriptNum melebihi batas ${maxBytes} byte (ditemukan ${bytes.length} byte).`,
    };
  }
  let result = 0;
  for (let i = 0; i < bytes.length; i++) {
    result += bytes[i] * Math.pow(256, i);
  }

  let value: number;
  if (bytes[bytes.length - 1] & 0x80) {
    // Strip sign bit from MSB
    const signMask = 0x80 * Math.pow(256, bytes.length - 1);
    value = -(result - signMask);
  } else {
    value = result;
  }

  // Minimal encoding (RequireMinimal): re-encoding nilai hasil harus
  // menghasilkan byte yang persis sama. Ini sekaligus menolak trailing
  // zero byte dan negative zero (0x80) seperti aturan Bitcoin Core.
  const reencoded = encodeScriptNum(value);
  const isMinimal =
    reencoded.length === bytes.length && reencoded.every((b, i) => b === bytes[i]);
  if (!isMinimal) {
    return {
      ok: false,
      error: 'SCRIPT_ERR_MINIMALDATA: Pengodean angka tidak minimal (trailing zero byte / negative zero).',
    };
  }
  return { ok: true, value };
}

function tryAsciiPreview(bytes: Uint8Array): string | null {
  if (bytes.length === 0 || bytes.length > 48) return null;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] < 0x20 || bytes[i] > 0x7e) return null;
  }
  return new TextDecoder().decode(bytes);
}

let entrySeq = 0;

function makeStackEntry(bytes: Uint8Array, customLabel?: string): StackEntry {
  entrySeq += 1;
  const hex = bytesToHex(bytes);
  const numRes = bytes.length <= 5 ? decodeScriptNum(bytes, 5) : null;
  const numericValue = numRes && numRes.ok ? numRes.value : null;
  const asciiPreview = tryAsciiPreview(bytes);
  let label = customLabel ?? '';
  if (!label) {
    if (bytes.length === 0) label = '<kosong / 0>';
    else if (bytes.length === 20) label = 'Hash160 (20 B)';
    else if (bytes.length === 32) label = 'SHA-256 (32 B)';
    else if (bytes.length === 33 && (bytes[0] === 0x02 || bytes[0] === 0x03))
      label = 'PubKey Compressed (33 B)';
    else if (bytes.length === 65 && bytes[0] === 0x04) label = 'PubKey Uncompressed (65 B)';
    else if (bytes.length >= 64 && bytes[0] === 0x30) label = `Signature DER (${bytes.length} B)`;
    else if (asciiPreview) label = `"${asciiPreview}" (${bytes.length} B)`;
    else if (numericValue !== null) label = `Angka ${numericValue}`;
    else label = `Data ${bytes.length} byte`;
  }
  return {
    id: `stk-${entrySeq}-${hex.slice(0, 8)}`,
    hex,
    bytes,
    byteLength: bytes.length,
    label,
    numericValue,
    asciiPreview,
    isTruthy: castToBool(bytes),
  };
}

function serializePushData(bytes: Uint8Array): string {
  const len = bytes.length;
  const hex = bytesToHex(bytes);
  if (len === 0) return '00';
  if (len <= 0x4b) {
    return len.toString(16).padStart(2, '0') + hex;
  }
  if (len <= 0xff) {
    return '4c' + len.toString(16).padStart(2, '0') + hex;
  }
  const lo = (len & 0xff).toString(16).padStart(2, '0');
  const hi = ((len >> 8) & 0xff).toString(16).padStart(2, '0');
  return '4d' + lo + hi + hex;
}

function splitScriptText(raw: string): { parts: string[]; error?: string } {
  const parts: string[] = [];
  let i = 0;
  const n = raw.length;
  while (i < n) {
    while (i < n && /\s/.test(raw[i])) i++;
    if (i >= n) break;
    if (raw[i] === '"' || raw[i] === "'") {
      const quote = raw[i];
      i++;
      let buf = quote;
      let closed = false;
      while (i < n) {
        buf += raw[i];
        if (raw[i] === quote) {
          closed = true;
          i++;
          break;
        }
        i++;
      }
      if (!closed) {
        return { parts: [], error: `Tanda kutip ${quote} belum ditutup.` };
      }
      parts.push(buf);
    } else {
      let buf = '';
      while (i < n && !/\s/.test(raw[i])) {
        buf += raw[i];
        i++;
      }
      parts.push(buf);
    }
  }
  return { parts };
}

export function tokenizeScriptSection(
  raw: string,
  section: ScriptSection,
  idOffset = 0
): { tokens: ScriptToken[]; error?: string } {
  const split = splitScriptText(raw);
  if (split.error) return { tokens: [], error: split.error };

  const tokens: ScriptToken[] = [];
  for (let idx = 0; idx < split.parts.length; idx++) {
    const part = split.parts[idx];
    const upper = part.toUpperCase();

    if (OPCODE_TABLE[upper]) {
      const info = OPCODE_TABLE[upper];
      const canonical =
        upper === 'OP_CLTV'
          ? 'OP_CHECKLOCKTIMEVERIFY'
          : upper === 'OP_CSV'
            ? 'OP_CHECKSEQUENCEVERIFY'
            : upper;
      tokens.push({
        id: `${section}-${idOffset + idx}-${canonical}`,
        rawText: part,
        kind: 'opcode',
        opcode: canonical,
        opcodeByte: info.byte,
        serializedHex: info.byte.toString(16).padStart(2, '0'),
        section,
        description: info.desc,
      });
      continue;
    }

    // Quoted UTF-8 string
    if (
      (part.startsWith('"') && part.endsWith('"')) ||
      (part.startsWith("'") && part.endsWith("'"))
    ) {
      const inner = part.slice(1, -1);
      const bytes = utf8ToBytes(inner);
      const hex = bytesToHex(bytes);
      tokens.push({
        id: `${section}-${idOffset + idx}-str`,
        rawText: part,
        kind: 'data',
        dataBytes: bytes,
        dataHex: hex,
        dataLabel: `Push "${inner}" (${bytes.length} B)`,
        serializedHex: serializePushData(bytes),
        section,
        description: `Menaruh teks "${inner}" (${bytes.length} byte UTF-8) ke atas stack.`,
      });
      continue;
    }

    // Signed decimal integer (small convenience literal within CScriptNum bounds;
    // long hex strings made only of digits 0-9 like DER signatures must fall through to hex parser)
    if (/^-?(0|[1-9]\d{0,9})$/.test(part)) {
      const num = parseInt(part, 10);
      if (Math.abs(num) <= 0x7fffffff) {
        if (num === 0) {
          tokens.push({
            id: `${section}-${idOffset + idx}-OP_0`,
            rawText: 'OP_0',
            kind: 'opcode',
            opcode: 'OP_0',
            opcodeByte: 0x00,
            serializedHex: '00',
            section,
            description: OPCODE_TABLE.OP_0.desc,
          });
          continue;
        }
        if (num >= 1 && num <= 16) {
          const op = `OP_${num}`;
          const byte = OPCODE_TABLE[op].byte;
          tokens.push({
            id: `${section}-${idOffset + idx}-${op}`,
            rawText: op,
            kind: 'opcode',
            opcode: op,
            opcodeByte: byte,
            serializedHex: byte.toString(16).padStart(2, '0'),
            section,
            description: OPCODE_TABLE[op].desc,
          });
          continue;
        }
        if (num === -1) {
          tokens.push({
            id: `${section}-${idOffset + idx}-OP_1NEGATE`,
            rawText: 'OP_1NEGATE',
            kind: 'opcode',
            opcode: 'OP_1NEGATE',
            opcodeByte: 0x4f,
            serializedHex: '4f',
            section,
            description: OPCODE_TABLE.OP_1NEGATE.desc,
          });
          continue;
        }
        const bytes = encodeScriptNum(num);
        tokens.push({
          id: `${section}-${idOffset + idx}-num`,
          rawText: part,
          kind: 'data',
          dataBytes: bytes,
          dataHex: bytesToHex(bytes),
          dataLabel: `Push angka ${num} (${bytes.length} B)`,
          serializedHex: serializePushData(bytes),
          section,
          description: `Menaruh angka CScriptNum ${num} (${bytesToHex(bytes)}) ke atas stack.`,
        });
        continue;
      }
    }

    // Hex push data: 0x... or <...> or raw even hex >= 2 chars
    const stripped = part.replace(/^0x/i, '').replace(/^<|>$/g, '');
    if (/^[0-9a-fA-F]+$/.test(stripped) && stripped.length % 2 === 0) {
      const parsed = hexToBytes(stripped);
      if (!parsed.bytes) {
        return { tokens: [], error: parsed.error ?? `Hex tidak valid: ${part}` };
      }
      const bytes = parsed.bytes;
      const hex = bytesToHex(bytes);
      tokens.push({
        id: `${section}-${idOffset + idx}-hex`,
        rawText: part,
        kind: 'data',
        dataBytes: bytes,
        dataHex: hex,
        dataLabel: `Push 0x${hex.slice(0, 10)}${hex.length > 10 ? '…' : ''} (${bytes.length} B)`,
        serializedHex: serializePushData(bytes),
        section,
        description: `Menaruh data mentah ${bytes.length} byte ke atas stack.`,
      });
      continue;
    }

    return {
      tokens: [],
      error: `Token tidak dikenal pada ${section === 'unlocking' ? 'scriptSig' : 'scriptPubKey'}: "${part}". Gunakan nama OP_..., angka desimal, teks "kutip", atau hex panjang genap.`,
    };
  }

  return { tokens };
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function validatePubkeyFormat(bytes: Uint8Array): { ok: boolean; reason?: string } {
  if (bytes.length === 33 && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    const xHex = bytesToHex(bytes.slice(1));
    const check = secp256k1DecompressY(xHex, bytes[0] === 0x03);
    return check.valid
      ? { ok: true }
      : { ok: false, reason: 'Kunci publik 33-byte bukan titik sah pada kurva secp256k1.' };
  }
  if (bytes.length === 65 && bytes[0] === 0x04) {
    return { ok: true };
  }
  return {
    ok: false,
    reason: `Panjang/awalan kunci publik tidak valid (${bytes.length} byte, harus 33 byte awalan 02/03 atau 65 byte awalan 04).`,
  };
}

function validatePracticeSignature(bytes: Uint8Array): { ok: boolean; reason?: string } {
  if (bytes.length < 9 || bytes.length > 73) {
    return {
      ok: false,
      reason: `Panjang signature (${bytes.length} B) tidak memenuhi format DER + sighash byte.`,
    };
  }
  if (bytes[0] !== 0x30) {
    return {
      ok: false,
      reason: 'Signature DER harus diawali byte penanda 0x30.',
    };
  }
  return { ok: true };
}

export function executeBitcoinScript(
  unlockingText: string,
  lockingText: string,
  context: ScriptExecutionContext
): ScriptExecutionResult {
  const signatureMode: ScriptSignatureMode = context.signatureMode ?? 'educational';
  const uRes = tokenizeScriptSection(unlockingText, 'unlocking', 0);
  if (uRes.error) {
    return {
      validParse: false,
      parseError: uRes.error,
      tokens: [],
      unlockingHex: '',
      unlockingByteLength: 0,
      lockingHex: '',
      lockingByteLength: 0,
      combinedHex: '',
      steps: [],
      finalStack: [],
      success: false,
      signatureMode,
      finalErrorCode: 'PARSE_ERROR',
      finalErrorMessage: uRes.error,
    };
  }

  const lRes = tokenizeScriptSection(lockingText, 'locking', uRes.tokens.length);
  if (lRes.error) {
    return {
      validParse: false,
      parseError: lRes.error,
      tokens: [],
      unlockingHex: '',
      unlockingByteLength: 0,
      lockingHex: '',
      lockingByteLength: 0,
      combinedHex: '',
      steps: [],
      finalStack: [],
      success: false,
      signatureMode,
      finalErrorCode: 'PARSE_ERROR',
      finalErrorMessage: lRes.error,
    };
  }

  const tokens = [...uRes.tokens, ...lRes.tokens];
  const unlockingHex = uRes.tokens.map((t) => t.serializedHex).join('');
  const lockingHex = lRes.tokens.map((t) => t.serializedHex).join('');
  const combinedHex = unlockingHex + lockingHex;

  if (combinedHex.length / 2 > SCRIPT_LIMITS.maxScriptSize) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps: [],
      finalStack: [],
      success: false,
      signatureMode,
      finalErrorCode: 'SCRIPT_ERR_SCRIPT_TOO_LONG',
      finalErrorMessage: `Script gabungan ${combinedHex.length / 2} byte melebihi batas simulator ${SCRIPT_LIMITS.maxScriptSize} byte.`,
    };
  }

  let stack: StackEntry[] = [];
  let altStack: StackEntry[] = [];
  const vfExec: boolean[] = [];

  const steps: ScriptExecutionStep[] = [
    {
      stepIndex: 0,
      tokenIndex: null,
      token: null,
      actionTitle: 'Kondisi Awal (Stack Kosong)',
      actionDetail:
        'Mesin EvalScript menyiapkan stack kosong. Token unlocking (scriptSig) dieksekusi lebih dulu, lalu dilanjutkan ke locking (scriptPubKey).',
      stackBefore: [],
      stackAfter: [],
      altStackAfter: [],
      status: 'init',
    },
  ];

  let haltedError: { code: string; msg: string } | null = null;

  const isExecuting = () => vfExec.every(Boolean);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const stackBefore = [...stack];
    let actionTitle = tok.kind === 'data' ? tok.dataLabel ?? 'Push Data' : tok.opcode ?? tok.rawText;
    let actionDetail = tok.description;

    const failStep = (code: string, msg: string) => {
      haltedError = { code, msg };
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle: `${actionTitle} -> GAGAL`,
        actionDetail: msg,
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'error',
        errorCode: code,
        errorMessage: msg,
      });
    };

    const executing = isExecuting();
    const op = tok.opcode;

    // Handle conditional branches even when currently in false branch
    if (op === 'OP_IF' || op === 'OP_NOTIF') {
      let branchVal = false;
      if (executing) {
        if (stack.length < 1) {
          failStep('SCRIPT_ERR_UNBALANCED_CONDITIONAL', `${op} butuh 1 elemen di stack.`);
          break;
        }
        const top = stack.pop()!;
        branchVal = top.isTruthy;
        if (op === 'OP_NOTIF') branchVal = !branchVal;
        actionDetail = `${op}: kondisi dievaluasi bernilai ${branchVal ? 'TRUE (masuk cabang)' : 'FALSE (lewati cabang)'}.`;
      } else {
        actionDetail = `${op}: berada di cabang tidak aktif (dilewati).`;
      }
      vfExec.push(branchVal);
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle,
        actionDetail,
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'ok',
      });
      continue;
    }

    if (op === 'OP_ELSE') {
      if (vfExec.length === 0) {
        failStep('SCRIPT_ERR_UNBALANCED_CONDITIONAL', 'OP_ELSE ditemukan tanpa OP_IF.');
        break;
      }
      vfExec[vfExec.length - 1] = !vfExec[vfExec.length - 1];
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle,
        actionDetail: `OP_ELSE membalik cabang aktif menjadi ${vfExec[vfExec.length - 1] ? 'TRUE' : 'FALSE'}.`,
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'ok',
      });
      continue;
    }

    if (op === 'OP_ENDIF') {
      if (vfExec.length === 0) {
        failStep('SCRIPT_ERR_UNBALANCED_CONDITIONAL', 'OP_ENDIF ditemukan tanpa OP_IF.');
        break;
      }
      vfExec.pop();
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle,
        actionDetail: 'OP_ENDIF menutup blok kondisional.',
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'ok',
      });
      continue;
    }

    if (!executing) {
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle: `${actionTitle} (dilewati)`,
        actionDetail: 'Dilewati karena berada di cabang OP_IF yang bernilai FALSE.',
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'ok',
      });
      continue;
    }

    // Push data token
    if (tok.kind === 'data' && tok.dataBytes) {
      const entry = makeStackEntry(tok.dataBytes);
      if (entry.byteLength > SCRIPT_LIMITS.maxElementSize) {
        failStep(
          'SCRIPT_ERR_PUSH_SIZE',
          `Elemen data berukuran ${entry.byteLength} byte melebihi batas push ${SCRIPT_LIMITS.maxElementSize} byte.`
        );
        break;
      }
      if (stack.length + altStack.length + 1 > SCRIPT_LIMITS.maxStackElements) {
        failStep(
          'SCRIPT_ERR_STACK_SIZE',
          `Stack melebihi batas ${SCRIPT_LIMITS.maxStackElements} elemen.`
        );
        break;
      }
      stack.push(entry);
      actionTitle = `Push ${entry.label}`;
      actionDetail = `Menaruh ${entry.byteLength} byte (${entry.hex ? '0x' + entry.hex.slice(0, 16) + (entry.hex.length > 16 ? '…' : '') : 'kosong'}) ke puncak stack.`;
      steps.push({
        stepIndex: i + 1,
        tokenIndex: i,
        token: tok,
        actionTitle,
        actionDetail,
        stackBefore,
        stackAfter: [...stack],
        altStackAfter: [...altStack],
        status: 'ok',
      });
      continue;
    }

    // Opcode execution
    if (op === 'OP_0' || op === 'OP_FALSE') {
      stack.push(makeStackEntry(new Uint8Array(0), 'OP_0 (kosong / 0)'));
      actionDetail = 'Menaruh byte kosong (nilai 0 / False) ke puncak stack.';
    } else if (op === 'OP_1NEGATE') {
      stack.push(makeStackEntry(encodeScriptNum(-1), 'Angka -1'));
      actionDetail = 'Menaruh byte 0x81 (nilai -1) ke puncak stack.';
    } else if (op && /^OP_([1-9]|1[0-6]|TRUE)$/.test(op)) {
      const num = op === 'OP_TRUE' ? 1 : parseInt(op.slice(3), 10);
      stack.push(makeStackEntry(encodeScriptNum(num), num === 1 ? '1 (TRUE)' : `Angka ${num}`));
      actionDetail = `Menaruh nilai numerik ${num} ke puncak stack.`;
    } else if (op === 'OP_NOP') {
      actionDetail = 'OP_NOP: tidak mengubah isi stack.';
    } else if (op === 'OP_VERIFY') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_VERIFY butuh 1 elemen di stack.');
        break;
      }
      const top = stack[stack.length - 1];
      if (!top.isTruthy) {
        failStep(
          'SCRIPT_ERR_VERIFY',
          'OP_VERIFY gagal: elemen teratas stack bernilai FALSE (0), eksekusi langsung dihentikan.'
        );
        break;
      }
      stack.pop();
      actionDetail = 'OP_VERIFY lolos (elemen teratas TRUE), lalu elemen teratas dibuang.';
    } else if (op === 'OP_RETURN') {
      failStep(
        'SCRIPT_ERR_OP_RETURN',
        'OP_RETURN dieksekusi: output ini secara permanen provably unspendable (hanya menyimpan data di blockchain, tidak bisa dibelanjakan).'
      );
      break;
    } else if (op === 'OP_TOALTSTACK') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_TOALTSTACK butuh 1 elemen.');
        break;
      }
      altStack.push(stack.pop()!);
      actionDetail = 'Memindahkan elemen teratas dari stack utama ke altstack.';
    } else if (op === 'OP_FROMALTSTACK') {
      if (altStack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_ALTSTACK_OPERATION', 'Altstack kosong.');
        break;
      }
      stack.push(altStack.pop()!);
      actionDetail = 'Mengembalikan elemen teratas dari altstack ke stack utama.';
    } else if (op === 'OP_DEPTH') {
      const n = stack.length;
      stack.push(makeStackEntry(encodeScriptNum(n)));
      actionDetail = `OP_DEPTH menghitung ${n} elemen di stack dan menaruh angka ${n} ke puncak.`;
    } else if (op === 'OP_DROP') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_DROP butuh 1 elemen di stack.');
        break;
      }
      const dropped = stack.pop()!;
      actionDetail = `OP_DROP membuang elemen teratas (${dropped.label}).`;
    } else if (op === 'OP_2DROP') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_2DROP butuh 2 elemen.');
        break;
      }
      stack.pop();
      stack.pop();
      actionDetail = 'OP_2DROP membuang 2 elemen teratas.';
    } else if (op === 'OP_DUP') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_DUP butuh minimal 1 elemen.');
        break;
      }
      const top = stack[stack.length - 1];
      stack.push(makeStackEntry(new Uint8Array(top.bytes), `${top.label} (salinan)`));
      actionDetail = `OP_DUP menyalin elemen teratas (${top.label}) ke puncak stack tanpa menghapus aslinya.`;
    } else if (op === 'OP_2DUP') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_2DUP butuh minimal 2 elemen.');
        break;
      }
      const a = stack[stack.length - 2];
      const b = stack[stack.length - 1];
      stack.push(makeStackEntry(new Uint8Array(a.bytes)));
      stack.push(makeStackEntry(new Uint8Array(b.bytes)));
      actionDetail = 'OP_2DUP menggandakan 2 elemen teratas.';
    } else if (op === 'OP_NIP') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_NIP butuh minimal 2 elemen.');
        break;
      }
      const removed = stack.splice(stack.length - 2, 1)[0];
      actionDetail = `OP_NIP menghapus elemen kedua dari atas (${removed.label}).`;
    } else if (op === 'OP_OVER') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_OVER butuh minimal 2 elemen.');
        break;
      }
      const second = stack[stack.length - 2];
      stack.push(makeStackEntry(new Uint8Array(second.bytes)));
      actionDetail = `OP_OVER menyalin elemen kedua dari atas (${second.label}) ke puncak.`;
    } else if (op === 'OP_SWAP') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_SWAP butuh minimal 2 elemen.');
        break;
      }
      const a = stack[stack.length - 2];
      const b = stack[stack.length - 1];
      stack[stack.length - 2] = b;
      stack[stack.length - 1] = a;
      actionDetail = `OP_SWAP menukar posisi ${a.label} dan ${b.label}.`;
    } else if (op === 'OP_ROT') {
      if (stack.length < 3) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_ROT butuh minimal 3 elemen.');
        break;
      }
      const x1 = stack[stack.length - 3];
      const x2 = stack[stack.length - 2];
      const x3 = stack[stack.length - 1];
      stack[stack.length - 3] = x2;
      stack[stack.length - 2] = x3;
      stack[stack.length - 1] = x1;
      actionDetail = 'OP_ROT memutar 3 elemen teratas: elemen ke-3 naik ke puncak.';
    } else if (op === 'OP_SIZE') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_SIZE butuh 1 elemen.');
        break;
      }
      const top = stack[stack.length - 1];
      stack.push(makeStackEntry(encodeScriptNum(top.byteLength)));
      actionDetail = `OP_SIZE menaruh panjang byte (${top.byteLength}) ke atas stack tanpa menghapus item aslinya.`;
    } else if (op === 'OP_EQUAL' || op === 'OP_EQUALVERIFY') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh 2 elemen di stack.`);
        break;
      }
      const b = stack.pop()!;
      const a = stack.pop()!;
      const eq = bytesEqual(a.bytes, b.bytes);
      if (op === 'OP_EQUAL') {
        stack.push(makeStackEntry(encodeScriptNum(eq ? 1 : 0), eq ? '1 (SAMA)' : '0 (BEDA)'));
        actionDetail = eq
          ? 'OP_EQUAL: Kedua data byte-per-byte identik! Menaruh 1 (TRUE) ke stack.'
          : 'OP_EQUAL: Kedua data berbeda! Menaruh 0 (FALSE) ke stack.';
      } else {
        if (!eq) {
          failStep(
            'SCRIPT_ERR_EQUALVERIFY',
            `OP_EQUALVERIFY gagal: "${a.hex.slice(0, 14)}…" tidak sama dengan "${b.hex.slice(0, 14)}…". Eksekusi langsung ditolak.`
          );
          break;
        }
        actionDetail =
          'OP_EQUALVERIFY lolos: Kedua hash/data 100% identik, keduanya dibuang dari stack.';
      }
    } else if (op === 'OP_RIPEMD160' || op === 'OP_SHA256' || op === 'OP_HASH160' || op === 'OP_HASH256') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh 1 elemen di stack.`);
        break;
      }
      const top = stack.pop()!;
      let digest: Uint8Array;
      let label: string;
      if (op === 'OP_RIPEMD160') {
        digest = ripemd160(top.bytes);
        label = 'RIPEMD-160 (20 B)';
      } else if (op === 'OP_SHA256') {
        digest = sha256(top.bytes);
        label = 'SHA-256 (32 B)';
      } else if (op === 'OP_HASH160') {
        digest = hash160(top.bytes).ripemd160Bytes;
        label = 'HASH160 (20 B)';
      } else {
        digest = sha256dFast(top.bytes).digestBytes;
        label = 'HASH256 / SHA-256d (32 B)';
      }
      const outEntry = makeStackEntry(digest, label);
      stack.push(outEntry);
      actionDetail = `${op} menghitung hash asli ${top.byteLength} byte -> 0x${outEntry.hex.slice(0, 16)}… (${outEntry.byteLength} byte).`;
    } else if (op === 'OP_1ADD' || op === 'OP_1SUB' || op === 'OP_NOT' || op === 'OP_0NOTEQUAL') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh 1 angka.`);
        break;
      }
      const top = stack.pop()!;
      const num = decodeScriptNum(top.bytes);
      if (!num.ok) {
        failStep('SCRIPT_ERR_UNKNOWN_ERROR', num.error);
        break;
      }
      const res =
        op === 'OP_1ADD'
          ? num.value + 1
          : op === 'OP_1SUB'
          ? num.value - 1
          : op === 'OP_NOT'
          ? num.value === 0
            ? 1
            : 0
          : num.value !== 0
          ? 1
          : 0;
      stack.push(makeStackEntry(encodeScriptNum(res)));
      actionDetail = `${op}(${num.value}) = ${res}.`;
    } else if (
      op === 'OP_ADD' ||
      op === 'OP_SUB' ||
      op === 'OP_NUMEQUAL' ||
      op === 'OP_NUMEQUALVERIFY' ||
      op === 'OP_LESSTHAN' ||
      op === 'OP_GREATERTHAN' ||
      op === 'OP_MIN' ||
      op === 'OP_MAX'
    ) {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh 2 angka di stack.`);
        break;
      }
      const bEntry = stack.pop()!;
      const aEntry = stack.pop()!;
      const bNum = decodeScriptNum(bEntry.bytes);
      const aNum = decodeScriptNum(aEntry.bytes);
      if (!aNum.ok) {
        failStep('SCRIPT_ERR_UNKNOWN_ERROR', aNum.error);
        break;
      }
      if (!bNum.ok) {
        failStep('SCRIPT_ERR_UNKNOWN_ERROR', bNum.error);
        break;
      }
      const a = aNum.value;
      const b = bNum.value;

      if (op === 'OP_NUMEQUALVERIFY') {
        if (a !== b) {
          failStep('SCRIPT_ERR_NUMEQUALVERIFY', `OP_NUMEQUALVERIFY gagal: ${a} != ${b}.`);
          break;
        }
        actionDetail = `OP_NUMEQUALVERIFY lolos: ${a} == ${b}.`;
      } else {
        let out = 0;
        if (op === 'OP_ADD') out = a + b;
        else if (op === 'OP_SUB') out = a - b;
        else if (op === 'OP_NUMEQUAL') out = a === b ? 1 : 0;
        else if (op === 'OP_LESSTHAN') out = a < b ? 1 : 0;
        else if (op === 'OP_GREATERTHAN') out = a > b ? 1 : 0;
        else if (op === 'OP_MIN') out = Math.min(a, b);
        else if (op === 'OP_MAX') out = Math.max(a, b);
        stack.push(makeStackEntry(encodeScriptNum(out)));
        actionDetail = `${op}: ${a} dan ${b} menghasilkan ${out}.`;
      }
    } else if (op === 'OP_CHECKLOCKTIMEVERIFY') {
      // BIP 65: peek top item (do NOT pop!)
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_CHECKLOCKTIMEVERIFY butuh 1 angka di stack.');
        break;
      }
      const top = stack[stack.length - 1];
      const lockRes = decodeScriptNum(top.bytes, 5);
      if (!lockRes.ok) {
        failStep('SCRIPT_ERR_NEGATIVE_LOCKTIME', lockRes.error);
        break;
      }
      const nLockTimeRequired = lockRes.value;
      if (nLockTimeRequired < 0) {
        failStep('SCRIPT_ERR_NEGATIVE_LOCKTIME', 'CLTV gagal: nilai locktime tidak boleh negatif.');
        break;
      }
      const LOCKTIME_THRESHOLD = 500_000_000;
      const sameType =
        (context.locktime < LOCKTIME_THRESHOLD && nLockTimeRequired < LOCKTIME_THRESHOLD) ||
        (context.locktime >= LOCKTIME_THRESHOLD && nLockTimeRequired >= LOCKTIME_THRESHOLD);
      if (!sameType) {
        failStep(
          'SCRIPT_ERR_UNSATISFIED_LOCKTIME',
          `CLTV gagal: tipe locktime berbeda (${nLockTimeRequired} vs nLockTime=${context.locktime}; batas 500.000.000 membedakan blok vs timestamp Unix).`
        );
        break;
      }
      if (nLockTimeRequired > context.locktime) {
        failStep(
          'SCRIPT_ERR_UNSATISFIED_LOCKTIME',
          `CLTV gagal: transaksi belum matang! Syarat skrip >= ${nLockTimeRequired}, tetapi nLockTime transaksi baru ${context.locktime}.`
        );
        break;
      }
      if (context.sequence === 0xffffffff) {
        failStep(
          'SCRIPT_ERR_UNSATISFIED_LOCKTIME',
          'CLTV gagal: input nSequence bernilai 0xffffffff sehingga menonaktifkan pemeriksaan nLockTime.'
        );
        break;
      }
      actionDetail = `OP_CLTV lolos (${context.locktime} >= ${nLockTimeRequired}). Ingat: nilai ${nLockTimeRequired} TETAP di stack sehingga butuh OP_DROP setelah ini.`;
    } else if (op === 'OP_CHECKSEQUENCEVERIFY') {
      // BIP 112: peek top item (do NOT pop!). nSequence relatif interpretasi:
      // bit 0x80000000 = disable flag, 0x00400000 = tipe waktu, 0x0000ffff = nilai.
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', 'OP_CHECKSEQUENCEVERIFY butuh 1 angka di stack.');
        break;
      }
      const top = stack[stack.length - 1];
      const seqRes = decodeScriptNum(top.bytes, 5);
      if (!seqRes.ok) {
        failStep('SCRIPT_ERR_NEGATIVE_LOCKTIME', seqRes.error);
        break;
      }
      const nSequenceRequired = seqRes.value;
      if (nSequenceRequired < 0) {
        failStep('SCRIPT_ERR_NEGATIVE_LOCKTIME', 'CSV gagal: nilai sequence relatif tidak boleh negatif.');
        break;
      }
      const SEQUENCE_DISABLE_FLAG = 0x80000000;
      const SEQUENCE_TYPE_FLAG = 0x00400000;
      const SEQUENCE_MASK = 0x0000ffff;
      if (context.sequence & SEQUENCE_DISABLE_FLAG) {
        actionDetail =
          'OP_CSV dilewati (no-op): bit disable flag pada nSequence aktif (0x80000000), sehingga syarat relative timelock tidak diterapkan. Nilai TETAP di stack.';
      } else {
        const requiredType = nSequenceRequired & SEQUENCE_TYPE_FLAG;
        const sequenceType = context.sequence & SEQUENCE_TYPE_FLAG;
        if (requiredType !== sequenceType) {
          failStep(
            'SCRIPT_ERR_UNSATISFIED_LOCKTIME',
            `CSV gagal: tipe sequence berbeda (skrip meminta ${requiredType ? 'waktu (512 detik)' : 'blok'} vs nSequence transaksi bertipe ${sequenceType ? 'waktu (512 detik)' : 'blok'}).`
          );
          break;
        }
        if ((nSequenceRequired & SEQUENCE_MASK) > (context.sequence & SEQUENCE_MASK)) {
          failStep(
            'SCRIPT_ERR_UNSATISFIED_LOCKTIME',
            `CSV gagal: relative timelock belum matang! Skrip meminta ${requiredType ? `${nSequenceRequired & SEQUENCE_MASK} satuan 512 detik` : `${nSequenceRequired & SEQUENCE_MASK} blok`}, tetapi nSequence transaksi baru ${context.sequence & SEQUENCE_MASK}.`
          );
          break;
        }
        actionDetail = `OP_CSV lolos: relative timelock terpenuhi (${context.sequence & SEQUENCE_MASK} >= ${nSequenceRequired & SEQUENCE_MASK}). Nilai ${nSequenceRequired} TETAP di stack sehingga butuh OP_DROP setelah ini.`;
      }
    } else if (op === 'OP_CHECKSIG' || op === 'OP_CHECKSIGVERIFY') {
      if (stack.length < 2) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh pubkey + signature di stack.`);
        break;
      }
      const pubkey = stack.pop()!;
      const sig = stack.pop()!;
      const pkCheck = validatePubkeyFormat(pubkey.bytes);
      const sigCheck = validatePracticeSignature(sig.bytes);

      let sigValid = false;
      let verifiedUnavailable = false;
      if (signatureMode === 'verified') {
        if (!context.verifySignature) {
          verifiedUnavailable = true;
        } else if (pkCheck.ok && sigCheck.ok) {
          sigValid = context.verifySignature(sig.bytes, pubkey.bytes);
        }
      } else {
        sigValid = pkCheck.ok && sigCheck.ok && context.simulateValidSig;
      }
      if (!pkCheck.ok) {
        if (op === 'OP_CHECKSIGVERIFY') {
          failStep('SCRIPT_ERR_CHECKSIGVERIFY', pkCheck.reason ?? 'Pubkey tidak valid.');
          break;
        }
        stack.push(makeStackEntry(new Uint8Array(0), '0 (GAGAL)'));
        actionDetail = `${op}: ${pkCheck.reason} Menaruh 0 (FALSE).`;
      } else if (!sigCheck.ok) {
        if (op === 'OP_CHECKSIGVERIFY') {
          failStep('SCRIPT_ERR_CHECKSIGVERIFY', sigCheck.reason ?? 'Format signature tidak valid.');
          break;
        }
        stack.push(makeStackEntry(new Uint8Array(0), '0 (GAGAL)'));
        actionDetail = `${op}: ${sigCheck.reason} Menaruh 0 (FALSE).`;
      } else if (verifiedUnavailable) {
        if (op === 'OP_CHECKSIGVERIFY') {
          failStep(
            'SCRIPT_ERR_CHECKSIGVERIFY',
            'Mode verified aktif tetapi tidak ada verifier kriptografi yang terhubung (verifySignature belum disediakan), sehingga tanda tangan TIDAK dapat dinyatakan sah.'
          );
          break;
        }
        stack.push(makeStackEntry(new Uint8Array(0), '0 (TANPA VERIFIER)'));
        actionDetail =
          'Mode verified tanpa verifier terhubung: tanda tangan tidak diverifikasi dan tidak dianggap sah. Menaruh 0 (FALSE).';
      } else if (op === 'OP_CHECKSIGVERIFY') {
        if (!sigValid) {
          failStep(
            'SCRIPT_ERR_CHECKSIGVERIFY',
            'OP_CHECKSIGVERIFY gagal: tanda tangan ditolak oleh verifier.'
          );
          break;
        }
        actionDetail =
          signatureMode === 'verified'
            ? 'OP_CHECKSIGVERIFY lolos (MODE VERIFIED): verifier kriptografi eksternal menyatakan tanda tangan sah terhadap sighash.'
            : 'OP_CHECKSIGVERIFY lolos (MODE EDUKASI/SIMULASI): format pubkey secp256k1 & DER sah dan saklar simulasi menganggapnya sah — BUKAN verifikasi ECDSA terhadap sighash.';
      } else {
        stack.push(
          makeStackEntry(
            encodeScriptNum(sigValid ? 1 : 0),
            sigValid ? '1 (SIG SAH)' : '0 (SIG DITOLAK)'
          )
        );
        actionDetail = sigValid
          ? signatureMode === 'verified'
            ? 'OP_CHECKSIG (MODE VERIFIED): verifier kriptografi eksternal menyatakan tanda tangan sah terhadap sighash. Menaruh 1 (TRUE).'
            : 'OP_CHECKSIG (MODE EDUKASI/SIMULASI): hanya format titik pubkey secp256k1 & DER yang diperiksa, lalu saklar simulasi menentukan hasil — BUKAN verifikasi ECDSA terhadap sighash. Menaruh 1 (TRUE).'
          : signatureMode === 'verified'
            ? 'OP_CHECKSIG (MODE VERIFIED): verifier kriptografi eksternal menolak tanda tangan. Menaruh 0 (FALSE).'
            : 'OP_CHECKSIG (MODE EDUKASI/SIMULASI): tanda tangan ditolak oleh saklar simulasi. Menaruh 0 (FALSE).';
      }
    } else if (op === 'OP_CHECKMULTISIG' || op === 'OP_CHECKMULTISIGVERIFY') {
      if (stack.length < 1) {
        failStep('SCRIPT_ERR_INVALID_STACK_OPERATION', `${op} butuh nilai n (jumlah pubkey).`);
        break;
      }
      const nEntry = stack.pop()!;
      const nRes = decodeScriptNum(nEntry.bytes);
      if (!nRes.ok || nRes.value < 0 || nRes.value > 20) {
        failStep('SCRIPT_ERR_PUBKEY_COUNT', 'Jumlah kunci publik (n) harus antara 0 dan 20.');
        break;
      }
      const nKeys = nRes.value;
      if (stack.length < nKeys + 1) {
        failStep(
          'SCRIPT_ERR_INVALID_STACK_OPERATION',
          `OP_CHECKMULTISIG butuh ${nKeys} pubkey + nilai m di stack.`
        );
        break;
      }
      const pubkeys: StackEntry[] = [];
      for (let k = 0; k < nKeys; k++) {
        pubkeys.push(stack.pop()!);
      }

      const mEntry = stack.pop()!;
      const mRes = decodeScriptNum(mEntry.bytes);
      if (!mRes.ok || mRes.value < 0 || mRes.value > nKeys) {
        failStep(
          'SCRIPT_ERR_SIG_COUNT',
          `Jumlah tanda tangan wajib (m) tidak valid terhadap n=${nKeys}.`
        );
        break;
      }
      const mSigs = mRes.value;
      if (stack.length < mSigs + 1) {
        failStep(
          'SCRIPT_ERR_INVALID_STACK_OPERATION',
          `OP_CHECKMULTISIG butuh ${mSigs} tanda tangan + 1 dummy OP_0 (total ${mSigs + 1} item lagi) karena bug historis off-by-one.`
        );
        break;
      }
      const sigs: StackEntry[] = [];
      for (let s = 0; s < mSigs; s++) {
        sigs.push(stack.pop()!);
      }

      // Pop the extra historical dummy element and enforce BIP 147 NULLDUMMY
      const dummy = stack.pop()!;
      if (dummy.bytes.length !== 0) {
        failStep(
          'SCRIPT_ERR_SIG_NULLDUMMY',
          `BIP 147 NULLDUMMY ditolak: elemen dummy di dasar OP_CHECKMULTISIG harus OP_0 (byte kosong), bukan "${dummy.label}".`
        );
        break;
      }

      const allPubkeysValid = pubkeys.every((pk) => validatePubkeyFormat(pk.bytes).ok);
      const allSigsValid = sigs.every((sg) => validatePracticeSignature(sg.bytes).ok);
      const multiOk =
        signatureMode === 'verified'
          ? allPubkeysValid &&
            allSigsValid &&
            !!context.verifySignature &&
            sigs.every((sg, idx) =>
              context.verifySignature!(sg.bytes, pubkeys[idx]?.bytes ?? new Uint8Array(0))
            )
          : allPubkeysValid && allSigsValid && context.simulateValidSig;

      if (op === 'OP_CHECKMULTISIGVERIFY') {
        if (!multiOk) {
          failStep(
            'SCRIPT_ERR_CHECKMULTISIGVERIFY',
            `OP_CHECKMULTISIGVERIFY (${mSigs}-of-${nKeys}) gagal.`
          );
          break;
        }
        actionDetail = `OP_CHECKMULTISIGVERIFY (${mSigs}-dari-${nKeys}) lolos termasuk pemeriksaan dummy OP_0 (BIP 147).`;
      } else {
        stack.push(
          makeStackEntry(
            encodeScriptNum(multiOk ? 1 : 0),
            multiOk ? `1 (${mSigs}-of-${nKeys} SAH)` : '0 (MULTISIG GAGAL)'
          )
        );
        actionDetail = multiOk
          ? `OP_CHECKMULTISIG memverifikasi ${mSigs} tanda tangan terhadap ${nKeys} pubkey secp256k1, mengonsumsi 1 dummy OP_0 (BIP 147), dan menaruh 1 (TRUE).`
          : `OP_CHECKMULTISIG (${mSigs}-of-${nKeys}) gagal memvalidasi format kunci/tanda tangan atau ditolak verifier.`;
      }
    } else {
      failStep('SCRIPT_ERR_BAD_OPCODE', `Opcode ${op} belum didukung di simulator ini.`);
      break;
    }

    if (stack.length + altStack.length > SCRIPT_LIMITS.maxStackElements) {
      failStep(
        'SCRIPT_ERR_STACK_SIZE',
        `Stack melebihi batas ${SCRIPT_LIMITS.maxStackElements} elemen setelah ${actionTitle}.`
      );
      break;
    }
    const topElement = stack[stack.length - 1];
    if (topElement && topElement.byteLength > SCRIPT_LIMITS.maxElementSize) {
      failStep(
        'SCRIPT_ERR_PUSH_SIZE',
        `Elemen teratas berukuran ${topElement.byteLength} byte melebihi batas push ${SCRIPT_LIMITS.maxElementSize} byte.`
      );
      break;
    }

    steps.push({
      stepIndex: i + 1,
      tokenIndex: i,
      token: tok,
      actionTitle,
      actionDetail,
      stackBefore,
      stackAfter: [...stack],
      altStackAfter: [...altStack],
      status: 'ok',
    });
  }

  if (haltedError) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps,
      finalStack: stack,
      success: false,
      signatureMode,
      finalErrorCode: haltedError.code,
      finalErrorMessage: haltedError.msg,
    };
  }

  if (vfExec.length > 0) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps,
      finalStack: stack,
      success: false,
      signatureMode,
      finalErrorCode: 'SCRIPT_ERR_UNBALANCED_CONDITIONAL',
      finalErrorMessage: 'Blok OP_IF tidak ditutup dengan OP_ENDIF.',
    };
  }

  // Final Bitcoin Core consensus check:
  // 1) Stack must not be empty, and top element must be truthy.
  // 2) CLEANSTACK (BIP 62 / SegWit): exactly 1 element on stack after completion.
  if (stack.length === 0) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps,
      finalStack: stack,
      success: false,
      signatureMode,
      finalErrorCode: 'SCRIPT_ERR_EVAL_FALSE',
      finalErrorMessage: 'Skrip selesai tetapi stack kosong (tidak ada nilai TRUE di puncak).',
    };
  }

  const top = stack[stack.length - 1];
  if (!top.isTruthy) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps,
      finalStack: stack,
      success: false,
      signatureMode,
      finalErrorCode: 'SCRIPT_ERR_EVAL_FALSE',
      finalErrorMessage: `Skrip selesai tetapi elemen puncak stack (${top.label}) bernilai FALSE (0).`,
    };
  }

  if (stack.length !== 1) {
    return {
      validParse: true,
      tokens,
      unlockingHex,
      unlockingByteLength: unlockingHex.length / 2,
      lockingHex,
      lockingByteLength: lockingHex.length / 2,
      combinedHex,
      steps,
      finalStack: stack,
      success: false,
      signatureMode,
      finalErrorCode: 'SCRIPT_ERR_CLEANSTACK',
      finalErrorMessage: `Aturan CLEANSTACK gagal: tersisa ${stack.length} elemen di stack (harus tepat 1 elemen TRUE saja, misalnya lupa OP_DROP setelah OP_CLTV).`,
    };
  }

  return {
    validParse: true,
    tokens,
    unlockingHex,
    unlockingByteLength: unlockingHex.length / 2,
    lockingHex,
    lockingByteLength: lockingHex.length / 2,
    combinedHex,
    steps,
    finalStack: stack,
    success: true,
    signatureMode,
  };
}
