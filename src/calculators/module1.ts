import { bytesToHex, hash160, hexToBytes, reverseHexBytes, sha256dFast, sha256WithTrace, utf8ToBytes } from '../crypto/hash';
import type { CalcResult, CalculatorDefinition } from './types';

function normalizeHex(raw: string): string {
  return raw
    .trim()
    .replace(/^0x/i, '')
    .replace(/[\s:_-]/g, '')
    .toLowerCase();
}

function previewHex(hex: string, maxChars = 64): string {
  return hex.length <= maxChars ? hex : `${hex.slice(0, maxChars)}… (${hex.length / 2} byte)`;
}

function emptyResult(error: string, fieldErrors: Record<string, string>): CalcResult {
  return {
    headline: [
      { label: 'SHA-256', value: '—' },
      { label: 'SHA-256d (big-endian)', value: '—' },
      { label: 'Panjang data', value: '—', unit: 'byte' },
      { label: 'Blok padding', value: '—', unit: 'blok' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

const GENESIS_HEADER_HEX =
  '0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c';

export const MODULE1_CALCULATOR: CalculatorDefinition = {
  id: 'm1-hash',
  moduleId: 1,
  title: 'Hitung Padding, Blok, dan Hash SHA-256',
  subtitle: 'Modul 01 — Fungsi Hash Bitcoin',
  description:
    'Masukkan teks atau byte heksadesimal. Lembar hitung ini menunjukkan bagaimana pesan dipecah menjadi blok 64 byte, bagaimana padding 0x80 dan panjang bit disisipkan, lalu hasil SHA-256, SHA-256d, dan HASH160.',
  fields: [
    {
      id: 'inputMode',
      label: 'Mode masukan',
      type: 'select',
      defaultValue: 'utf8',
      options: [
        { value: 'utf8', label: 'Teks UTF-8' },
        { value: 'hex', label: 'Byte heksadesimal' },
      ],
      hint: 'Mode hex menerima spasi, titik dua, dan awalan 0x.',
    },
    {
      id: 'inputValue',
      label: 'Data yang di-hash',
      type: 'text',
      defaultValue: 'bitcoin',
      placeholder: 'Ketik teks atau byte hex',
      hint: 'Kosongkan untuk melihat padding pesan kosong (digest e3b0c442…).',
    },
  ],
  presets: [
    {
      id: 'bitcoin',
      label: 'Teks "bitcoin"',
      values: { inputMode: 'utf8', inputValue: 'bitcoin' },
    },
    {
      id: 'abc',
      label: 'Teks "abc" (vektor uji)',
      values: { inputMode: 'utf8', inputValue: 'abc' },
    },
    {
      id: 'genesis',
      label: 'Header blok genesis (80 byte)',
      values: { inputMode: 'hex', inputValue: GENESIS_HEADER_HEX },
    },
    {
      id: 'two-blocks',
      label: '56 byte "ab" → 2 blok',
      values: { inputMode: 'hex', inputValue: 'ab'.repeat(56) },
    },
    {
      id: 'hash160-g',
      label: 'Kunci publik G → HASH160',
      values: {
        inputMode: 'hex',
        inputValue: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
      },
    },
  ],
  compute(values): CalcResult {
    const mode = values.inputMode === 'hex' ? 'hex' : 'utf8';
    const raw = values.inputValue ?? '';
    let inputBytes: Uint8Array = new Uint8Array(0);

    if (mode === 'hex') {
      const cleaned = normalizeHex(raw);
      if (cleaned !== '' && !/^[0-9a-f]+$/.test(cleaned)) {
        const message = 'Input hex hanya boleh berisi 0–9 dan a–f.';
        return emptyResult(message, { inputValue: message });
      }
      if (cleaned.length % 2 !== 0) {
        const message = 'Panjang hex harus genap (2 karakter per byte).';
        return emptyResult(message, { inputValue: message });
      }
      inputBytes = hexToBytes(cleaned).bytes ?? new Uint8Array(0);
    } else {
      inputBytes = utf8ToBytes(raw);
    }

    const trace = sha256WithTrace(inputBytes);
    const double = sha256dFast(inputBytes);
    const h160 = hash160(inputBytes);

    const byteLength = inputBytes.length;
    const bitLength = byteLength * 8;
    const blocks = trace.blocks.length;
    const paddedLength = trace.paddedBytes.length;
    const zeroCount = paddedLength - byteLength - 1 - 8;
    const digestHex = trace.digestHex;
    const inputPreview = previewHex(bytesToHex(inputBytes));
    const lengthFieldHex = trace.paddedBytes
      .slice(-8)
      .map((item) => item.value.toString(16).padStart(2, '0'))
      .join('');
    const paddedPreview = trace.paddedBytes
      .slice(0, 16)
      .map((item) => item.value.toString(16).padStart(2, '0'))
      .join('');

    return {
      headline: [
        {
          label: 'SHA-256',
          value: digestHex,
          hint: '32 byte digest, urutan byte internal',
        },
        {
          label: 'SHA-256d (tampilan Bitcoin)',
          value: double.displayHexBigEndian,
          hint: 'Byte dibalik untuk tampilan hash blok / TXID',
        },
        {
          label: 'Panjang data',
          value: String(byteLength),
          unit: 'byte',
          hint: `${bitLength} bit`,
        },
        {
          label: 'Blok padding',
          value: String(blocks),
          unit: '× 64 byte',
          hint: `Total ${paddedLength} byte setelah padding`,
        },
      ],
      highlight: {
        label: 'HASH160 = RIPEMD-160(SHA-256(data))',
        value: h160.ripemd160Hex,
        hint: `Dipakai sebagai payload alamat P2PKH dan P2WPKH (20 byte)`,
      },
      steps: [
        {
          title: 'Siapkan pesan asli',
          formula: `M = data (${mode === 'hex' ? 'byte heksadesimal' : 'UTF-8'})`,
          substitution:
            byteLength === 0 ? 'pesan kosong (0 byte)' : `${byteLength} byte: ${inputPreview}`,
          result: `${byteLength} byte = ${bitLength} bit`,
        },
        {
          title: 'Tambahkan delimiter 0x80',
          formula: `M || 0x80`,
          substitution: `delimiter diletakkan tepat setelah byte terakhir (indeks ${byteLength})`,
          result: `${byteLength + 1} byte sementara`,
        },
        {
          title: 'Isi nol hingga tersisa 8 byte untuk panjang',
          formula: `zeroCount = (64 − ((len + 9) mod 64)) mod 64`,
          substitution: `(${byteLength} + 9) = ${byteLength + 9} → (64 − (${byteLength + 9} mod 64)) mod 64`,
          result: `${zeroCount} byte 0x00`,
        },
        {
          title: 'Sisipkan panjang pesan 8 byte big-endian',
          formula: `lengthField = uint64_be(bitLength)`,
          substitution: `${bitLength} bit = 0x${bitLength.toString(16)} → dipadkan menjadi 16 karakter hex`,
          result: `${lengthFieldHex} · total ${paddedLength} byte = ${blocks} blok`,
        },
        {
          title: 'Kompresi tiap blok 64 byte (64 putaran)',
          formula: `H₀ = SHA256_IV; Hᵢ = compress(Hᵢ₋₁, blockᵢ)`,
          substitution: `${blocks} blok × 64 putaran; blok pertama diawali ${paddedPreview}…`,
          result: digestHex,
          tone: 'good',
        },
        {
          title: 'Double SHA-256 seperti Bitcoin',
          formula: `SHA-256d(M) = SHA-256(SHA-256(M))`,
          substitution: `SHA-256(M) = ${digestHex.slice(0, 32)}…`,
          result: double.displayHexBigEndian,
        },
        {
          title: 'HASH160 untuk alamat Bitcoin',
          formula: `HASH160(M) = RIPEMD-160(SHA-256(M))`,
          substitution: `RIPEMD-160 atas digest ${digestHex.slice(0, 32)}…`,
          result: h160.ripemd160Hex,
          tone: 'good',
        },
      ],
      details: [
        `mode=${mode}`,
        `panjangData=${byteLength} byte (${bitLength} bit)`,
        `delimiterIndex=${byteLength} (0x80)`,
        `zeroCount=${zeroCount}`,
        `lengthFieldHex=${lengthFieldHex}`,
        `totalPadded=${paddedLength} byte · blok=${blocks}`,
        `sha256=${digestHex}`,
        `sha256Reversed=${reverseHexBytes(digestHex)}`,
        `sha256dRaw=${double.rawHex}`,
        `sha256dDisplay=${double.displayHexBigEndian}`,
        `hash160=${h160.ripemd160Hex}`,
        `padded16BytePertama=${paddedPreview}`,
      ],
      note:
        'Perhitungan ini memakai implementasi SHA-256 dan RIPEMD-160 di browser yang sama dengan yang dipakai simulator Modul 1. Pemilihan byte mana yang berperan sebagai data, delimiter 0x80, nol, dan panjang diambil langsung dari jejak padding hasil komputasi.',
    };
  },
};
