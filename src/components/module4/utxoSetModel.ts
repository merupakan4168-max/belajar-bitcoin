import type { PracticeUtxo } from '../../crypto/tx';

/**
 * Ambang kembalian minimum pada model latihan ini (sat).
 * Ini contoh kebijakan relay mempool (dust), BUKAN aturan konsensus —
 * nilai pastinya bergantung jenis output dan relay fee node.
 * Samakan dengan ambang yang dipakai `buildPracticeTransaction` di crypto/tx.ts.
 */
export const DUST_CHANGE_MIN_SAT = 546n;

export interface UtxoSetPreview {
  valid: boolean;
  error?: string;
  selectedCoins: PracticeUtxo[];
  remainingCoins: PracticeUtxo[];
  totalSelectedSat: bigint;
  walletTotalBeforeSat: bigint;
  /** Kembalian mentah sebelum keputusan dust (total terpilih - kirim - fee). */
  rawChangeSat: bigint;
  /** True bila kembalian dibuatkan output UTXO baru (>= ambang dust contoh). */
  changeIncluded: boolean;
  /** Fee efektif: fee yang diminta + kembalian bantalan di bawah dust bila ada. */
  effectiveFeeSat: bigint;
  walletTotalAfterSat: bigint;
}

/**
 * Hitung pratinjau perubahan satu himpunan UTXO oleh satu transaksi berikutnya.
 * Fungsi murni (tanpa state UI): koin terpilih dihabiskan utuh, koin lain tetap,
 * kembalian menjadi UTXO baru bila lolos ambang dust contoh.
 */
export function computeUtxoSetPreview(
  coins: PracticeUtxo[],
  selectedIds: string[],
  sendSat: bigint,
  feeSat: bigint
): UtxoSetPreview {
  const selectedCoins = coins.filter((c) => selectedIds.includes(c.id));
  const remainingCoins = coins.filter((c) => !selectedIds.includes(c.id));
  const totalSelectedSat = selectedCoins.reduce((acc, c) => acc + c.amountSat, 0n);
  const walletTotalBeforeSat = coins.reduce((acc, c) => acc + c.amountSat, 0n);
  const remainingSat = remainingCoins.reduce((acc, c) => acc + c.amountSat, 0n);

  const invalid = (error: string): UtxoSetPreview => ({
    valid: false,
    error,
    selectedCoins,
    remainingCoins,
    totalSelectedSat,
    walletTotalBeforeSat,
    rawChangeSat: 0n,
    changeIncluded: false,
    effectiveFeeSat: feeSat > 0n ? feeSat : 0n,
    walletTotalAfterSat: remainingSat,
  });

  if (selectedCoins.length === 0) {
    return invalid('Pilih minimal satu koin UTXO untuk dibelanjakan pada transaksi berikutnya.');
  }
  if (sendSat <= 0n) {
    return invalid('Jumlah kirim harus lebih besar dari 0 satoshi.');
  }
  if (feeSat < 0n) {
    return invalid('Biaya penambang tidak boleh negatif.');
  }

  const neededSat = sendSat + feeSat;
  if (totalSelectedSat < neededSat) {
    return invalid(
      `Total koin terpilih (${totalSelectedSat.toLocaleString('id-ID')} sat) kurang untuk kirim + fee (${neededSat.toLocaleString('id-ID')} sat). Pilih tambahan koin.`
    );
  }

  const rawChangeSat = totalSelectedSat - neededSat;
  const changeIncluded = rawChangeSat >= DUST_CHANGE_MIN_SAT;
  const effectiveFeeSat = changeIncluded ? feeSat : feeSat + rawChangeSat;
  const walletTotalAfterSat = remainingSat + (changeIncluded ? rawChangeSat : 0n);

  return {
    valid: true,
    selectedCoins,
    remainingCoins,
    totalSelectedSat,
    walletTotalBeforeSat,
    rawChangeSat,
    changeIncluded,
    effectiveFeeSat,
    walletTotalAfterSat,
  };
}
