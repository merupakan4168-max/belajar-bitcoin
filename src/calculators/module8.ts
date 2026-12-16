import {
  DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB,
  evaluateBip125Rbf,
  evaluateCpfpPackage,
  MAX_BLOCK_WEIGHT,
  RBF_MAX_SEQUENCE,
} from '../crypto/mempool';
import type { CalculatorDefinition, CalcResult } from './types';

const integerFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return integerFormatter.format(value);
}

function readInteger(
  values: Record<string, string>,
  id: string
): { value: number | null; error?: string } {
  const raw = (values[id] ?? '').trim();
  if (raw === '') return { value: null, error: 'Wajib diisi.' };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { value: null, error: 'Harus berupa angka.' };
  if (!Number.isInteger(value)) return { value: null, error: 'Harus bilangan bulat.' };
  return { value };
}

function emptyResult(error: string, fieldErrors: Record<string, string>): CalcResult {
  return {
    headline: [
      { label: 'Fee rate awal', value: '—', unit: 'sat/vB' },
      { label: 'Min. fee RBF', value: '—', unit: 'sat' },
      { label: 'Skor paket CPFP', value: '—', unit: 'sat/vB' },
      { label: 'Porsi blok', value: '—', unit: '%' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE8_CALCULATOR: CalculatorDefinition = {
  id: 'm8-mempool-fee',
  moduleId: 8,
  title: 'Hitung Fee Rate, Syarat RBF BIP 125, dan Paket CPFP',
  subtitle: 'Modul 08 — Mempool, Biaya, & Weight',
  description:
    'Hitung fee rate dalam sat/vB dari ukuran transaksi, cek syarat minimal Replace-By-Fee (RBF) BIP 125, serta hitung skor paket efektif Child-Pays-For-Parent (CPFP).',
  fields: [
    {
      id: 'parentVBytes',
      label: 'Ukuran transaksi awal / parent',
      type: 'number',
      unit: 'vByte',
      defaultValue: '141',
      min: 60,
      step: 1,
      hint: 'Contoh: 1-input 2-output P2WPKH ≈ 141 vB, Taproot P2TR ≈ 154 vB.',
    },
    {
      id: 'parentFeeSat',
      label: 'Fee transaksi awal / parent',
      type: 'number',
      unit: 'satoshi',
      defaultValue: '423',
      min: 0,
      step: 1,
      hint: 'Biaya transaksi yang sedang menunggu di mempool (423 sat = 3 sat/vB).',
    },
    {
      id: 'secondVBytes',
      label: 'Ukuran transaksi baru (pengganti RBF / child CPFP)',
      type: 'number',
      unit: 'vByte',
      defaultValue: '141',
      min: 60,
      step: 1,
      hint: 'Dipakai sebagai ukuran tx pengganti untuk RBF dan ukuran tx child untuk CPFP.',
    },
    {
      id: 'secondFeeSat',
      label: 'Fee transaksi baru (pengganti RBF / child CPFP)',
      type: 'number',
      unit: 'satoshi',
      defaultValue: '2820',
      min: 0,
      step: 1,
      hint: 'Untuk RBF, ini total fee baru. Untuk CPFP, ini fee khusus transaksi child.',
    },
    {
      id: 'targetCutoff',
      label: 'Target fee rate blok berikutnya',
      type: 'number',
      unit: 'sat/vB',
      defaultValue: '12',
      min: 1,
      step: 1,
      hint: 'Ambang fee rate minimum agar transaksi terpilih masuk ke blok berikut.',
    },
    {
      id: 'rbfMode',
      label: 'Kebijakan RBF node simulasi',
      type: 'select',
      defaultValue: 'optin',
      options: [
        { value: 'optin', label: 'Opt-in BIP 125 (wajib sinyal nSequence)' },
        { value: 'full', label: 'Full-RBF (sinyal tidak disyaratkan)' },
      ],
      hint: 'Mode Full-RBF hanya menghapus syarat Rule 1. Aturan fee dan minimum relay tetap berlaku. Ini kebijakan node, bukan konsensus.',
    },
    {
      id: 'rbfSignal',
      label: 'Status nSequence transaksi awal (BIP 125)',
      type: 'select',
      defaultValue: 'optin',
      options: [
        { value: 'optin', label: 'Opt-in RBF (0xfffffffd — boleh diganti)' },
        { value: 'final', label: 'Final (0xffffffff — menolak RBF)' },
      ],
      hint: 'Syarat Rule 1 BIP 125 mewajibkan minimal satu input punya nSequence ≤ 0xfffffffd.',
    },
  ],
  presets: [
    {
      id: 'cpfp-rescue',
      label: 'CPFP selamatkan tx 3 sat/vB',
      values: {
        parentVBytes: '141',
        parentFeeSat: '423',
        secondVBytes: '141',
        secondFeeSat: '2961',
        targetCutoff: '12',
        rbfSignal: 'optin',
        rbfMode: 'optin',
      },
    },
    {
      id: 'rbf-pass',
      label: 'RBF lolos Rule 3 & 4',
      values: {
        parentVBytes: '141',
        parentFeeSat: '423',
        secondVBytes: '141',
        secondFeeSat: '1692',
        targetCutoff: '12',
        rbfSignal: 'optin',
      rbfMode: 'optin',
      },
    },
    {
      id: 'rbf-fail-rule4',
      label: 'RBF gagal Rule 4 (kurang 10 sat)',
      values: {
        parentVBytes: '141',
        parentFeeSat: '1410',
        secondVBytes: '141',
        secondFeeSat: '1541',
        targetCutoff: '10',
        rbfSignal: 'optin',
      rbfMode: 'optin',
      },
    },
    {
      id: 'non-rbf-cpfp',
      label: 'Tx non-RBF butuh CPFP',
      values: {
        parentVBytes: '226',
        parentFeeSat: '452',
        secondVBytes: '110',
        secondFeeSat: '4588',
        targetCutoff: '15',
        rbfSignal: 'final',
      rbfMode: 'optin',
      },
    },
    {
      id: 'full-rbf-final',
      label: 'Full-RBF terima tx final',
      values: {
        parentVBytes: '141',
        parentFeeSat: '423',
        secondVBytes: '141',
        secondFeeSat: '1692',
        targetCutoff: '12',
        rbfSignal: 'final',
        rbfMode: 'full',
      },
    },
  ],
  compute(values) {
    const pVBytes = readInteger(values, 'parentVBytes');
    const pFee = readInteger(values, 'parentFeeSat');
    const sVBytes = readInteger(values, 'secondVBytes');
    const sFee = readInteger(values, 'secondFeeSat');
    const cutoff = readInteger(values, 'targetCutoff');

    const fieldErrors: Record<string, string> = {};
    if (pVBytes.error) fieldErrors.parentVBytes = pVBytes.error;
    if (pFee.error) fieldErrors.parentFeeSat = pFee.error;
    if (sVBytes.error) fieldErrors.secondVBytes = sVBytes.error;
    if (sFee.error) fieldErrors.secondFeeSat = sFee.error;
    if (cutoff.error) fieldErrors.targetCutoff = cutoff.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Isi semua kolom angka dengan bilangan bulat yang valid.', fieldErrors);
    }

    const parentVBytes = pVBytes.value!;
    const parentFeeSat = pFee.value!;
    const secondVBytes = sVBytes.value!;
    const secondFeeSat = sFee.value!;
    const targetCutoff = cutoff.value!;

    if (parentVBytes <= 0) fieldErrors.parentVBytes = 'Harus lebih besar dari 0 vB.';
    if (parentFeeSat < 0) fieldErrors.parentFeeSat = 'Tidak boleh negatif.';
    if (secondVBytes <= 0) fieldErrors.secondVBytes = 'Harus lebih besar dari 0 vB.';
    if (secondFeeSat < 0) fieldErrors.secondFeeSat = 'Tidak boleh negatif.';
    if (targetCutoff <= 0) fieldErrors.targetCutoff = 'Minimal 1 sat/vB.';

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa nilai batas angka pada kolom bertanda merah.', fieldErrors);
    }

    const sequence = values.rbfSignal === 'final' ? 0xffffffff : RBF_MAX_SEQUENCE;
    const rbf = evaluateBip125Rbf({
      originalVBytes: parentVBytes,
      originalFeeSat: parentFeeSat,
      originalSequence: sequence,
      evictedChildCount: 0,
      evictedChildFeeSat: 0,
      evictedChildVBytes: 0,
      addsUnconfirmedInput: false,
      replacementVBytes: secondVBytes,
      replacementFeeSat: secondFeeSat,
      incrementalRelayFeePerKvb: DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB,
      mode: values.rbfMode === 'full' ? 'full-rbf' : 'opt-in',
    });

    const cpfp = evaluateCpfpPackage({
      parentVBytes,
      parentFeeSat,
      childVBytes: secondVBytes,
      childFeeSat: secondFeeSat,
      targetMempoolCutoffSatPerVb: targetCutoff,
    });

    const parentWeight = parentVBytes * 4;
    const blockSharePercent = (parentWeight / MAX_BLOCK_WEIGHT) * 100;
    const parentPassesCutoff = rbf.originalFeeRate >= targetCutoff;
    const rbfPassesCutoff = rbf.accepted && rbf.replacementFeeRate >= targetCutoff;

    return {
      headline: [
        {
          label: 'Fee rate awal',
          value: rbf.originalFeeRate.toFixed(2),
          unit: 'sat/vB',
          hint: parentPassesCutoff
            ? `Cukup untuk target ≥ ${targetCutoff} sat/vB`
            : `Di bawah target ${targetCutoff} sat/vB`,
        },
        {
          label: 'Min. fee RBF',
          value: fmt(rbf.minAbsoluteFeeSat),
          unit: 'sat',
          hint: rbf.accepted
            ? `Lolos BIP 125 (${rbf.replacementFeeRate.toFixed(2)} sat/vB)`
            : 'Belum memenuhi syarat BIP 125',
        },
        {
          label: 'Skor paket CPFP',
          value: cpfp.effectiveFeeRate.toFixed(2),
          unit: 'sat/vB',
          hint: cpfp.rescuedParent
            ? `Lolos target ${targetCutoff} sat/vB`
            : `Kurang ${fmt(cpfp.feeShortfallSat)} sat di child`,
        },
        {
          label: 'Porsi blok',
          value: blockSharePercent.toFixed(4),
          unit: '%',
          hint: `${fmt(parentWeight)} / ${fmt(MAX_BLOCK_WEIGHT)} WU`,
        },
      ],
      highlight: {
        label: 'Ringkasan Jalur Percepatan Transaksi',
        value: rbfPassesCutoff
          ? `RBF diterima (${fmt(secondFeeSat)} sat → ${rbf.replacementFeeRate.toFixed(2)} sat/vB) · CPFP efektif ${cpfp.effectiveFeeRate.toFixed(2)} sat/vB`
          : cpfp.rescuedParent
            ? `Gunakan CPFP (paket ${cpfp.effectiveFeeRate.toFixed(2)} sat/vB ≥ ${targetCutoff} sat/vB) — child butuh min. ${fmt(cpfp.minChildFeeNeededSat)} sat`
            : `Baik RBF maupun CPFP masih butuh fee lebih tinggi agar tembus ${targetCutoff} sat/vB`,
        hint: `RBF min = ${fmt(rbf.minAbsoluteFeeSat)} sat | CPFP child min = ${fmt(cpfp.minChildFeeNeededSat)} sat`,
      },
      steps: [
        {
          title: 'Hitung fee rate transaksi awal',
          formula: 'feeRate = feeSat ÷ vBytes',
          substitution: `${fmt(parentFeeSat)} sat ÷ ${fmt(parentVBytes)} vB`,
          result: `${rbf.originalFeeRate.toFixed(2)} sat/vB (bobot ${fmt(parentWeight)} WU)`,
          tone: parentPassesCutoff ? 'good' : 'warn',
        },
        {
          title: 'Cek syarat minimum RBF (BIP 125 Rule 3 + Rule 4)',
          formula: 'minRbfFee = oldFee + ceil(newVBytes × incrementalFeePerKb ÷ 1000)',
          substitution: `${fmt(parentFeeSat)} + ceil(${fmt(secondVBytes)} × 1000 ÷ 1000)`,
          result: `${fmt(rbf.minAbsoluteFeeSat)} sat — Status kebijakan RBF (${rbf.mode}): ${
            rbf.accepted ? 'LOLOS' : 'DITOLAK'
          }`,
          tone: rbf.accepted ? 'good' : 'warn',
        },
        {
          title: 'Hitung effective ancestor fee rate paket CPFP',
          formula: 'packageRate = (parentFee + childFee) ÷ (parentVBytes + childVBytes)',
          substitution: `(${fmt(parentFeeSat)} + ${fmt(secondFeeSat)}) ÷ (${fmt(parentVBytes)} + ${fmt(secondVBytes)})`,
          result: `${cpfp.effectiveFeeRate.toFixed(2)} sat/vB (${fmt(cpfp.packageFeeSat)} sat / ${fmt(cpfp.packageVBytes)} vB)`,
          tone: cpfp.rescuedParent ? 'good' : 'warn',
        },
        {
          title: 'Hitung minimal fee child CPFP untuk target blok',
          formula: 'minChildFee = max(0, ceil(targetCutoff × totalVBytes) − parentFee)',
          substitution: `max(0, ceil(${targetCutoff} × ${fmt(cpfp.packageVBytes)}) − ${fmt(parentFeeSat)})`,
          result: `${fmt(cpfp.minChildFeeNeededSat)} sat`,
        },
      ],
      details: [
        `parentWeight = ${fmt(parentVBytes)} × 4 = ${fmt(parentWeight)} WU (${blockSharePercent.toFixed(4)}% dari 4.000.000 WU)`,
        `incrementalRelayFee = ${fmt(rbf.incrementalFeeRequiredSat)} sat (pada 1 sat/vB untuk ${fmt(secondVBytes)} vB)`,
        ...rbf.rules.map(
          (rule) =>
            `[RBF Rule ${rule.ruleNumber}: ${rule.passed ? 'OK' : 'GAGAL'}] ${rule.detail}`
        ),
        `CPFP child own rate = ${cpfp.childFeeRate.toFixed(2)} sat/vB · package rate = ${cpfp.effectiveFeeRate.toFixed(2)} sat/vB`,
      ],
      note:
        sequence > RBF_MAX_SEQUENCE && rbf.mode === 'opt-in'
          ? 'Karena nSequence transaksi awal bersifat final (0xffffffff), kebijakan opt-in menolak RBF (Rule 1). Pengirim atau penerima tetap bisa mempercepatnya memakai CPFP dengan membelanjakan salah satu output transaksi tersebut.'
          : rbf.mode === 'full-rbf'
            ? 'Mode Full-RBF pada node simulasi: syarat sinyal Rule 1 dilewati, tetapi aturan fee (Rule 3/4), batas penggusuran (Rule 5), dan minimum relay (Rule 6) tetap harus lolos. Ini kebijakan relay node, bukan konsensus.'
            : 'RBF mengganti transaksi lama secara langsung (lebih hemat vByte), sedangkan CPFP menambah transaksi anak baru agar penambang mau menambang paket parent + child sekaligus.',
    };
  },
};
