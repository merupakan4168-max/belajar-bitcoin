import { describe, expect, it } from 'vitest';
import {
  buildP2PV1MessageFrame,
  calculateCompactBlockSavings,
  computeAddrManBucket,
  computeBip152ShortId,
  encodeUint64Le,
  GENESIS_COINBASE_TXID_DISPLAY_HEX,
  GENESIS_HEADER_HEX,
  sipHash24WithKey,
} from '../../src/crypto/p2p';

function sipHashLeHex(k0key: Uint8Array, data: Uint8Array): string {
  let v = sipHash24WithKey(k0key, data);
  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += Number(v & 0xffn).toString(16).padStart(2, '0');
    v >>= 8n;
  }
  return hex;
}

describe('SipHash-2-4 — vektor resmi (veorq/SipHash vectors.h)', () => {
  const key = new Uint8Array(16).map((_, i) => i);
  // Output bytes (little-endian serialization) from the official vectors,
  // input for length n is the byte sequence 0x00, 0x01, ..., n-1.
  const vectors: Array<[number, string]> = [
    [0, '310e0edd47db6f72'],
    [1, 'fd67dc93c539f874'],
    [2, '5a4fa9d909806c0d'],
    [3, '2d7efbd796666785'],
    [7, '37d1018bf50002ab'],
    [8, '6224939a79f5f593'],
    [15, 'e545be4961ca29a1'],
    [16, 'db9bc2577fcc2a3f'],
    [31, '42c341d8fa92d832'],
    [32, 'ce7cf2722f512771'],
    [63, '724506eb4c328a95'],
  ];

  it.each(vectors)('panjang input %i cocok vektor resmi', (len, expected) => {
    const data = new Uint8Array(len).map((_, i) => i);
    expect(sipHashLeHex(key, data)).toBe(expected);
  });

  it('kunci selain 16 byte ditolak', () => {
    expect(() => sipHash24WithKey(new Uint8Array(8), new Uint8Array(0))).toThrow();
  });
});

describe('encodeUint64Le', () => {
  it('meng-encode little-endian dan menolak di luar uint64', () => {
    expect(Array.from(encodeUint64Le(0x0102030405060708n))).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    expect(() => encodeUint64Le(-1n)).toThrow();
    expect(() => encodeUint64Le(1n << 64n)).toThrow();
  });
});

describe('BIP 152 Short ID — derivasi dari header + nonce', () => {
  it('contoh Genesis terpin (terverifikasi independen via Python)', () => {
    const r = computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce: 0n,
      txidDisplayHex: GENESIS_COINBASE_TXID_DISPLAY_HEX,
    });
    expect(r.valid).toBe(true);
    expect(r.keyMaterialHex).toBe(
      '6d9927056f74a5dfc684fba8589ba0f4d572f6053b4ed86c12a206968af5699f'
    );
    expect(r.sipHashHex16).toBe('ab2c6642cd0cbad3');
    expect(r.shortIdHex6).toBe('d3ba0ccd4266');
    expect(r.inputIdInternalHex).toBe(
      '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a'
    );
  });

  it('nonce berbeda menghasilkan Short ID berbeda', () => {
    const a = computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce: 0n,
      txidDisplayHex: GENESIS_COINBASE_TXID_DISPLAY_HEX,
    });
    const b = computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce: 1n,
      txidDisplayHex: GENESIS_COINBASE_TXID_DISPLAY_HEX,
    });
    expect(a.valid && b.valid).toBe(true);
    expect(b.shortIdHex6).not.toBe(a.shortIdHex6);
    expect(b.keyMaterialHex).not.toBe(a.keyMaterialHex);
  });

  it('menolak header bukan 80 byte dan txid bukan 32 byte', () => {
    const badHeader = computeBip152ShortId({
      headerHex: 'aabb',
      nonce: 0n,
      txidDisplayHex: GENESIS_COINBASE_TXID_DISPLAY_HEX,
    });
    expect(badHeader.valid).toBe(false);
    expect(badHeader.error).toContain('80 byte');

    const badTxid = computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce: 0n,
      txidDisplayHex: 'zz'.repeat(32),
    });
    expect(badTxid.valid).toBe(false);
    expect(badTxid.error).toContain('32 byte');
  });

  it('calculateCompactBlockSavings memakai Short ID SipHash yang sama', () => {
    const m = calculateCompactBlockSavings(3000, 420, 98);
    expect(m.shortIdExampleHex6).toBe('d3ba0ccd4266');
    expect(m.shortIdSipHashHex16).toBe('ab2c6642cd0cbad3');
    expect(m.missingTxCount).toBe(Math.round((2999 * 2) / 100));
    expect(m.prefilledTxCount).toBe(1);
    expect(m.estimatedRandomFalseMatches).toBeGreaterThan(0);
    expect(m.estimatedRandomFalseMatches).toBeLessThan(0.001);
  });

  it('bandwidth compact bergantung hit-rate (bukan persentase tetap)', () => {
    const perfect = calculateCompactBlockSavings(3000, 420, 100);
    const cold = calculateCompactBlockSavings(3000, 420, 0);
    expect(perfect.bandwidthSavedPercent).toBeGreaterThan(cold.bandwidthSavedPercent);
    expect(cold.totalCompactBytes).toBeGreaterThan(perfect.totalCompactBytes);
    expect(perfect.missingTxCount).toBe(0);
  });
});

describe('P2P v1 framing', () => {
  it('header 24 byte: magic + command zero-padded + length LE + checksum', () => {
    const f = buildP2PV1MessageFrame('mainnet', 'ping', 'hello');
    expect(f.magicHex).toBe('f9beb4d9');
    expect(f.commandHex12).toBe('70696e670000000000000000');
    expect(f.lengthHex4Le).toBe('05000000');
    expect(f.totalWireBytes).toBe(24 + 5);
    expect(f.fullMessageHex.length).toBe((24 + 5) * 2);
  });

  it('magic berbeda per jaringan', () => {
    expect(buildP2PV1MessageFrame('testnet3', 'ping', '').magicHex).toBe('0b110907');
    expect(buildP2PV1MessageFrame('signet', 'ping', '').magicHex).toBe('0a03cf40');
  });
});

describe('AddrMan model sederhana /16', () => {
  it('IP dalam /16 yang sama deterministic dan satu grup', () => {
    const a = computeAddrManBucket('185.22.10.4', 'TRIED');
    const b = computeAddrManBucket('185.22.99.8', 'TRIED');
    expect(a.subnetGroup).toBe('185.22.0.0/16');
    expect(b.subnetGroup).toBe(a.subnetGroup);
    // deterministik untuk input sama
    expect(computeAddrManBucket('185.22.10.4', 'TRIED')).toEqual(a);
  });
});
