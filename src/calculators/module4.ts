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
      { label: 'Fee rate', value: '—', unit: 'sat/vB' },
      { label: 'Kembalian', value: '—', unit: 'sat' },
      { label: 'Total fee', value: '—', unit: 'sat' },
      { label: 'Status', value: '—' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE4_CALCULATOR: CalculatorDefinition = {
  id: 'm4-fee',
  moduleId: 4,
  title: 'Hitung Biaya, Fee Rate, dan Kembalian Transaksi',
  subtitle: 'Modul 04 — Transaksi & UTXO',
  description:
    'Masukkan jumlah UTXO, nominal kirim, fee, dan ukuran transaksi. Lembar hitung ini menunjukkan bagaimana fee rate, output kembalian, dan aturan dust saling memengaruhi.',
  fields: [
    {
      id: 'inputAmountSat',
      label: 'Total nilai UTXO yang dipakai',
      type: 'number',
      unit: 'sat',
      defaultValue: '100000',
      min: 1,
      step: 1,
      hint: 'Jumlah satoshi dari semua input yang dipilih.',
    },
    {
      id: 'sendAmountSat',
      label: 'Nominal yang dikirim',
      type: 'number',
      unit: 'sat',
      defaultValue: '60000',
      min: 1,
      step: 1,
      hint: 'Nilai output utama ke penerima.',
    },
    {
      id: 'feeSat',
      label: 'Fee yang direncanakan',
      type: 'number',
      unit: 'sat',
      defaultValue: '2000',
      min: 0,
      step: 1,
      hint: 'Biaya untuk penambang sebelum penyesuaian dust.',
    },
    {
      id: 'vsize',
      label: 'Ukuran transaksi',
      type: 'number',
      unit: 'vByte',
      defaultValue: '141',
      min: 1,
      step: 1,
      hint: 'Perkiraan ukuran virtual transaksi.',
    },
    {
      id: 'dustLimit',
      label: 'Batas dust (kebijakan mempool)',
      type: 'number',
      unit: 'sat',
      defaultValue: '546',
      min: 0,
      step: 1,
      hint: 'Kebijakan relay mempool, bukan aturan konsensus; ambang nyata bergantung jenis output dan dust relay fee (mis. P2PKH ≈546 sat pada 1 sat/vB). Output di bawah batas ini dianggap tidak ekonomis.',
    },
  ],
  presets: [
    {
      id: 'standard',
      label: 'Standar 141 vB',
      values: {
        inputAmountSat: '100000',
        sendAmountSat: '60000',
        feeSat: '2000',
        vsize: '141',
        dustLimit: '546',
      },
    },
    {
      id: 'two-input',
      label: '2 input, 250 vB',
      values: {
        inputAmountSat: '250000',
        sendAmountSat: '180000',
        feeSat: '5000',
        vsize: '250',
        dustLimit: '546',
      },
    },
    {
      id: 'dust',
      label: 'Kembalian dust',
      values: {
        inputAmountSat: '100000',
        sendAmountSat: '99000',
        feeSat: '500',
        vsize: '141',
        dustLimit: '546',
      },
    },
    {
      id: 'high-fee',
      label: 'Fee tinggi 40 sat/vB',
      values: {
        inputAmountSat: '100000',
        sendAmountSat: '60000',
        feeSat: '5640',
        vsize: '141',
        dustLimit: '546',
      },
    },
  ],
  compute(values) {
    const input = readInteger(values, 'inputAmountSat');
    const send = readInteger(values, 'sendAmountSat');
    const fee = readInteger(values, 'feeSat');
    const vsize = readInteger(values, 'vsize');
    const dust = readInteger(values, 'dustLimit');

    const fieldErrors: Record<string, string> = {};
    if (input.error) fieldErrors.inputAmountSat = input.error;
    if (send.error) fieldErrors.sendAmountSat = send.error;
    if (fee.error) fieldErrors.feeSat = fee.error;
    if (vsize.error) fieldErrors.vsize = vsize.error;
    if (dust.error) fieldErrors.dustLimit = dust.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Lengkapi semua input dengan angka bulat yang valid.', fieldErrors);
    }

    const inputSat = input.value!;
    const sendSat = send.value!;
    const feeSat = fee.value!;
    const vsizeVb = vsize.value!;
    const dustSat = dust.value!;

    if (inputSat <= 0) fieldErrors.inputAmountSat = 'Harus lebih besar dari 0.';
    if (sendSat <= 0) fieldErrors.sendAmountSat = 'Harus lebih besar dari 0.';
    if (feeSat < 0) fieldErrors.feeSat = 'Tidak boleh negatif.';
    if (vsizeVb <= 0) fieldErrors.vsize = 'Harus lebih besar dari 0.';
    if (dustSat < 0) fieldErrors.dustLimit = 'Tidak boleh negatif.';
    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa kembali nilai input yang ditandai.', fieldErrors);
    }

    const changeInitial = inputSat - sendSat - feeSat;
    if (changeInitial < 0) {
      fieldErrors.inputAmountSat = 'Total UTXO lebih kecil dari nominal kirim + fee.';
      fieldErrors.sendAmountSat = 'Nominal kirim + fee melebihi nilai UTXO.';
      return emptyResult(
        'Dana input tidak cukup. Kurangi nominal kirim atau fee, atau tambahkan UTXO.',
        fieldErrors
      );
    }

    const isDust = changeInitial > 0 && changeInitial < dustSat;
    const changeSat = isDust ? 0 : changeInitial;
    const effectiveFeeSat = feeSat + (isDust ? changeInitial : 0);
    const feeRate = effectiveFeeSat / vsizeVb;
    const feePercent = (effectiveFeeSat / inputSat) * 100;
    const totalOutputSat = sendSat + changeSat;

    const steps: CalcResult['steps'] = [
      {
        title: 'Hitung kembalian awal',
        formula: 'change₀ = input − send − fee',
        substitution: `${fmt(inputSat)} − ${fmt(sendSat)} − ${fmt(feeSat)}`,
        result: `${fmt(changeInitial)} sat`,
      },
      {
        title: 'Terapkan aturan dust',
        formula: 'change = change₀ < dustLimit ? 0 : change₀',
        substitution: `${fmt(changeInitial)} < ${fmt(dustSat)} ? 0 : ${fmt(changeInitial)}`,
        result: `${fmt(changeSat)} sat`,
        tone: isDust ? 'warn' : 'default',
      },
    ];

    if (isDust) {
      steps.push({
        title: 'Kompensasi dust ke fee',
        formula: 'feeEffectif = fee + change₀',
        substitution: `${fmt(feeSat)} + ${fmt(changeInitial)}`,
        result: `${fmt(effectiveFeeSat)} sat`,
        tone: 'warn',
      });
    }

    steps.push(
      {
        title: 'Hitung fee rate',
        formula: 'feeRate = feeEffectif ÷ vsize',
        substitution: `${fmt(effectiveFeeSat)} ÷ ${fmt(vsizeVb)}`,
        result: `${feeRate.toFixed(2)} sat/vB`,
      },
      {
        title: 'Hitung proporsi fee',
        formula: 'feePercent = (feeEffectif ÷ input) × 100%',
        substitution: `(${fmt(effectiveFeeSat)} ÷ ${fmt(inputSat)}) × 100%`,
        result: `${feePercent.toFixed(2)}%`,
      }
    );

    return {
      headline: [
        {
          label: 'Fee rate',
          value: feeRate.toFixed(2),
          unit: 'sat/vB',
          hint: 'fee efektif ÷ vsize',
        },
        {
          label: 'Kembalian',
          value: fmt(changeSat),
          unit: 'sat',
          hint:
            changeSat === 0
              ? 'tidak ada output kembalian'
              : `di atas dust limit (${fmt(dustSat)} sat)`,
        },
        {
          label: 'Total fee',
          value: fmt(effectiveFeeSat),
          unit: 'sat',
          hint: `${feePercent.toFixed(2)}% dari nilai input`,
        },
        {
          label: 'Status',
          value: isDust ? 'Dust' : 'Aman',
          hint: isDust ? 'kembalian dibakar ke fee' : 'kembalian bisa dibuat',
        },
      ],
      steps,
      details: [
        `input = ${fmt(inputSat)} sat`,
        `send = ${fmt(sendSat)} sat`,
        `change₀ = ${fmt(changeInitial)} sat`,
        `dustLimit = ${fmt(dustSat)} sat`,
        `change final = ${fmt(changeSat)} sat`,
        `feeEffectif = ${fmt(effectiveFeeSat)} sat`,
        `vsize = ${fmt(vsizeVb)} vByte`,
        `total output = send + change = ${fmt(totalOutputSat)} sat`,
      ],
      note: isDust
        ? `Kembalian ${fmt(changeInitial)} sat berada di bawah dust limit ${fmt(
            dustSat
          )} sat, sehingga ditambahkan ke fee. Di dompet nyata, kembalian sekecil ini biasanya dihindari dengan memilih UTXO lain.`
        : `Kembalian ${fmt(
            changeSat
          )} sat aman dibuat sebagai output. Fee efektif ${fmt(
            effectiveFeeSat
          )} sat setara ${feeRate.toFixed(2)} sat/vB.`,
    };
  },
};
