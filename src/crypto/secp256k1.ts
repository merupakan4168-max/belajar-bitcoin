import { hash160 } from './hash';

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

export function isValidSecp256k1PrivateKey(k: bigint): boolean {
  return k >= 1n && k < SECP256K1_N;
}

export function deriveSecp256k1Key(k: bigint): DerivedKeyResult {
  if (!isValidSecp256k1PrivateKey(k)) {
    return {
      valid: false,
      error:
        k <= 0n
          ? 'Kunci privat harus minimal 1 (tidak boleh 0 atau negatif).'
          : 'Kunci privat harus lebih kecil dari batas kurva n (FFFF...64141).',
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
  const x = BigInt('0x' + xHex);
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
