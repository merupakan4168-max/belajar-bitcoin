import {
  SECP256K1_G,
  bigIntToHex32,
  deriveSecp256k1Key,
} from '../crypto/secp256k1';
import type { CalcResult, CalculatorDefinition } from './types';

const numberFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return numberFormatter.format(value);
}

function emptyResult(error: string): CalcResult {
  return {
    headline: [
      { label: 'Kunci publik', value: '—', unit: 'compressed' },
      { label: 'x-only', value: '—', unit: '32 byte' },
      { label: 'HASH160', value: '—' },
      { label: 'Status', value: 'Tidak valid' },
    ],
    steps: [],
    error,
    fieldErrors: { privateKeyHex: error },
  };
}

function normalizePrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^0x/i, '')
    .replace(/[\s:_-]/g, '')
    .toLowerCase();
}

function shortPoint(x: bigint, y: bigint): string {
  return `(x: 0x${bigIntToHex32(x).slice(0, 12)}…, y: 0x${bigIntToHex32(y).slice(0, 12)}…)`;
}

export const MODULE2_CALCULATOR: CalculatorDefinition = {
  id: 'm2-key',
  moduleId: 2,
  title: 'Hitung Kunci Publik dari Kunci Privat (Q = k × G)',
  subtitle: 'Modul 02 — Kunci & Kurva Elliptik',
  description:
    'Masukkan kunci privat 256-bit dalam format hex. Lembar hitung ini menjalankan double-and-add pada kurva secp256k1, menampilkan koordinat titik Q, lalu menyusun kunci publik terkompresi (02/03), x-only, dan HASH160-nya.',
  fields: [
    {
      id: 'privateKeyHex',
      label: 'Kunci privat (hex)',
      type: 'text',
      defaultValue: '18e14a7b6a307f426a94f8114701e7c8e774e7f9a47e2c2035db29a206321725',
      placeholder: '64 karakter hex (32 byte)',
      hint: 'Nilai 1 sampai n−1 pada kurva secp256k1. Nol di depan boleh dihilangkan.',
    },
  ],
  presets: [
    {
      id: 'classic',
      label: 'Contoh klasik (1PMy…)',
      values: {
        privateKeyHex: '18e14a7b6a307f426a94f8114701e7c8e774e7f9a47e2c2035db29a206321725',
      },
    },
    {
      id: 'one',
      label: 'Kunci = 1 (titik G)',
      values: {
        privateKeyHex: '0000000000000000000000000000000000000000000000000000000000000001',
      },
    },
    {
      id: 'example',
      label: 'Kunci contoh lain',
      values: {
        privateKeyHex: 'a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00',
      },
    },
  ],
  compute(values: Record<string, string>): CalcResult {
    const cleaned = normalizePrivateKey(values.privateKeyHex ?? '');
    if (cleaned === '') {
      return emptyResult('Kunci privat wajib diisi.');
    }
    if (!/^[0-9a-f]+$/.test(cleaned)) {
      return emptyResult('Kunci privat hanya boleh berisi karakter hex 0-9 dan a-f.');
    }
    if (cleaned.length > 64) {
      return emptyResult('Kunci privat maksimal 64 karakter hex (32 byte / 256 bit).');
    }

    const paddedHex = cleaned.padStart(64, '0');
    let k: bigint;
    try {
      k = BigInt(`0x${cleaned}`);
    } catch {
      return emptyResult('Kunci privat tidak dapat dibaca sebagai bilangan heksadesimal.');
    }

    const derived = deriveSecp256k1Key(k);
    if (!derived.valid) {
      return emptyResult(derived.error ?? 'Kunci privat tidak valid.');
    }

    const bitString = k.toString(2);
    const ones = bitString.split('').filter((b) => b === '1').length;
    const doubles = Math.max(0, derived.steps.length - 1);
    const adds = Math.max(0, ones - 1);
    const prefix = derived.yIsEven ? '02' : '03';
    const firstSteps = derived.steps.slice(0, 4);
    const lastSteps = derived.steps.slice(-2);
    const traceLine = (step: (typeof derived.steps)[number]) =>
      `bit #${step.bitIndexFromMsb} (bit=${step.bitValue}) ${step.action} → ${shortPoint(step.point.x, step.point.y)}`;

    return {
      headline: [
        { label: 'Awalan kunci publik', value: `${prefix} (${derived.yIsEven ? 'y genap' : 'y ganjil'})` },
        { label: 'Panjang compressed', value: '33', unit: 'byte' },
        { label: 'Panjang x-only', value: '32', unit: 'byte' },
        { label: 'Langkah double-and-add', value: fmt(derived.steps.length), unit: 'bit diproses' },
      ],
      highlight: {
        label: 'Kunci publik terkompresi (02/03 + x)',
        value: derived.compressedHex,
        hint: `x-only: ${derived.xOnlyHex} · HASH160(kompresi): ${derived.hash160CompressedHex}`,
      },
      steps: [
        {
          title: 'Baca dan validasi kunci privat',
          formula: '1 ≤ k < n, dengan n = orde kurva secp256k1',
          substitution: `k = 0x${paddedHex}`,
          result: `Valid — ${k.toString(10).slice(0, 24)}… (${k.toString(10).length} digit desimal)`,
          tone: 'good',
        },
        {
          title: 'Titik awal: kunci publik = G',
          formula: 'Q ← G (bit paling kiri selalu bernilai 1)',
          substitution: `G = ${shortPoint(SECP256K1_G.x, SECP256K1_G.y)}`,
          result: `${shortPoint(derived.steps[0]?.point.x ?? SECP256K1_G.x, derived.steps[0]?.point.y ?? SECP256K1_G.y)}`,
        },
        {
          title: 'Double-and-add bit demi bit',
          formula: 'untuk tiap bit: Q ← 2Q; jika bit = 1 maka Q ← Q + G',
          substitution: `biner k = ${bitString.length} bit, ${ones} bit bernilai 1, ${bitString.length - ones} bit bernilai 0`,
          result: `${fmt(doubles)} kali penggandaan (×2) + ${fmt(adds)} kali penjumlahan G`,
        },
        {
          title: 'Koordinat akhir Q = k × G',
          formula: 'Q = (x, y) pada kurva y² = x³ + 7 (mod p)',
          substitution: `k × G dihitung dengan aritmetika modulo p`,
          result: shortPoint(derived.point.x, derived.point.y),
          tone: 'good',
        },
        {
          title: 'Susun kunci publik terkompresi',
          formula: 'prefix = (y mod 2 == 0) ? 0x02 : 0x03; compressed = prefix || x',
          substitution: `y ${derived.yIsEven ? 'genap' : 'ganjil'} → prefix 0x${prefix}, x = 0x${derived.xHex}`,
          result: derived.compressedHex,
          tone: 'good',
        },
        {
          title: 'Turunkan x-only dan HASH160',
          formula: 'xOnly = x (32 byte); HASH160 = RIPEMD160(SHA256(compressed))',
          substitution: `compressed = ${derived.compressedHex}`,
          result: `xOnly = ${derived.xOnlyHex} · HASH160 = ${derived.hash160CompressedHex}`,
          tone: 'good',
        },
      ],
      details: [
        `k (hex 32 byte) = ${derived.privateKeyHex}`,
        `k (desimal) = ${derived.privateKeyDec}`,
        `Q.x = ${derived.xHex}`,
        `Q.y = ${derived.yHex}`,
        `yIsEven = ${derived.yIsEven}`,
        `uncompressed (65 byte) = ${derived.uncompressedHex}`,
        `compressed (33 byte) = ${derived.compressedHex}`,
        `x-only (32 byte) = ${derived.xOnlyHex}`,
        `HASH160(compressed) = ${derived.hash160CompressedHex}`,
        'Jejak 4 langkah pertama:',
        ...firstSteps.map(traceLine),
        'Jejak 2 langkah terakhir:',
        ...lastSteps.map(traceLine),
      ],
      note: 'Kunci publik 33 byte (prefix 02/03 + koordinat x) adalah format yang dipakai untuk alamat P2WPKH/P2PKH. Format x-only 32 byte dipakai Taproot. Perhitungan di sini berjalan di browser memakai aritmetika BigInt, bukan kunci untuk menyimpan dana.',
    };
  },
};
