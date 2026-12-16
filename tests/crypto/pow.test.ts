import { describe, expect, it } from 'vitest';
import {
  GENESIS_COMPACT_BITS,
  GENESIS_HEADER_INPUT,
  calculateNextWorkRequired,
  compactBitsToTarget,
  evaluateBlockHeaderPow,
  getBlockSubsidy,
  serializeBlockHeader,
  validateNbits,
  POW_LIMIT_MAINNET,
} from '../../src/crypto/pow';

describe('header genesis dan mode PoW', () => {
  it('serialisasi header genesis tepat 80 byte', () => {
    const serialized = serializeBlockHeader(GENESIS_HEADER_INPUT);
    expect(serialized.error).toBeUndefined();
    expect(serialized.bytes).toHaveLength(80);
    expect(serialized.hex).toHaveLength(160);
    expect(serialized.hex.startsWith('01000000')).toBe(true);
  });

  it('genesis memenuhi target pada mode mainnet-limit dengan hash resmi', () => {
    const r = evaluateBlockHeaderPow(GENESIS_HEADER_INPUT, 'mainnet-limit');
    expect(r.valid).toBe(true);
    expect(r.meetsTarget).toBe(true);
    expect(r.mode).toBe('mainnet-limit');
    expect(r.targetAboveMainnetLimit).toBe(false);
    expect(r.powLimit).toBe(POW_LIMIT_MAINNET);
    expect(r.blockHashDisplayHex).toBe(
      '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f'
    );
  });

  it('nonce genesis + 1 gagal memenuhi target genesis', () => {
    const r = evaluateBlockHeaderPow(
      { ...GENESIS_HEADER_INPUT, nonce: GENESIS_HEADER_INPUT.nonce + 1 },
      'mainnet-limit'
    );
    expect(r.meetsTarget).toBe(false);
  });

  it('mode boolean lama tetap kompatibel (true=mainnet-limit, false=sandbox-demo)', () => {
    expect(evaluateBlockHeaderPow(GENESIS_HEADER_INPUT, true).mode).toBe('mainnet-limit');
    expect(evaluateBlockHeaderPow(GENESIS_HEADER_INPUT, false).mode).toBe('sandbox-demo');
  });

  it('target sandbox yang mudah lolos di sandbox-demo tetapi BUKAN mainnet-limit', () => {
    // Cari nonce yang memenuhi target mudah (expectedHashes ~16, jadi cepat ditemukan).
    let found: ReturnType<typeof evaluateBlockHeaderPow> | null = null;
    for (let nonce = 0; nonce < 10_000 && !found; nonce++) {
      const r = evaluateBlockHeaderPow(
        { ...GENESIS_HEADER_INPUT, bits: 0x200fffff, nonce },
        'sandbox-demo'
      );
      if (r.meetsTarget) found = r;
    }
    expect(found).not.toBeNull();
    expect(found!.mode).toBe('sandbox-demo');
    expect(found!.targetAboveMainnetLimit).toBe(true);
    expect(found!.limitsNote).toContain('bukan bukti');

    const asMainnet = evaluateBlockHeaderPow(
      { ...GENESIS_HEADER_INPUT, bits: 0x200fffff, nonce: GENESIS_HEADER_INPUT.nonce },
      'mainnet-limit'
    );
    expect(asMainnet.meetsTarget).toBe(false);
    expect(asMainnet.targetAboveMainnetLimit).toBe(true);
  });
});

describe('validasi nBits', () => {
  it('bits genesis valid dan tidak melebihi pow limit mainnet', () => {
    const v = validateNbits(GENESIS_COMPACT_BITS);
    expect(v.valid).toBe(true);
    expect(v.exceedsMainnetPowLimit).toBe(false);
    expect(v.target).toBeGreaterThan(0n);
  });

  it('bit tanda mantissa nonzero berarti negatif dan tidak valid', () => {
    const v = validateNbits(0x1d800001);
    expect(v.valid).toBe(false);
    expect(v.negative).toBe(true);
  });

  it('exponent terlalu besar berarti overflow', () => {
    const v = validateNbits(0x2300ffff);
    expect(v.valid).toBe(false);
    expect(v.overflow).toBe(true);
  });

  it('target nol tidak valid', () => {
    const v = validateNbits(0x01000000);
    expect(v.valid).toBe(false);
    expect(v.error).toBeDefined();
  });

  it('target di atas pow limit mainnet valid sebagai decoding, tetapi exceeds=true', () => {
    const decoded = compactBitsToTarget(0x200fffff);
    expect(decoded.valid).toBe(true);
    expect(decoded.expectedHashes).toBe(16);
    const v = validateNbits(0x200fffff);
    expect(v.valid).toBe(true);
    expect(v.exceedsMainnetPowLimit).toBe(true);
  });
});

describe('retarget dan halving', () => {
  it('timespan sangat kecil di-clamp ke minimum 302400 (difficulty naik)', () => {
    const r = calculateNextWorkRequired(GENESIS_COMPACT_BITS, 1000);
    expect(r.wasClamped).toBe(true);
    expect(r.clampedTimespanSec).toBe(302_400);
    expect(r.newBitsHex).toBe('0x1c3fffc0');
    expect(r.changePercent).toBeCloseTo(300, 1);
  });

  it('timespan tepat target tidak mengubah difficulty', () => {
    const r = calculateNextWorkRequired(GENESIS_COMPACT_BITS, 1_209_600);
    expect(r.wasClamped).toBe(false);
    expect(r.newBits).toBe(GENESIS_COMPACT_BITS);
    expect(r.changePercent).toBeCloseTo(0, 1);
  });

  it('timespan sangat besar di-clamp ke maksimum dan dibatasi pow limit genesis', () => {
    const r = calculateNextWorkRequired(GENESIS_COMPACT_BITS, 99_999_999);
    expect(r.wasClamped).toBe(true);
    expect(r.clampedTimespanSec).toBe(4_838_400);
    expect(r.newBits).toBe(GENESIS_COMPACT_BITS);
  });

  it('subsidi mengikuti jadwal halving termasuk mendekati nol', () => {
    expect(getBlockSubsidy(0).subsidySat).toBe(5_000_000_000n);
    expect(getBlockSubsidy(209_999).subsidySat).toBe(5_000_000_000n);
    expect(getBlockSubsidy(210_000).subsidySat).toBe(2_500_000_000n);
    expect(getBlockSubsidy(840_000).subsidySat).toBe(312_500_000n);
    expect(getBlockSubsidy(840_000).subsidyBtc).toBe('3.125');
    expect(getBlockSubsidy(6_930_000).subsidySat).toBe(0n);
  });
});
