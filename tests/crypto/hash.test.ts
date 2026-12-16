import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  bytesToHex,
  hash160,
  hexToBytes,
  sha256,
  sha256d,
  sha256dFast,
  sha256Fast,
  sha256WithTrace,
  utf8ToBytes,
} from '../../src/crypto/hash';

function nodeDigest(algorithm: 'sha256' | 'ripemd160', bytes: Uint8Array): string {
  return createHash(algorithm).update(bytes).digest('hex');
}

const GENESIS_HEADER_HEX =
  '01000000' +
  '0'.repeat(64) +
  '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a' +
  '29ab5f49' +
  'ffff001d' +
  '1dac2b7c';

describe('SHA-256 test vector resmi', () => {
  const vectors: Array<{ name: string; input: Uint8Array; expected: string }> = [
    {
      name: 'string kosong',
      input: utf8ToBytes(''),
      expected: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    },
    {
      name: 'abc',
      input: utf8ToBytes('abc'),
      expected: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    },
    {
      name: 'satu juta karakter a (lebih dari satu blok)',
      input: utf8ToBytes('a'.repeat(1_000_000)),
      expected: 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    },
  ];

  it.each(vectors)('sha256($name) cocok dengan vektor', ({ input, expected }) => {
    expect(bytesToHex(sha256(input))).toBe(expected);
  });

  it('sha256d dari string kosong cocok dengan vektor', () => {
    expect(sha256d(utf8ToBytes('')).rawHex).toBe(
      '5df6e0e2761359d30a8275058e299fcc0381534545f55cf43e41983f5d4c9456',
    );
  });

  it('sha256d header Genesis menampilkan hash blok yang benar', () => {
    const parsed = hexToBytes(GENESIS_HEADER_HEX);
    expect(parsed.error).toBeUndefined();
    expect(parsed.bytes).toHaveLength(80);
    expect(sha256d(parsed.bytes!).displayHexBigEndian).toBe(
      '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f',
    );
  });
});

describe('SHA-256 konsistensi jalur cepat dan trace', () => {
  const lengths = [0, 1, 2, 55, 56, 63, 64, 65, 119, 120, 1000];

  it.each(lengths)('panjang %i byte: sha256, trace, dan Node crypto identik', (length) => {
    const bytes = utf8ToBytes('a'.repeat(length));
    const expected = nodeDigest('sha256', bytes);
    expect(bytesToHex(sha256(bytes))).toBe(expected);
    expect(sha256WithTrace(bytes).digestHex).toBe(expected);
    expect(sha256d(bytes).rawHex).toBe(nodeDigest('sha256', sha256(bytes)));
  });

  it.each([
    { length: 0, blocks: 1, delimiter: 0, zeroCount: 55 },
    { length: 55, blocks: 1, delimiter: 55, zeroCount: 0 },
    { length: 56, blocks: 2, delimiter: 56, zeroCount: 63 },
  ])('padding $length byte: delimiter, zero, dan panjang 8 byte', ({ length, blocks, delimiter, zeroCount }) => {
    const trace = sha256WithTrace(utf8ToBytes('a'.repeat(length)));
    expect(trace.blocks).toHaveLength(blocks);
    expect(trace.paddedBytes).toHaveLength(blocks * 64);
    expect(trace.paddedBytes[delimiter]).toEqual(expect.objectContaining({ value: 0x80, role: 'delimiter' }));

    for (let i = 0; i < zeroCount; i++) {
      expect(trace.paddedBytes[delimiter + 1 + i]).toEqual(
        expect.objectContaining({ value: 0, role: 'zero' }),
      );
    }

    const lengthBytes = trace.paddedBytes.slice(-8);
    expect(lengthBytes).toHaveLength(8);
    for (const byte of lengthBytes) expect(byte.role).toBe('length');
    expect(bytesToHex(Uint8Array.from(lengthBytes.map((byte) => byte.value)))).toBe(
      (length * 8).toString(16).padStart(16, '0'),
    );
  });
});

describe('HASH160', () => {
  it('string kosong cocok dengan vektor RIPEMD160(SHA256(x))', () => {
    expect(hash160(utf8ToBytes('')).ripemd160Hex).toBe(
      'b472a266d0bd89c13706a4132ccfb16f7c3b9fcb',
    );
  });

  it.each(['abc', 'bitcoin', 'a'.repeat(1000)])('input "%s" cocok dengan Node crypto', (text) => {
    const bytes = utf8ToBytes(text);
    const expected = nodeDigest('ripemd160', sha256(bytes));
    expect(hash160(bytes).ripemd160Hex).toBe(expected);
  });
});

describe('hexToBytes', () => {
  it('menerima hex ber-spasi dan menghasilkan byte yang benar', () => {
    const parsed = hexToBytes('ab cd ef');
    expect(parsed.error).toBeUndefined();
    expect(bytesToHex(parsed.bytes!)).toBe('abcdef');
  });

  it('menolak karakter non-heksadesimal', () => {
    expect(hexToBytes('zz').error).toBe('Input hex hanya boleh berisi karakter 0–9 dan a–f.');
  });

  it('menolak panjang hex ganjil', () => {
    expect(hexToBytes('abc').error).toBe('Panjang hex harus genap (2 karakter per byte).');
  });
});

describe('jalur hash cepat vs trace', () => {
  const inputs = ['', 'abc', 'bitcoin', 'a'.repeat(1000), GENESIS_HEADER_HEX];

  it('sha256Fast identik dengan sha256 dan jalur trace untuk semua vektor', () => {
    expect(sha256Fast).toBe(sha256);
    for (const text of inputs) {
      const bytes = text === GENESIS_HEADER_HEX ? hexToBytes(text).bytes! : utf8ToBytes(text);
      const fast = bytesToHex(sha256Fast(bytes));
      expect(fast).toBe(bytesToHex(sha256(bytes)));
      expect(fast).toBe(sha256WithTrace(bytes).digestHex);
      expect(fast).toBe(nodeDigest('sha256', bytes));
    }
  });

  it('sha256dFast identik dengan sha256d untuk digest, rawHex, dan tampilan big-endian', () => {
    for (const text of inputs) {
      const bytes = text === GENESIS_HEADER_HEX ? hexToBytes(text).bytes! : utf8ToBytes(text);
      const traced = sha256d(bytes);
      const fast = sha256dFast(bytes);
      expect(bytesToHex(fast.digestBytes)).toBe(bytesToHex(traced.secondPass.digestBytes));
      expect(fast.rawHex).toBe(traced.rawHex);
      expect(fast.displayHexBigEndian).toBe(traced.displayHexBigEndian);
      expect(nodeDigest('sha256', nodeDigest('sha256', bytes) === '' ? bytes : traced.firstPass.digestBytes)).toBe(fast.rawHex);
    }
  });

  it('hash160 memakai jalur cepat dan tetap cocok dengan Node crypto', () => {
    for (const text of inputs.slice(1)) {
      const bytes = utf8ToBytes(text);
      expect(hash160(bytes).ripemd160Hex).toBe(nodeDigest('ripemd160', sha256Fast(bytes)));
    }
  });
});
