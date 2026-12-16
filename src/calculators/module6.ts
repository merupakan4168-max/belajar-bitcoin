import { bytesToHex, hexToBytes } from '../crypto/hash';
import { SECP256K1_N } from '../crypto/secp256k1';
import {
  computeTransactionSighash,
  pointMul,
  signAndVerifyEcdsa,
  signAndVerifySchnorrBip340,
  verifyEcdsaRaw,
  verifySchnorrBip340,
  type SighashBaseFlag,
} from '../crypto/signatures';
import type { CalculatorDefinition, CalcResult } from './types';

function previewHex(hex: string, maxChars = 96): string {
  if (hex.length <= maxChars) return hex;
  return `${hex.slice(0, maxChars)}…`;
}

function emptyResult(error: string, fieldErrors: Record<string, string>): CalcResult {
  return {
    headline: [
      { label: 'Sighash', value: '—' },
      { label: 'Tipe sighash', value: '—' },
      { label: 'Preimage', value: '—', unit: 'byte' },
      { label: 'Verifikasi Schnorr', value: '—' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

function readSatAmount(
  values: Record<string, string>,
  id: string
): { value: number | null; error?: string } {
  const raw = (values[id] ?? '').trim();
  if (raw === '') return { value: null, error: 'Wajib diisi.' };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { value: null, error: 'Harus berupa angka.' };
  if (!Number.isInteger(value)) return { value: null, error: 'Harus bilangan bulat.' };
  if (value < 0) return { value: null, error: 'Tidak boleh negatif.' };
  if (value > 21_000_000 * 100_000_000) {
    return { value: null, error: 'Melebihi total suplai 21 juta BTC.' };
  }
  return { value };
}

const PRIVATE_KEY_DEFAULT =
  '0000000000000000000000000000000000000000000000000000000000000003';

export const MODULE6_CALCULATOR: CalculatorDefinition = {
  id: 'm6-sig',
  moduleId: 6,
  title: 'Hitung Preimage, Sighash, dan Verifikasi Tanda Tangan',
  subtitle: 'Modul 06 — Sighash & Tanda Tangan',
  description:
    'Lembar hitung ini menyusun preimage transaksi langkah demi langkah, menghitung digest sighash, lalu menandatanganinya dengan Schnorr BIP 340 dan ECDSA. Cocok untuk melihat bagian transaksi mana yang ikut dikomit oleh tiap tipe sighash.',
  fields: [
    {
      id: 'scheme',
      label: 'Skema sighash',
      type: 'select',
      defaultValue: 'bip341',
      options: [
        { value: 'bip341', label: 'Taproot — BIP 341 (Schnorr)' },
        { value: 'bip143', label: 'SegWit v0 — BIP 143 (ECDSA)' },
        { value: 'legacy', label: 'Legacy pra-SegWit (ECDSA + scriptSig)' },
      ],
      hint: 'BIP 341 untuk input Taproot; BIP 143 untuk P2WPKH; legacy adalah skema pra-SegWit (P2PKH) dengan preimage serialisasi transaksi utuh.',
    },
    {
      id: 'baseFlag',
      label: 'Tipe dasar sighash',
      type: 'select',
      defaultValue: 'DEFAULT',
      options: [
        { value: 'DEFAULT', label: 'DEFAULT (khusus BIP 341)' },
        { value: 'ALL', label: 'ALL — semua output dikomit' },
        { value: 'NONE', label: 'NONE — tidak ada output dikomit' },
        { value: 'SINGLE', label: 'SINGLE — hanya output sejajar input' },
      ],
      hint: 'Pada BIP 143 tidak ada DEFAULT; pilihan DEFAULT otomatis dipetakan ke ALL.',
    },
    {
      id: 'anyoneCanPay',
      label: 'SIGHASH_ANYONECANPAY',
      type: 'select',
      defaultValue: 'no',
      options: [
        { value: 'no', label: 'Tidak (0x00)' },
        { value: 'yes', label: 'Ya (0x80) — hanya input ini yang dikomit' },
      ],
      hint: 'Pada BIP 341, DEFAULT menolak ANYONECANPAY sehingga dipaksa tidak aktif.',
    },
    {
      id: 'out1Amount',
      label: 'Nominal output #0',
      type: 'number',
      unit: 'sat',
      defaultValue: '450000',
      min: 0,
      step: 1,
      hint: 'Pembayaran ke penerima utama.',
    },
    {
      id: 'out2Amount',
      label: 'Nominal output #1',
      type: 'number',
      unit: 'sat',
      defaultValue: '45000',
      min: 0,
      step: 1,
      hint: 'Output kembalian (atau output kedua untuk SIGHASH_SINGLE).',
    },
    {
      id: 'privKeyHex',
      label: 'Kunci privat penanda tangan',
      type: 'text',
      defaultValue: PRIVATE_KEY_DEFAULT,
      placeholder: '1–64 karakter heksadesimal',
      hint: 'Nilai kecil seperti 3 hanya untuk latihan; jangan pernah dipakai di mainnet.',
    },
  ],
  presets: [
    {
      id: 'taproot-default',
      label: 'Taproot BIP 341 (DEFAULT)',
      values: {
        scheme: 'bip341',
        baseFlag: 'DEFAULT',
        anyoneCanPay: 'no',
        out1Amount: '450000',
        out2Amount: '45000',
        privKeyHex: PRIVATE_KEY_DEFAULT,
      },
    },
    {
      id: 'segwit-all',
      label: 'SegWit v0 BIP 143 (ALL)',
      values: {
        scheme: 'bip143',
        baseFlag: 'ALL',
        anyoneCanPay: 'no',
        out1Amount: '450000',
        out2Amount: '45000',
        privKeyHex: PRIVATE_KEY_DEFAULT,
      },
    },
    {
      id: 'anyone-can-pay',
      label: 'ANYONECANPAY aktif',
      values: {
        scheme: 'bip143',
        baseFlag: 'ALL',
        anyoneCanPay: 'yes',
        out1Amount: '450000',
        out2Amount: '45000',
        privKeyHex: PRIVATE_KEY_DEFAULT,
      },
    },
    {
      id: 'taproot-single',
      label: 'SIGHASH_SINGLE (BIP 341)',
      values: {
        scheme: 'bip341',
        baseFlag: 'SINGLE',
        anyoneCanPay: 'no',
        out1Amount: '450000',
        out2Amount: '45000',
        privKeyHex: PRIVATE_KEY_DEFAULT,
      },
    },
  ],
  compute(values) {
    const fieldErrors: Record<string, string> = {};

    const scheme: 'bip341' | 'bip143' | 'legacy' =
      values.scheme === 'bip143' ? 'bip143' : values.scheme === 'legacy' ? 'legacy' : 'bip341';

    const rawFlag = values.baseFlag;
    const requestedFlag: SighashBaseFlag =
      rawFlag === 'ALL' || rawFlag === 'NONE' || rawFlag === 'SINGLE' || rawFlag === 'DEFAULT'
        ? rawFlag
        : 'DEFAULT';
    const baseFlag: SighashBaseFlag =
      scheme !== 'bip341' && requestedFlag === 'DEFAULT' ? 'ALL' : requestedFlag;
    const flagWasMapped = scheme !== 'bip341' && requestedFlag === 'DEFAULT';

    const requestedAcp = values.anyoneCanPay === 'yes';
    const anyoneCanPay =
      scheme === 'bip341' && baseFlag === 'DEFAULT' ? false : requestedAcp;

    const out1 = readSatAmount(values, 'out1Amount');
    if (out1.error) fieldErrors.out1Amount = out1.error;
    const out2 = readSatAmount(values, 'out2Amount');
    if (out2.error) fieldErrors.out2Amount = out2.error;

    const privRaw = (values.privKeyHex ?? '').trim().replace(/^0x/i, '');
    let privBigInt: bigint | null = null;
    if (privRaw === '') {
      fieldErrors.privKeyHex = 'Wajib diisi.';
    } else if (!/^[0-9a-fA-F]{1,64}$/.test(privRaw)) {
      fieldErrors.privKeyHex = 'Harus 1–64 karakter heksadesimal (tanpa 0x).';
    } else {
      const candidate = BigInt('0x' + privRaw);
      if (candidate < 1n) {
        fieldErrors.privKeyHex = 'Kunci privat harus minimal 1.';
      } else if (candidate >= SECP256K1_N) {
        fieldErrors.privKeyHex = 'Kunci privat harus lebih kecil dari orde kurva n.';
      } else {
        privBigInt = candidate;
      }
    }

    if (Object.keys(fieldErrors).length > 0 || out1.value === null || out2.value === null || !privBigInt) {
      return emptyResult(
        'Periksa kembali input yang ditandai merah sebelum menghitung sighash.',
        fieldErrors
      );
    }

    const input0ScriptPubKey =
      '5120' + '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
    const input1ScriptPubKey = '0014' + '751e76e8199196d454941c45d1b3a323f1433bd6';
    const output0ScriptPubKey = '0014' + '11'.repeat(20);
    const output1ScriptPubKey = '5120' + '22'.repeat(32);

    const sighash = computeTransactionSighash({
      scheme,
      baseFlag,
      anyoneCanPay,
      version: 2,
      locktime: 0,
      inputIndex: 0,
      inputs: [
        {
          txidDisplayHex: 'a1b2c3d4'.repeat(8),
          vout: 0,
          amountSat: 500000,
          sequence: 0xfffffffd,
          scriptPubKeyHex: input0ScriptPubKey,
        },
        {
          txidDisplayHex: '09876543'.repeat(8),
          vout: 1,
          amountSat: 100000,
          sequence: 0xfffffffd,
          scriptPubKeyHex: input1ScriptPubKey,
        },
      ],
      outputs: [
        {
          label: 'Output #0 (Penerima Utama)',
          amountSat: out1.value,
          scriptPubKeyHex: output0ScriptPubKey,
        },
        {
          label: 'Output #1 (Kembalian)',
          amountSat: out2.value,
          scriptPubKeyHex: output1ScriptPubKey,
        },
      ],
      scriptCodeHex: '76a914751e76e8199196d454941c45d1b3a323f1433bd688ac',
    });

    const digestBytes = hexToBytes(sighash.sighashHex).bytes;
    if (!digestBytes) {
      return emptyResult('Digest sighash tidak dapat dibaca sebagai 32 byte.', {});
    }

    const schnorr = signAndVerifySchnorrBip340(privBigInt, digestBytes, new Uint8Array(32));
    if (!schnorr.valid) {
      return emptyResult(schnorr.error ?? 'Gagal membuat tanda tangan Schnorr.', {
        privKeyHex: schnorr.error ?? 'Kunci tidak valid.',
      });
    }

    const ecdsaSighashByte = sighash.sighashTypeByte === 0 ? 0x01 : sighash.sighashTypeByte;
    const ecdsa = signAndVerifyEcdsa(privBigInt, digestBytes, ecdsaSighashByte);
    if (!ecdsa.valid) {
      return emptyResult(ecdsa.error ?? 'Gagal membuat tanda tangan ECDSA.', {
        privKeyHex: ecdsa.error ?? 'Kunci tidak valid.',
      });
    }

    const tamperedDigest = new Uint8Array(digestBytes);
    tamperedDigest[0] ^= 0x01;
    const pubPoint = pointMul(privBigInt);
    const ecdsaTamperOk =
      pubPoint !== null
        ? verifyEcdsaRaw(
            tamperedDigest,
            BigInt('0x' + ecdsa.rHex),
            BigInt('0x' + ecdsa.sLowHex),
            pubPoint
          )
        : true;
    const schnorrTamperOk = verifySchnorrBip340(
      hexToBytes(schnorr.xOnlyPubKeyHex).bytes!,
      tamperedDigest,
      hexToBytes(schnorr.signature64Hex).bytes!
    );

    const committedFields = sighash.fields.filter((field) => field.committed);
    const uncommittedFields = sighash.fields.filter((field) => !field.committed);

    const componentHashFormula =
      scheme === 'legacy'
        ? 'Tidak ada hash komponen terpisah: seluruh transaksi diserialisasi (scriptSig hanya diisi pada input yang ditandatangani)'
        : scheme === 'bip143'
          ? 'hashPrevouts = SHA256d(outpoint input) · hashSequence = SHA256d(sequence input) · hashOutputs = SHA256d(output)'
          : 'sha_prevouts · sha_amounts · sha_scriptpubkeys · sha_sequences · sha_outputs (SHA-256 tunggal, BIP 341)';
    const digestFormula =
      scheme === 'bip341' ? 'sighash = SHA-256(preimage)' : 'sighash = SHA256(SHA256(preimage))';
    const effectiveTypeHex = '0x' + sighash.sighashTypeByte.toString(16).padStart(2, '0');
    const flagMappingNote = flagWasMapped
      ? `DEFAULT tidak dikenal di skema ${scheme === 'legacy' ? 'legacy' : 'BIP 143'} sehingga dipetakan ke ALL`
      : `baseFlag=${baseFlag}`;
    const acpNote = anyoneCanPay ? 'aktif' : 'tidak aktif';
    const acpForcedNote =
      scheme === 'bip341' && baseFlag === 'DEFAULT' && requestedAcp
        ? ' (pilihan ANYONECANPAY diabaikan karena DEFAULT)'
        : '';

    const headline = [
      {
        label: 'Sighash',
        value: sighash.sighashHex,
        hint: `Digest 32 byte dari preimage ${sighash.preimageByteLength} byte`,
      },
      {
        label: 'Tipe sighash',
        value: sighash.sighashLabel,
        hint: `Byte=${effectiveTypeHex} · ANYONECANPAY ${acpNote}${acpForcedNote}`,
      },
      {
        label: 'Preimage',
        value: String(sighash.preimageByteLength),
        unit: 'byte',
        hint: `${committedFields.length} komponen dikomit, ${uncommittedFields.length} tidak`,
      },
      {
        label: 'Verifikasi Schnorr',
        value: schnorr.verifiedOk ? 'Valid' : 'Gagal',
        hint: `ECDSA ${ecdsa.verifiedOk ? 'valid' : 'gagal'} · ${ecdsa.derByteLengthWithSighash} byte DER`,
      },
    ];

    const steps = [
      {
        title: 'Pilih skema dan tipe sighash',
        formula: `scheme=${scheme.toUpperCase()} · sighashType=${effectiveTypeHex} (${sighash.sighashLabel})`,
        substitution: `${flagMappingNote} · inputIndex=0 · ANYONECANPAY ${acpNote}${acpForcedNote}`,
        result: `${sighash.sighashLabel} → byte tipe 0x${sighash.sighashTypeByte.toString(16).padStart(2, '0')}`,
      },
      {
        title: 'Hash komponen transaksi yang dikomit',
        formula: componentHashFormula,
        substitution: `2 input (500.000 sat dan 100.000 sat) · 2 output (${out1.value} sat dan ${out2.value} sat)`,
        result: `${committedFields.length} dari ${sighash.fields.length} komponen preimage dikomit`,
      },
      {
        title: 'Susun preimage sesuai BIP',
        formula:
          scheme === 'legacy'
            ? 'preimage = version || vin(scriptCode pada input berjalan, kosong lainnya) || vout || locktime || sighashType (4 byte LE di akhir)'
            : scheme === 'bip143'
              ? 'preimage = version || hashPrevouts || hashSequence || outpoint || scriptCode || amount || sequence || hashOutputs || locktime || sighashType'
              : 'preimage = hash_type || version || locktime || sha_prevouts || sha_amounts || sha_scriptpubkeys || sha_sequences || sha_outputs || spend_type || input_index || [tapleaf || key_version || codesep_pos]',
        substitution: `scriptCode P2WPKH 25 byte (${sighash.preimageByteLength} byte total preimage)`,
        result: previewHex(sighash.preimageHex),
      },
      {
        title: 'Hash preimage menjadi digest 32 byte',
        formula: digestFormula,
        substitution: `preimage ${sighash.preimageByteLength} byte → ${bytesToHex(digestBytes)}`,
        result: sighash.sighashHex,
        tone: 'good' as const,
      },
      {
        title: 'Tandatangani digest dengan Schnorr BIP 340',
        formula: 'e = taggedHash("BIP0340/challenge", R.x || P.x || m) · s = (k + e·d) mod n',
        substitution: `kunci privat d=${privRaw}, msg=${sighash.sighashHex.slice(0, 16)}…, aux=32 byte nol`,
        result: schnorr.signature64Hex,
        tone: schnorr.verifiedOk ? ('good' as const) : ('warn' as const),
      },
      {
        title: 'ECDSA memakai digest yang sama',
        formula: 'r = (k·G).x mod n · s = k⁻¹(z + r·d) mod n · low-S dinormalisasi',
        substitution: `z=${bytesToHex(digestBytes).slice(0, 16)}…, sighashByte=0x${ecdsaSighashByte.toString(16).padStart(2, '0')}`,
        result: `r=${previewHex(ecdsa.rHex, 20)} · s=${previewHex(ecdsa.sLowHex, 20)} · DER+dengan sighash ${ecdsa.derByteLengthWithSighash} byte`,
        tone: ecdsa.verifiedOk ? ('good' as const) : ('warn' as const),
      },
      {
        title: 'Uji tolak: balik 1 bit pada digest',
        formula: 'verify(P, m ⊕ 0x01, sig) harus false',
        substitution: `digest diubah menjadi ${bytesToHex(tamperedDigest).slice(0, 16)}…`,
        result: `Schnorr ${schnorrTamperOk ? 'LOLOS (buruk!)' : 'ditolak'} · ECDSA ${ecdsaTamperOk ? 'LOLOS (buruk!)' : 'ditolak'}`,
        tone: !schnorrTamperOk && !ecdsaTamperOk ? ('good' as const) : ('warn' as const),
      },
    ];

    const details = [
      `preimage (${sighash.preimageByteLength} byte) = ${sighash.preimageHex}`,
      ...sighash.fields.map(
        (field) =>
          `${field.name}: ${field.byteCount} byte${field.committed ? '' : ' (tidak dikomit)'} = ${previewHex(field.hex, 72)} — ${field.note}`
      ),
      `schnorr.xOnlyPubKey = ${schnorr.xOnlyPubKeyHex}`,
      `schnorr.nonceK = ${schnorr.nonceKHex}`,
      `schnorr.challengeE = ${schnorr.challengeEHex}`,
      `schnorr.signature = ${schnorr.signature64Hex}`,
      `ecdsa.pubKeyCompressed = ${ecdsa.pubKeyCompressedHex}`,
      `ecdsa.r = ${ecdsa.rHex}`,
      `ecdsa.sLow = ${ecdsa.sLowHex}${ecdsa.wasLowSNormApplied ? ' (dinormalisasi dari sRaw)' : ''}`,
      `ecdsa.derWithSighash (${ecdsa.derByteLengthWithSighash} byte) = ${ecdsa.derWithSighashHex}`,
      `digest uji tolak = ${bytesToHex(tamperedDigest)}`,
    ];

    return {
      headline,
      highlight: {
        label: `Preimage hex (${sighash.preimageByteLength} byte)`,
        value: sighash.preimageHex,
        hint: `Sighash ${sighash.sighashLabel} · digest ${sighash.sighashHex}`,
      },
      steps,
      details,
      note: 'Transaksi contoh memakai dua input dan dua output tetap agar fokus pada perubahan tipe sighash dan skema. Tanda tangan Schnorr memakai aux 32 byte nol sehingga deterministik; kunci privat kecil hanya untuk pembelajaran.',
    };
  },
};
