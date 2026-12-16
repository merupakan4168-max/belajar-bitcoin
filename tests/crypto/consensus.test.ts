import { describe, expect, it } from 'vitest';
import {
  validateBlockConsensus,
  type SimulatedBlockValidationInput,
} from '../../src/crypto/consensus';
import { GENESIS_COMPACT_BITS, GENESIS_HEADER_INPUT } from '../../src/crypto/pow';

// Sama dengan DEFAULT_VALID_BLOCK pada BlockConsensusSimulator.
const VALID_BLOCK: SimulatedBlockValidationInput = {
  height: 840_005,
  headerPowValid: true,
  blockWeight: 3_880_000,
  sigopsCost: 14_200,
  txCount: 6,
  hasCoinbaseFirst: true,
  hasExtraCoinbase: false,
  duplicateTxidInBlock: false,
  merkleRootOverrideBad: false,
  nTime: 1_713_601_200,
  medianTimePast: 1_713_598_200,
  networkAdjustedTime: 1_713_601_300,
  bip34HeightValid: true,
  nonFinalTxPresent: false,
  missingOrDoubleSpentUtxo: false,
  oldestSpentCoinbaseAge: 105,
  spendsCoinbaseUtxo: true,
  totalInputsSat: 250_000_000,
  totalRegularOutputsSat: 235_000_000,
  coinbaseClaimSat: 312_500_000 + 15_000_000,
};

describe('model validasi blok simulasi', () => {
  it('blok dasar lolos model, tetapi consensusValidated selalu false', () => {
    const r = validateBlockConsensus(VALID_BLOCK);
    expect(r.accepted).toBe(true);
    expect(r.consensusValidated).toBe(false);
    expect(r.isSimulation).toBe(true);
    expect(r.failedStage).toBeNull();
    expect(r.stageSummaries).toHaveLength(3);
    expect(r.stageSummaries.map((s) => s.category)).toEqual([
      'structural',
      'contextual',
      'state',
    ]);
    // Tanpa headerInput/txids asli, verdict PoW dan UTXO tetap fixture boolean.
    expect(r.fixtureCheckIds).toContain('pow-header');
    expect(r.fixtureCheckIds).toContain('utxo-exists');
    expect(r.computedCheckIds).toContain('block-weight');
    expect(r.computedCheckIds).toContain('coinbase-reward');
    expect(r.notImplementedChecks.length).toBeGreaterThan(0);
    expect(r.limitations.join(' ')).toContain('BUKAN validator Bitcoin Core');
  });

  it('klaim coinbase melebihi subsidi + fee ditolak di ConnectBlock', () => {
    const r = validateBlockConsensus({ ...VALID_BLOCK, coinbaseClaimSat: 327_500_001 });
    expect(r.accepted).toBe(false);
    expect(r.failedStage).toBe('ConnectBlock');
    expect(r.firstRejectCode).toBe('bad-cb-amount');
  });

  it('duplikat txid fixture menggagalkan pemeriksaan Merkle', () => {
    const r = validateBlockConsensus({ ...VALID_BLOCK, duplicateTxidInBlock: true });
    expect(r.accepted).toBe(false);
    expect(r.failedStage).toBe('CheckBlock');
    expect(r.firstRejectCode).toBe('bad-txns-duplicate');
  });

  it('duplikat txid asli (txidsDisplayHex) juga menggagalkan Merkle secara computed', () => {
    const dup = 'aa'.repeat(32);
    const r = validateBlockConsensus({ ...VALID_BLOCK, txidsDisplayHex: [dup, dup] });
    const merkle = r.checks.find((c) => c.id === 'merkle-root')!;
    expect(merkle.passed).toBe(false);
    expect(merkle.rejectCode).toBe('bad-txns-duplicate');
    expect(merkle.evidence).toBe('computed');
    expect(r.firstRejectCode).toBe('bad-txns-duplicate');
  });

  it('header genesis asli dihitung nyata: pow-header computed dan lolos', () => {
    const r = validateBlockConsensus({
      ...VALID_BLOCK,
      headerInput: GENESIS_HEADER_INPUT,
      expectedBits: GENESIS_COMPACT_BITS,
      previousBlockHashHex: '00'.repeat(32),
    });
    const pow = r.checks.find((c) => c.id === 'pow-header')!;
    expect(pow.evidence).toBe('computed');
    expect(pow.passed).toBe(true);
    expect(r.computedCheckIds).toContain('pow-header');
    expect(r.computedCheckIds).toContain('expected-difficulty');
    expect(r.computedCheckIds).toContain('prev-block-hash');
    expect(r.accepted).toBe(true);
  });

  it('expectedBits berbeda menggagalkan pemeriksaan contextual difficulty', () => {
    const r = validateBlockConsensus({
      ...VALID_BLOCK,
      headerInput: GENESIS_HEADER_INPUT,
      expectedBits: 0x1d00fffe,
    });
    const diff = r.checks.find((c) => c.id === 'expected-difficulty')!;
    expect(diff.passed).toBe(false);
    expect(diff.category).toBe('contextual');
    expect(diff.rejectCode).toBe('bad-diffbits');
    expect(r.failedStage).toBe('ContextualCheckBlock');
    expect(r.firstRejectCode).toBe('bad-diffbits');
  });

  it('weight di atas batas gagal secara structural', () => {
    const r = validateBlockConsensus({ ...VALID_BLOCK, blockWeight: 4_000_001 });
    expect(r.failedStage).toBe('CheckBlock');
    expect(r.firstRejectCode).toBe('bad-blk-weight');
  });

  it('nTime tidak melewati median-time-past gagal secara contextual', () => {
    const r = validateBlockConsensus({ ...VALID_BLOCK, nTime: VALID_BLOCK.medianTimePast });
    expect(r.failedStage).toBe('ContextualCheckBlock');
    expect(r.firstRejectCode).toBe('time-too-old');
  });
});
