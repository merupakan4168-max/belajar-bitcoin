import { hash160 } from './hash';

// CATATAN KEAMANAN (Modul 2 — edukasi, bukan wallet):
// Seluruh aritmetika modul ini memakai JavaScript BigInt yang TIDAK
// constant-time. Implementasi ini hanya untuk belajar matematika kurva
// dan tidak boleh dipakai menyimpan/menandatangani dana sungguhan.
// Jangan pernah memasukkan private key atau seed asli ke situs ini.

// Real secp256k1 parameters (Certicom SEC 2 / Bitcoin Core libsecp256k1)
export const SECP256K1_P =
  0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
export const SECP256K1_N =
  0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
export const SECP256K1_GX =
  0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
export const SECP256K1_GY =
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

export interface ECPoint {
  x: bigint;
  y: bigint;
}

export const SECP256K1_G: ECPoint = {
  x: SECP256K1_GX,
  y: SECP256K1_GY,
};

function mod(a: bigint, m: bigint): bigint {
  const res = a % m;
  return res >= 0n ? res : res + m;
}

function modPow(base: bigint, exp: bigint, m: bigint): bigint {
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = mod(result * b, m);
    b = mod(b * b, m);
    e >>= 1n;
  }
  return result;
}

function modInv(a: bigint, m: bigint): bigint {
  // Extended Euclidean algorithm
  let t = 0n;
  let newT = 1n;
  let r = m;
  let newR = mod(a, m);

  while (newR !== 0n) {
    const q = r / newR;
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1n) throw new Error('Tidak memiliki invers modular');
  return t < 0n ? t + m : t;
}

export function pointDouble(p: ECPoint | null, prime: bigint = SECP256K1_P): ECPoint | null {
  if (!p || p.y === 0n) return null;
  const slope = mod(3n * p.x * p.x * modInv(2n * p.y, prime), prime);
  const x3 = mod(slope * slope - 2n * p.x, prime);
  const y3 = mod(slope * (p.x - x3) - p.y, prime);
  return { x: x3, y: y3 };
}

export function pointAdd(
  p1: ECPoint | null,
  p2: ECPoint | null,
  prime: bigint = SECP256K1_P
): ECPoint | null {
  if (!p1) return p2;
  if (!p2) return p1;
  if (p1.x === p2.x) {
    if (p1.y === p2.y) return pointDouble(p1, prime);
    return null; // Point at infinity
  }
  const slope = mod((p2.y - p1.y) * modInv(p2.x - p1.x, prime), prime);
  const x3 = mod(slope * slope - p1.x - p2.x, prime);
  const y3 = mod(slope * (p1.x - x3) - p1.y, prime);
  return { x: x3, y: y3 };
}

export interface DoubleAndAddStep {
  bitIndexFromMsb: number;
  bitValue: 0 | 1;
  action: string;
  point: ECPoint;
}

export interface DerivedKeyResult {
  valid: boolean;
  error?: string;
  privateKeyHex: string;
  privateKeyDec: string;
  point: ECPoint;
  xHex: string;
  yHex: string;
  yIsEven: boolean;
  compressedHex: string;
  uncompressedHex: string;
  xOnlyHex: string;
  hash160CompressedHex: string;
  steps: DoubleAndAddStep[];
}

export function bigIntToHex32(n: bigint): string {
  return n.toString(16).padStart(64, '0');
}

function hexToUint8Array(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export interface Secp256k1PrivateKeyValidation {
  valid: boolean;
  error?: string;
}

/**
 * Validasi scalar kunci privat secp256k1: harus bilangan bulat (bigint)
 * dengan 1 <= k < n. Nilai 0, negatif, dan >= n ditolak dengan pesan
 * yang spesifik. Perhatian: validasi rentang ini TIDAK membuat BigInt
 * menjadi constant-time; ini hanya pemeriksaan format/rentang edukasi.
 */
export function validateSecp256k1PrivateKey(k: bigint): Secp256k1PrivateKeyValidation {
  if (typeof k !== 'bigint') {
    return { valid: false, error: 'Kunci privat harus berupa bilangan bulat (integer).' };
  }
  if (k === 0n) {
    return { valid: false, error: 'Kunci privat tidak boleh 0 — titik 0·G adalah titik tak hingga, bukan kunci publik.' };
  }
  if (k < 0n) {
    return { valid: false, error: 'Kunci privat tidak boleh negatif.' };
  }
  if (k >= SECP256K1_N) {
    return { valid: false, error: 'Kunci privat harus lebih kecil dari orde kurva n (k >= n ditolak).' };
  }
  return { valid: true };
}

export function isValidSecp256k1PrivateKey(k: bigint): boolean {
  return validateSecp256k1PrivateKey(k).valid;
}

export interface Secp256k1PrivateKeyHexValidation extends Secp256k1PrivateKeyValidation {
  value?: bigint;
}

export function validateSecp256k1PrivateKeyHex(
  hex: string
): Secp256k1PrivateKeyHexValidation {
  const clean = hex.trim().replace(/^0x/i, '').toLowerCase();
  if (clean === '') {
    return { valid: false, error: 'Kunci privat kosong.' };
  }
  if (!/^[0-9a-f]+$/.test(clean)) {
    return { valid: false, error: 'Kunci privat hanya boleh berisi karakter heksadesimal 0-9 dan a-f.' };
  }
  if (clean.length > 64) {
    return { valid: false, error: 'Kunci privat heksadesimal maksimal 64 karakter (32 byte).' };
  }
  const value = BigInt('0x' + clean.padStart(2, '0'));
  const check = validateSecp256k1PrivateKey(value);
  return check.valid ? { valid: true, value } : { valid: false, error: check.error };
}

/**
 * True bila titik (x, y) benar-benar berada pada kurva secp256k1:
 * 0 <= x, y < p dan y^2 ≡ x^3 + 7 (mod p).
 */
export function isOnSecp256k1Curve(point: ECPoint): boolean {
  if (point.x < 0n || point.x >= SECP256K1_P || point.y < 0n || point.y >= SECP256K1_P) {
    return false;
  }
  const lhs = mod(point.y * point.y, SECP256K1_P);
  const rhs = mod(point.x * point.x * point.x + 7n, SECP256K1_P);
  return lhs === rhs;
}

export function isValidSecp256k1PublicPoint(point: ECPoint | null): boolean {
  return point !== null && isOnSecp256k1Curve(point);
}

export interface Secp256k1PublicKeyParseResult {
  valid: boolean;
  error?: string;
  point?: ECPoint;
  compressedHex?: string;
  uncompressedHex?: string;
  xOnlyHex?: string;
  yIsEven?: boolean;
}

/**
 * Parse kunci publik secp256k1 format terkompresi (33 byte, awalan 02/03)
 * atau tidak terkompresi (65 byte, awalan 04). Koordinat diperiksa berada
 * dalam rentang field dan titik harus benar-benar pada kurva. Format
 * x-only 32 byte (BIP 340) sengaja tidak diterima di sini karena paritas Y
 * tidak diketahui dari formatnya; pakai lift-x BIP 340 untuk itu.
 */
export function parseSecp256k1PublicKeyHex(hex: string): Secp256k1PublicKeyParseResult {
  const clean = hex.trim().replace(/[\s:_-]/g, '').toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) {
    return { valid: false, error: 'Kunci publik harus berupa heksadesimal dengan jumlah karakter genap.' };
  }

  if (clean.length === 66) {
    const prefix = clean.slice(0, 2);
    if (prefix !== '02' && prefix !== '03') {
      return { valid: false, error: 'Kunci publik terkompresi (33 byte) harus diawali 02 (Y genap) atau 03 (Y ganjil).' };
    }
    const xOnlyHex = clean.slice(2);
    const decomp = secp256k1DecompressY(xOnlyHex, prefix === '03');
    if (!decomp.valid) {
      return { valid: false, error: 'Koordinat x tidak memiliki titik pada kurva secp256k1 (tidak ada Y yang memenuhi persamaan kurva).' };
    }
    const point: ECPoint = { x: BigInt('0x' + xOnlyHex), y: BigInt('0x' + decomp.yHex) };
    if (!isOnSecp256k1Curve(point)) {
      return { valid: false, error: 'Titik hasil dekompresi tidak berada pada kurva secp256k1.' };
    }
    return {
      valid: true,
      point,
      compressedHex: clean,
      uncompressedHex: `04${xOnlyHex}${decomp.yHex}`,
      xOnlyHex,
      yIsEven: prefix === '02',
    };
  }

  if (clean.length === 130) {
    if (!clean.startsWith('04')) {
      return { valid: false, error: 'Kunci publik tidak terkompresi (65 byte) harus diawali 04.' };
    }
    const x = BigInt('0x' + clean.slice(2, 66));
    const y = BigInt('0x' + clean.slice(66));
    const point: ECPoint = { x, y };
    if (x >= SECP256K1_P || y >= SECP256K1_P) {
      return { valid: false, error: 'Koordinat kunci publik berada di luar rentang field prima p.' };
    }
    if (!isOnSecp256k1Curve(point)) {
      return { valid: false, error: 'Titik tidak berada pada kurva secp256k1 (y^2 ≠ x^3 + 7 mod p).' };
    }
    const yIsEven = (y & 1n) === 0n;
    return {
      valid: true,
      point,
      compressedHex: `${yIsEven ? '02' : '03'}${clean.slice(2, 66)}`,
      uncompressedHex: clean,
      xOnlyHex: clean.slice(2, 66),
      yIsEven,
    };
  }

  return {
    valid: false,
    error: `Panjang kunci publik tidak dikenal: ${clean.length} karakter hex. Format yang diterima: terkompresi 66 karakter (33 byte) atau tidak terkompresi 130 karakter (65 byte).`,
  };
}

export function isValidSecp256k1PublicKeyHex(hex: string): boolean {
  return parseSecp256k1PublicKeyHex(hex).valid;
}

export function deriveSecp256k1Key(k: bigint): DerivedKeyResult {
  const validation = validateSecp256k1PrivateKey(k);
  if (!validation.valid) {
    return {
      valid: false,
      error: validation.error,
      privateKeyHex: bigIntToHex32(k < 0n ? 0n : k),
      privateKeyDec: k.toString(10),
      point: SECP256K1_G,
      xHex: '',
      yHex: '',
      yIsEven: true,
      compressedHex: '',
      uncompressedHex: '',
      xOnlyHex: '',
      hash160CompressedHex: '',
      steps: [],
    };
  }

  const bin = k.toString(2);
  let current: ECPoint | null = null;
  const steps: DoubleAndAddStep[] = [];

  for (let i = 0; i < bin.length; i++) {
    const bit = bin[i] === '1' ? 1 : 0;
    if (i === 0) {
      // MSB is always 1 because k >= 1
      current = SECP256K1_G;
      steps.push({
        bitIndexFromMsb: i,
        bitValue: 1,
        action: 'Mulai dari titik awal G (bit pertama = 1)',
        point: current,
      });
    } else {
      current = pointDouble(current, SECP256K1_P);
      if (bit === 1) {
        current = pointAdd(current, SECP256K1_G, SECP256K1_P);
      }
      if (current) {
        steps.push({
          bitIndexFromMsb: i,
          bitValue: bit,
          action:
            bit === 1
              ? 'Gandakan titik (×2) lalu tambah G (+G)'
              : 'Gandakan titik saja (×2)',
          point: current,
        });
      }
    }
  }

  if (!current) {
    throw new Error('Titik tak terhingga tidak terduga');
  }

  const xHex = bigIntToHex32(current.x);
  const yHex = bigIntToHex32(current.y);
  const yIsEven = (current.y & 1n) === 0n;
  const prefix = yIsEven ? '02' : '03';
  const compressedHex = `${prefix}${xHex}`;
  const uncompressedHex = `04${xHex}${yHex}`;
  const hash160Res = hash160(hexToUint8Array(compressedHex));

  return {
    valid: true,
    privateKeyHex: bigIntToHex32(k),
    privateKeyDec: k.toString(10),
    point: current,
    xHex,
    yHex,
    yIsEven,
    compressedHex,
    uncompressedHex,
    xOnlyHex: xHex,
    hash160CompressedHex: hash160Res.ripemd160Hex,
    steps,
  };
}

export function generatePracticePrivateKeyHex(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let k = 0n;
  for (const b of bytes) {
    k = (k << 8n) | BigInt(b);
  }
  k = (k % (SECP256K1_N - 1n)) + 1n;
  return bigIntToHex32(k);
}

// Educational small-prime elliptic curve: y^2 = x^3 + 7 (mod 17)
// Prime p = 17 generates 17 finite points in a single cyclic subgroup starting at (6, 6),
// letting learners visually trace discrete jumps k * G on a clean 17x17 grid.
export const TOY_PRIME = 17n;

export interface ToyCurvePoint {
  x: number;
  y: number;
}

export function getAllToyCurvePoints(): ToyCurvePoint[] {
  const pts: ToyCurvePoint[] = [];
  for (let x = 0n; x < TOY_PRIME; x++) {
    const rhs = mod(x * x * x + 7n, TOY_PRIME);
    for (let y = 0n; y < TOY_PRIME; y++) {
      if (mod(y * y, TOY_PRIME) === rhs) {
        pts.push({ x: Number(x), y: Number(y) });
      }
    }
  }
  return pts;
}

export function getToyCurveSubgroup(startPoint: ECPoint): ToyCurvePoint[] {
  const seq: ToyCurvePoint[] = [];
  let acc: ECPoint | null = startPoint;
  for (let step = 1; step <= 30 && acc !== null; step++) {
    seq.push({ x: Number(acc.x), y: Number(acc.y) });
    acc = pointAdd(acc, startPoint, TOY_PRIME);
  }
  return seq;
}

export function findToyGenerator(): ECPoint {
  const pts = getAllToyCurvePoints();
  let best = pts[0];
  let bestLen = 0;
  for (const pt of pts) {
    const candidate = { x: BigInt(pt.x), y: BigInt(pt.y) };
    const sub = getToyCurveSubgroup(candidate);
    if (sub.length > bestLen) {
      bestLen = sub.length;
      best = pt;
    }
  }
  return { x: BigInt(best.x), y: BigInt(best.y) };
}

// Compute sqrt mod p for secp256k1 where p % 4 == 3 -> sqrt(a) = a^((p+1)/4) mod p
export function secp256k1DecompressY(xHex: string, isOdd: boolean): { yHex: string; valid: boolean } {
  const clean = xHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    return { yHex: '', valid: false };
  }
  const x = BigInt('0x' + clean);
  if (x >= SECP256K1_P) {
    return { yHex: '', valid: false };
  }
  const rhs = mod(x * x * x + 7n, SECP256K1_P);
  const exp = (SECP256K1_P + 1n) / 4n;
  let y = modPow(rhs, exp, SECP256K1_P);
  if (mod(y * y, SECP256K1_P) !== rhs) {
    return { yHex: '', valid: false };
  }
  const yIsOdd = (y & 1n) === 1n;
  if (yIsOdd !== isOdd) {
    y = SECP256K1_P - y;
  }
  return { yHex: bigIntToHex32(y), valid: true };
}
