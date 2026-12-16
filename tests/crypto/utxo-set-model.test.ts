import { describe, expect, it } from 'vitest';
import { MODULE4_PRACTICE_UTXOS } from '../../src/data/module4Content';
import {
  computeUtxoSetPreview,
  DUST_CHANGE_MIN_SAT,
} from '../../src/components/module4/utxoSetModel';

// Koin latihan: utxo-1 = 50_000_000, utxo-2 = 25_000_000, utxo-3 = 12_000_000 (total 87_000_000 sat).
const coins = MODULE4_PRACTICE_UTXOS;

describe('computeUtxoSetPreview — evolusi UTXO set satu transaksi', () => {
  it('default: belanjakan koin A, kembalian besar menjadi UTXO baru', () => {
    const r = computeUtxoSetPreview(coins, ['utxo-1'], 15_000_000n, 1_500n);
    expect(r.valid).toBe(true);
    expect(r.totalSelectedSat).toBe(50_000_000n);
    expect(r.rawChangeSat).toBe(34_998_500n);
    expect(r.changeIncluded).toBe(true);
    expect(r.effectiveFeeSat).toBe(1_500n);
    expect(r.remainingCoins.map((c) => c.id)).toEqual(['utxo-2', 'utxo-3']);
    expect(r.walletTotalBeforeSat).toBe(87_000_000n);
    // Sisa koin lama (37_000_000) + kembalian baru (34_998_500)
    expect(r.walletTotalAfterSat).toBe(71_998_500n);
  });

  it('kembalian di bawah dust contoh digabung ke fee dan tidak menjadi UTXO', () => {
    // 12_000_000 - 11_999_000 - 500 = 500 < 546
    const r = computeUtxoSetPreview(coins, ['utxo-3'], 11_999_000n, 500n);
    expect(r.valid).toBe(true);
    expect(r.rawChangeSat).toBe(500n);
    expect(r.rawChangeSat).toBeLessThan(DUST_CHANGE_MIN_SAT);
    expect(r.changeIncluded).toBe(false);
    expect(r.effectiveFeeSat).toBe(1_000n);
    expect(r.walletTotalAfterSat).toBe(75_000_000n);
  });

  it('kekekalan: terpilih = kirim + fee efektif + kembalian yang masuk set', () => {
    const r = computeUtxoSetPreview(coins, ['utxo-1', 'utxo-2'], 40_000_000n, 2_000n);
    expect(r.valid).toBe(true);
    const masukSet = r.changeIncluded ? r.rawChangeSat : 0n;
    expect(r.totalSelectedSat).toBe(40_000_000n + r.effectiveFeeSat + masukSet);
    expect(r.walletTotalAfterSat).toBe(
      r.walletTotalBeforeSat - 40_000_000n - (r.changeIncluded ? 2_000n : r.effectiveFeeSat)
    );
  });

  it('total terpilih kurang untuk kirim + fee ditolak', () => {
    const r = computeUtxoSetPreview(coins, ['utxo-3'], 12_000_000n, 1_500n);
    expect(r.valid).toBe(false);
    expect(r.error).toContain('kurang');
  });

  it('tanpa koin terpilih ditolak', () => {
    const r = computeUtxoSetPreview(coins, [], 1_000n, 100n);
    expect(r.valid).toBe(false);
    expect(r.error).toBeTruthy();
    expect(r.selectedCoins).toEqual([]);
    expect(r.remainingCoins).toHaveLength(3);
  });

  it('jumlah kirim nol dan fee negatif ditolak', () => {
    expect(computeUtxoSetPreview(coins, ['utxo-1'], 0n, 100n).valid).toBe(false);
    expect(computeUtxoSetPreview(coins, ['utxo-1'], 1_000n, -1n).valid).toBe(false);
  });

  it('belanjakan semua koin: sesudahnya hanya kembalian yang tersisa di set', () => {
    const r = computeUtxoSetPreview(coins, ['utxo-1', 'utxo-2', 'utxo-3'], 80_000_000n, 2_000n);
    expect(r.valid).toBe(true);
    expect(r.remainingCoins).toEqual([]);
    expect(r.rawChangeSat).toBe(6_998_000n);
    expect(r.walletTotalAfterSat).toBe(6_998_000n);
  });
});
