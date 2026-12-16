import { describe, expect, it } from 'vitest';
import {
  SECP256K1_GX,
  SECP256K1_N,
  deriveSecp256k1Key,
  isOnSecp256k1Curve,
  parseSecp256k1PublicKeyHex,
  secp256k1DecompressY,
  validateSecp256k1PrivateKey,
  validateSecp256k1PrivateKeyHex,
} from '../../src/crypto/secp256k1';

const G_COMPRESSED = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const G_UNCOMPRESSED =
  '0479be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798' +
  '483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8';
const GX_HEX = '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const TWO_G_COMPRESSED =
  '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5';

describe('validasi kunci privat secp256k1', () => {
  it('k = 0 ditolak', () => {
    const r = validateSecp256k1PrivateKey(0n);
    expect(r.valid).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('k = n ditolak, k = n - 1 diterima dan menghasilkan -G', () => {
    expect(validateSecp256k1PrivateKey(SECP256K1_N).valid).toBe(false);
    expect(validateSecp256k1PrivateKey(SECP256K1_N - 1n).valid).toBe(true);
    const derived = deriveSecp256k1Key(SECP256K1_N - 1n);
    expect(derived.valid).toBe(true);
    // (n-1)·G = -G: x sama dengan G, Y berparitas ganjil (prefix 03)
    expect(derived.compressedHex).toBe(`03${GX_HEX}`);
  });

  it('k negatif dan non-BigInt ditolak', () => {
    expect(validateSecp256k1PrivateKey(-1n).valid).toBe(false);
    expect(validateSecp256k1PrivateKey(1 as unknown as bigint).valid).toBe(false);
    expect(validateSecp256k1PrivateKey('1' as unknown as bigint).valid).toBe(false);
  });

  it('k = 1 menghasilkan titik G dan k = 2 menghasilkan 2G yang dikenal', () => {
    expect(deriveSecp256k1Key(1n).compressedHex).toBe(G_COMPRESSED);
    expect(deriveSecp256k1Key(2n).compressedHex).toBe(TWO_G_COMPRESSED);
  });

  it('deriveSecp256k1Key dengan k = 0 / k >= n mengembalikan error spesifik', () => {
    expect(deriveSecp256k1Key(0n)).toMatchObject({ valid: false });
    expect(deriveSecp256k1Key(SECP256K1_N)).toMatchObject({ valid: false });
  });
});

describe('validateSecp256k1PrivateKeyHex', () => {
  it('hex valid, dengan/tanpa 0x dan huruf besar', () => {
    expect(validateSecp256k1PrivateKeyHex('1')).toMatchObject({ valid: true, value: 1n });
    expect(validateSecp256k1PrivateKeyHex('0x01')).toMatchObject({ valid: true, value: 1n });
    expect(validateSecp256k1PrivateKeyHex('AB')).toMatchObject({ valid: true, value: 0xabn });
  });

  it('kosong, non-hex, dan lebih dari 64 karakter ditolak', () => {
    expect(validateSecp256k1PrivateKeyHex('').valid).toBe(false);
    expect(validateSecp256k1PrivateKeyHex('zz').valid).toBe(false);
    expect(validateSecp256k1PrivateKeyHex('1'.repeat(65)).valid).toBe(false);
  });

  it('nol hex dan n (64 karakter) ditolak', () => {
    expect(validateSecp256k1PrivateKeyHex('00').valid).toBe(false);
    const nHex = SECP256K1_N.toString(16).padStart(64, '0');
    expect(validateSecp256k1PrivateKeyHex(nHex).valid).toBe(false);
  });
});

describe('parseSecp256k1PublicKeyHex dan on-curve', () => {
  it('compressed dan uncompressed untuk G adalah titik yang sama', () => {
    const a = parseSecp256k1PublicKeyHex(G_COMPRESSED);
    const b = parseSecp256k1PublicKeyHex(G_UNCOMPRESSED);
    expect(a.valid).toBe(true);
    expect(b.valid).toBe(true);
    expect(a.point).toEqual(b.point);
    expect(a.compressedHex).toBe(G_COMPRESSED);
    expect(b.compressedHex).toBe(G_COMPRESSED);
  });

  it('titik di luar kurva ditolak', () => {
    expect(isOnSecp256k1Curve({ x: 1n, y: 1n })).toBe(false);
    // G dengan Y digeser +1 tidak lagi memenuhi persamaan kurva.
    const shifted = G_UNCOMPRESSED.slice(0, -1) + '9';
    expect(parseSecp256k1PublicKeyHex(shifted).valid).toBe(false);
  });

  it('x-only 32 byte ditolak secara eksplisit (arah ke lift-x BIP 340)', () => {
    const r = parseSecp256k1PublicKeyHex(GX_HEX);
    expect(r.valid).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('prefix compressed selain 02/03 ditolak', () => {
    expect(parseSecp256k1PublicKeyHex(`04${GX_HEX}`).valid).toBe(false);
    expect(parseSecp256k1PublicKeyHex(`05${GX_HEX}`).valid).toBe(false);
  });
});

describe('secp256k1DecompressY', () => {
  it('x = 0 tidak memiliki titik kurva (rhs 7 bukan residu kuadrat mod p)', () => {
    expect(secp256k1DecompressY('0'.repeat(64), false).valid).toBe(false);
  });

  it('x >= p ditolak', () => {
    expect(secp256k1DecompressY('ff'.repeat(32), false).valid).toBe(false);
  });

  it('x bukan 64 karakter hex ditolak', () => {
    expect(secp256k1DecompressY('79be', false).valid).toBe(false);
    expect(secp256k1DecompressY('zz'.repeat(32), false).valid).toBe(false);
  });

  it('x milik G terdekompresi ke Y genap', () => {
    const r = secp256k1DecompressY(GX_HEX, false);
    expect(r.valid).toBe(true);
    expect(r.yHex).toBe(
      '483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8',
    );
  });
});
