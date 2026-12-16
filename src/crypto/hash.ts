// Pure TypeScript cryptographic implementations for Bitcoin Module 1:
// SHA-256 (FIPS 180-4), SHA-256d (CHash256), and HASH160 = RIPEMD160(SHA256(x)) (CHash160)

export const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export const SHA256_IV = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

export type PaddingByteRole = 'data' | 'delimiter' | 'zero' | 'length';

export interface PaddedByteInfo {
  value: number;
  role: PaddingByteRole;
  index: number;
}

export interface Sha256RoundTrace {
  round: number; // 0..63
  w: number;
  k: number;
  t1: number;
  t2: number;
  registers: [number, number, number, number, number, number, number, number]; // a,b,c,d,e,f,g,h after round
}

export interface Sha256BlockTrace {
  blockIndex: number;
  bytes: Uint8Array;
  initialState: [number, number, number, number, number, number, number, number];
  rounds: Sha256RoundTrace[];
  finalState: [number, number, number, number, number, number, number, number];
}

export interface Sha256TraceResult {
  inputBytes: Uint8Array;
  paddedBytes: PaddedByteInfo[];
  blocks: Sha256BlockTrace[];
  digestBytes: Uint8Array;
  digestHex: string;
}

function rotr32(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

function rotl32(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

export function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function hexToBytes(hex: string): { bytes: Uint8Array | null; error?: string } {
  const cleaned = hex.replace(/\s+/g, '').toLowerCase();
  if (cleaned.length === 0) {
    return { bytes: new Uint8Array(0) };
  }
  if (!/^[0-9a-f]+$/.test(cleaned)) {
    return { bytes: null, error: 'Input hex hanya boleh berisi karakter 0–9 dan a–f.' };
  }
  if (cleaned.length % 2 !== 0) {
    return { bytes: null, error: 'Panjang hex harus genap (2 karakter per byte).' };
  }
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return { bytes };
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function reverseHexBytes(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  const pairs: string[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    pairs.push(clean.slice(i, i + 2));
  }
  return pairs.reverse().join('');
}

export function formatWordHex(word: number): string {
  return (word >>> 0).toString(16).padStart(8, '0');
}

interface Sha256CoreResult {
  digestBytes: Uint8Array;
  paddedBytes?: PaddedByteInfo[];
  blocks?: Sha256BlockTrace[];
}

// Satu implementasi kompresi inti yang dipakai dua jalur:
// - jalur cepat: tidak membangun array trace sama sekali
// - jalur trace: membangun paddedBytes, blok, dan detail 64 putaran untuk visualisasi
function padSha256Message(
  inputBytes: Uint8Array,
  withTrace: boolean,
): { paddedRaw: Uint8Array; paddedBytes?: PaddedByteInfo[] } {
  const msgLen = inputBytes.length;
  const bitLen = BigInt(msgLen) * 8n;
  const rem = (msgLen + 9) % 64;
  const zeroCount = rem === 0 ? 0 : 64 - rem;
  const totalLen = msgLen + 1 + zeroCount + 8;

  const paddedRaw = new Uint8Array(totalLen);
  paddedRaw.set(inputBytes, 0);
  paddedRaw[msgLen] = 0x80;

  const lenView = new DataView(paddedRaw.buffer, paddedRaw.byteOffset + totalLen - 8, 8);
  lenView.setBigUint64(0, bitLen, false);

  if (!withTrace) return { paddedRaw };

  const paddedBytes: PaddedByteInfo[] = [];
  for (let i = 0; i < msgLen; i++) {
    paddedBytes.push({ value: paddedRaw[i], role: 'data', index: i });
  }
  paddedBytes.push({ value: 0x80, role: 'delimiter', index: msgLen });
  for (let i = 0; i < zeroCount; i++) {
    const idx = msgLen + 1 + i;
    paddedBytes.push({ value: 0, role: 'zero', index: idx });
  }
  for (let i = totalLen - 8; i < totalLen; i++) {
    paddedBytes.push({ value: paddedRaw[i], role: 'length', index: i });
  }
  return { paddedRaw, paddedBytes };
}

function compressSha256Blocks(
  paddedRaw: Uint8Array,
  withTrace: boolean,
): { state: Uint32Array; blocks?: Sha256BlockTrace[] } {
  const state = new Uint32Array(SHA256_IV);
  const blockCount = paddedRaw.length / 64;
  const blocks = withTrace ? ([] as Sha256BlockTrace[]) : undefined;
  const paddedView = new DataView(paddedRaw.buffer, paddedRaw.byteOffset, paddedRaw.length);
  const w = new Uint32Array(64);

  for (let blockIdx = 0; blockIdx < blockCount; blockIdx++) {
    const offset = blockIdx * 64;
    for (let t = 0; t < 16; t++) {
      w[t] = paddedView.getUint32(offset + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = (rotr32(w[t - 15], 7) ^ rotr32(w[t - 15], 18) ^ (w[t - 15] >>> 3)) >>> 0;
      const s1 = (rotr32(w[t - 2], 17) ^ rotr32(w[t - 2], 19) ^ (w[t - 2] >>> 10)) >>> 0;
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    const initialState: [number, number, number, number, number, number, number, number] = [
      state[0], state[1], state[2], state[3], state[4], state[5], state[6], state[7],
    ];

    let [a, b, c, d, e, f, g, hh] = initialState;
    const rounds = withTrace ? ([] as Sha256RoundTrace[]) : undefined;

    for (let t = 0; t < 64; t++) {
      const S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (hh + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
      const S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;

      if (rounds) {
        rounds.push({
          round: t,
          w: w[t],
          k: SHA256_K[t],
          t1,
          t2,
          registers: [a, b, c, d, e, f, g, hh],
        });
      }
    }

    state[0] = (state[0] + a) >>> 0;
    state[1] = (state[1] + b) >>> 0;
    state[2] = (state[2] + c) >>> 0;
    state[3] = (state[3] + d) >>> 0;
    state[4] = (state[4] + e) >>> 0;
    state[5] = (state[5] + f) >>> 0;
    state[6] = (state[6] + g) >>> 0;
    state[7] = (state[7] + hh) >>> 0;

    if (blocks) {
      blocks.push({
        blockIndex: blockIdx,
        bytes: paddedRaw.slice(offset, offset + 64),
        initialState,
        rounds: rounds!,
        finalState: [
          state[0], state[1], state[2], state[3], state[4], state[5], state[6], state[7],
        ],
      });
    }
  }

  return { state, blocks };
}

function sha256Core(inputBytes: Uint8Array, withTrace: boolean): Sha256CoreResult {
  const { paddedRaw, paddedBytes } = padSha256Message(inputBytes, withTrace);
  const { state, blocks } = compressSha256Blocks(paddedRaw, withTrace);

  const digestBytes = new Uint8Array(32);
  const outView = new DataView(digestBytes.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, state[i], false);
  }

  return { digestBytes, paddedBytes, blocks };
}

export function sha256WithTrace(inputBytes: Uint8Array): Sha256TraceResult {
  const core = sha256Core(inputBytes, true);
  return {
    inputBytes,
    paddedBytes: core.paddedBytes!,
    blocks: core.blocks!,
    digestBytes: core.digestBytes,
    digestHex: bytesToHex(core.digestBytes),
  };
}

export function sha256(inputBytes: Uint8Array): Uint8Array {
  return sha256Core(inputBytes, false).digestBytes;
}

// Nama eksplisit untuk jalur tanpa trace; `sha256` tetap tersedia sebagai alias.
export const sha256Fast = sha256;

export interface Sha256dResult {
  firstPass: Sha256TraceResult;
  secondPass: Sha256TraceResult;
  rawHex: string;
  displayHexBigEndian: string;
}

export function sha256d(inputBytes: Uint8Array): Sha256dResult {
  const firstPass = sha256WithTrace(inputBytes);
  const secondPass = sha256WithTrace(firstPass.digestBytes);
  return {
    firstPass,
    secondPass,
    rawHex: secondPass.digestHex,
    displayHexBigEndian: reverseHexBytes(secondPass.digestHex),
  };
}

export interface Sha256dFastResult {
  digestBytes: Uint8Array;
  rawHex: string;
  displayHexBigEndian: string;
}

// Jalur SHA-256d tanpa trace untuk perhitungan internal (txid, checksum, Merkle, PoW).
export function sha256dFast(inputBytes: Uint8Array): Sha256dFastResult {
  const first = sha256Core(inputBytes, false).digestBytes;
  const digestBytes = sha256Core(first, false).digestBytes;
  const rawHex = bytesToHex(digestBytes);
  return {
    digestBytes,
    rawHex,
    displayHexBigEndian: reverseHexBytes(rawHex),
  };
}

// RIPEMD-160 Implementation (ISO/IEC 10118-3)
const RMD_ZL = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8,
  3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12,
  1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2,
  4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13,
];

const RMD_ZR = [
  5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12,
  6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2,
  15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13,
  8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14,
  12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11,
];

const RMD_SL = [
  11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8,
  7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12,
  11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5,
  11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12,
  9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6,
];

const RMD_SR = [
  8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6,
  9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11,
  9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5,
  15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8,
  8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11,
];

const RMD_KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const RMD_KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];

function rmdF(j: number, x: number, y: number, z: number): number {
  if (j < 16) return (x ^ y ^ z) >>> 0;
  if (j < 32) return ((x & y) | (~x & z)) >>> 0;
  if (j < 48) return ((x | ~y) ^ z) >>> 0;
  if (j < 64) return ((x & z) | (y & ~z)) >>> 0;
  return (x ^ (y | ~z)) >>> 0;
}

export function ripemd160(inputBytes: Uint8Array): Uint8Array {
  const msgLen = inputBytes.length;
  const bitLen = BigInt(msgLen) * 8n;

  const rem = (msgLen + 9) % 64;
  const zeroCount = rem === 0 ? 0 : 64 - rem;
  const totalLen = msgLen + 1 + zeroCount + 8;

  const padded = new Uint8Array(totalLen);
  padded.set(inputBytes, 0);
  padded[msgLen] = 0x80;

  // RIPEMD-160 uses 64-bit LITTLE-ENDIAN length
  const lenView = new DataView(padded.buffer, totalLen - 8, 8);
  lenView.setBigUint64(0, bitLen, true);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const x = new Uint32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    const view = new DataView(padded.buffer, offset, 64);
    for (let i = 0; i < 16; i++) {
      x[i] = view.getUint32(i * 4, true);
    }

    let al = h0, bl = h1, cl = h2, dl = h3, el = h4;
    let ar = h0, br = h1, cr = h2, dr = h3, er = h4;

    for (let j = 0; j < 80; j++) {
      const roundGroup = Math.floor(j / 16);

      const tl = (rotl32((al + rmdF(j, bl, cl, dl) + x[RMD_ZL[j]] + RMD_KL[roundGroup]) >>> 0, RMD_SL[j]) + el) >>> 0;
      al = el;
      el = dl;
      dl = rotl32(cl, 10);
      cl = bl;
      bl = tl;

      const tr = (rotl32((ar + rmdF(79 - j, br, cr, dr) + x[RMD_ZR[j]] + RMD_KR[roundGroup]) >>> 0, RMD_SR[j]) + er) >>> 0;
      ar = er;
      er = dr;
      dr = rotl32(cr, 10);
      cr = br;
      br = tr;
    }

    const t = (h1 + cl + dr) >>> 0;
    h1 = (h2 + dl + er) >>> 0;
    h2 = (h3 + el + ar) >>> 0;
    h3 = (h4 + al + br) >>> 0;
    h4 = (h0 + bl + cr) >>> 0;
    h0 = t;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, true);
  outView.setUint32(4, h1, true);
  outView.setUint32(8, h2, true);
  outView.setUint32(12, h3, true);
  outView.setUint32(16, h4, true);
  return out;
}

export interface Hash160Result {
  sha256Pass: Sha256TraceResult;
  ripemd160Bytes: Uint8Array;
  ripemd160Hex: string;
}

export function hash160(inputBytes: Uint8Array): Hash160Result {
  const sha256Pass = sha256WithTrace(inputBytes);
  const ripemd160Bytes = ripemd160(sha256Pass.digestBytes);
  return {
    sha256Pass,
    ripemd160Bytes,
    ripemd160Hex: bytesToHex(ripemd160Bytes),
  };
}

export interface AvalancheComparison {
  changedBits: number;
  totalBits: number;
  percentage: number;
  bitDiffs: boolean[]; // length 256
}

export function computeAvalancheDiff(bytesA: Uint8Array, bytesB: Uint8Array): AvalancheComparison {
  const len = Math.min(bytesA.length, bytesB.length);
  const bitDiffs: boolean[] = [];
  let changedBits = 0;

  for (let i = 0; i < len; i++) {
    const xor = bytesA[i] ^ bytesB[i];
    for (let bit = 7; bit >= 0; bit--) {
      const diff = ((xor >> bit) & 1) === 1;
      bitDiffs.push(diff);
      if (diff) changedBits++;
    }
  }

  const totalBits = len * 8;
  return {
    changedBits,
    totalBits,
    percentage: totalBits === 0 ? 0 : (changedBits / totalBits) * 100,
    bitDiffs,
  };
}
