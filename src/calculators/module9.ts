import {
  calculateNextWorkRequired,
  compactBitsToTarget,
  DIFFICULTY_ADJUSTMENT_INTERVAL,
  getBlockSubsidy,
  parseHexBitsInput,
  POW_TARGET_TIMESPAN,
} from '../crypto/pow';
import type { CalculatorDefinition, CalcResult } from './types';

const integerFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return integerFormatter.format(value);
}

function fmtBig(value: bigint): string {
  return integerFormatter.format(value);
}

function shortHex64(hex: string): string {
  return `${hex.slice(0, 14)}…${hex.slice(-10)}`;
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
      { label: 'Difficulty sekarang', value: '—' },
      { label: 'nBits baru', value: '—' },
      { label: 'Perubahan', value: '—', unit: '%' },
      { label: 'Subsidi blok', value: '—', unit: 'BTC' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE9_CALCULATOR: CalculatorDefinition = {
  id: 'm9-pow',
  moduleId: 9,
  title: 'Hitung Target nBits, Retarget 2016 Blok, & Halving',
  subtitle: 'Modul 09 — Proof-of-Work & Penambangan',
  description:
    'Dekode field nBits 32-bit menjadi target 256-bit, hitung penyesuaian kesulitan 2.016 blok (dengan batas 4× Bitcoin Core), dan hitung subsidi blok per tinggi blok.',
  fields: [
    {
      id: 'nBitsHex',
      label: 'Field nBits saat ini (hex compact)',
      type: 'text',
      defaultValue: '0x1d00ffff',
      hint: 'Contoh: 0x1d00ffff (Blok Genesis, difficulty 1) atau 0x17034219 (era modern).',
    },
    {
      id: 'actualMinutes',
      label: 'Rata-rata waktu per blok pada periode 2.016 blok',
      type: 'number',
      unit: 'menit/blok',
      defaultValue: '8',
      min: 1,
      max: 100,
      step: 1,
      hint: 'Target ideal Bitcoin adalah 10 menit/blok (= 20.160 menit = 1.209.600 detik).',
    },
    {
      id: 'blockHeight',
      label: 'Tinggi blok untuk cek subsidi (halving)',
      type: 'number',
      unit: 'blok',
      defaultValue: '840000',
      min: 0,
      step: 1,
      hint: 'Setiap 210.000 blok subsidi berkurang separuh (halving ke-4 terjadi di blok 840.000).',
    },
  ],
  presets: [
    {
      id: 'genesis-fast',
      label: 'Genesis cepat (8 mnt/blok)',
      values: { nBitsHex: '0x1d00ffff', actualMinutes: '8', blockHeight: '0' },
    },
    {
      id: 'modern-clamp-fast',
      label: 'Era modern sangat cepat (2 mnt)',
      values: { nBitsHex: '0x17034219', actualMinutes: '2', blockHeight: '840000' },
    },
    {
      id: 'slow-retarget',
      label: 'Hashrate turun (15 mnt/blok)',
      values: { nBitsHex: '0x17034219', actualMinutes: '15', blockHeight: '880000' },
    },
    {
      id: 'halving-5',
      label: 'Halving ke-5 (blok 1.050.000)',
      values: { nBitsHex: '0x17034219', actualMinutes: '10', blockHeight: '1050000' },
    },
  ],
  compute(values) {
    const parsedBits = parseHexBitsInput(values.nBitsHex ?? '');
    const mins = readInteger(values, 'actualMinutes');
    const height = readInteger(values, 'blockHeight');

    const fieldErrors: Record<string, string> = {};
    if (parsedBits === null) {
      fieldErrors.nBitsHex = 'Masukkan hex 32-bit yang sah (mis. 0x1d00ffff).';
    }
    if (mins.error) fieldErrors.actualMinutes = mins.error;
    if (height.error) fieldErrors.blockHeight = height.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa format nBits hex dan kolom angka.', fieldErrors);
    }

    const decoded = compactBitsToTarget(parsedBits!);
    if (!decoded.valid) {
      fieldErrors.nBitsHex = decoded.error ?? 'nBits tidak valid.';
      return emptyResult(decoded.error ?? 'nBits tidak valid.', fieldErrors);
    }

    const actualMinutesPerBlock = mins.value!;
    const blockHeight = height.value!;
    if (actualMinutesPerBlock <= 0) fieldErrors.actualMinutes = 'Minimal 1 menit/blok.';
    if (blockHeight < 0) fieldErrors.blockHeight = 'Tidak boleh negatif.';
    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa nilai angka pada kolom bertanda merah.', fieldErrors);
    }

    const actualTimespanSec = actualMinutesPerBlock * 60 * DIFFICULTY_ADJUSTMENT_INTERVAL;
    const retarget = calculateNextWorkRequired(parsedBits!, actualTimespanSec);
    const subsidy = getBlockSubsidy(blockHeight);

    const directionLabel =
      retarget.changePercent > 0.01
        ? `+${retarget.changePercent.toFixed(2)}% (lebih sulit)`
        : retarget.changePercent < -0.01
          ? `${retarget.changePercent.toFixed(2)}% (lebih mudah)`
          : '0.00% (tetap)';

    return {
      headline: [
        {
          label: 'Difficulty sekarang',
          value:
            retarget.oldDifficulty >= 1000
              ? retarget.oldDifficulty.toExponential(3)
              : retarget.oldDifficulty.toFixed(2),
          hint: `nBits ${decoded.bitsHex}`,
        },
        {
          label: 'nBits baru',
          value: retarget.newBitsHex,
          hint: `diff ${
            retarget.newDifficulty >= 1000
              ? retarget.newDifficulty.toExponential(3)
              : retarget.newDifficulty.toFixed(2)
          }`,
        },
        {
          label: 'Perubahan',
          value: `${retarget.changePercent >= 0 ? '+' : ''}${retarget.changePercent.toFixed(2)}`,
          unit: '%',
          hint: retarget.wasClamped ? 'Dibatasi clamp 4×' : 'Dalam rentang normal',
        },
        {
          label: 'Subsidi blok',
          value: subsidy.subsidyBtc,
          unit: 'BTC',
          hint: `Halving ke-${subsidy.halvings} (${fmtBig(subsidy.subsidySat)} sat)`,
        },
      ],
      highlight: {
        label: 'Target 256-bit sekarang (hex 64 digit)',
        value: decoded.targetHex64,
        hint: `Target baru = ${retarget.newTarget.toString(16).padStart(64, '0')}`,
      },
      steps: [
        {
          title: 'Dekode nBits ke Target 256-bit (SetCompact)',
          formula: 'target = mantissa × 2^(8 × (exponent − 3))',
          substitution: `exponent = 0x${decoded.exponent.toString(16)} (${decoded.exponent}) · mantissa = 0x${decoded.mantissa.toString(16).padStart(6, '0')}`,
          result: shortHex64(decoded.targetHex64),
        },
        {
          title: 'Hitung waktu aktual 2.016 blok & cek batas 4×',
          formula: 'clampedTimespan = clamp(actualTimespan, 302.400, 4.838.400)',
          substitution: `actual = ${actualMinutesPerBlock} × 60 × 2.016 = ${fmt(actualTimespanSec)} detik`,
          result: `${fmt(retarget.clampedTimespanSec)} detik (${retarget.clampNote})`,
          tone: retarget.wasClamped ? 'warn' : 'default',
        },
        {
          title: 'Hitung Target & nBits berikutnya (GetNextWorkRequired)',
          formula: 'newTarget = oldTarget × clampedTimespan ÷ 1.209.600',
          substitution: `oldTarget × ${fmt(retarget.clampedTimespanSec)} ÷ ${fmt(POW_TARGET_TIMESPAN)}`,
          result: `nBits baru = ${retarget.newBitsHex} · ${directionLabel}`,
          tone: retarget.changePercent >= 0 ? 'good' : 'default',
        },
        {
          title: 'Hitung subsidi koin baru (GetBlockSubsidy)',
          formula: 'subsidy = (50 × 100.000.000 sat) >> floor(height ÷ 210.000)',
          substitution: `halvings = floor(${fmt(blockHeight)} ÷ 210.000) = ${subsidy.halvings}`,
          result: `${subsidy.subsidyBtc} BTC (${fmtBig(subsidy.subsidySat)} satoshi)`,
        },
      ],
      details: [
        `nBits awal = ${decoded.bitsHex} -> exponent = ${decoded.exponent}, mantissa = 0x${decoded.mantissa.toString(16).padStart(6, '0')}`,
        `Target awal = 0x${decoded.targetHex64}`,
        `Perkiraan hash rata-rata per blok ≈ ${decoded.expectedHashes.toExponential(3)} SHA-256d`,
        `Target baru = 0x${retarget.newTarget.toString(16).padStart(64, '0')} -> nBits = ${retarget.newBitsHex}`,
        `Tinggi blok ${fmt(blockHeight)}: halving ke-${subsidy.halvings}, subsidi = ${fmtBig(subsidy.subsidySat)} sat`,
      ],
      note:
        retarget.wasClamped
          ? 'Bitcoin Core membatasi lonjakan/penurunan difficulty maksimal faktor 4× per periode 2.016 blok agar serangan manipulasi timestamp atau fluktuasi ekstrem tidak mengacaukan jadwal blok.'
          : 'Semakin kecil nilai target 256-bit, semakin banyak angka nol di depan hash yang harus ditemukan dan semakin tinggi difficulty penambangan.',
    };
  },
};
