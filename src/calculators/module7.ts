import { computeTaprootScriptPath } from '../crypto/segwitTaproot';
import type { CalculatorDefinition, CalcResult } from './types';

const DEFAULT_INTERNAL_KEY =
  '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const DEFAULT_SCRIPT_A = `20${DEFAULT_INTERNAL_KEY}ac`;
const DEFAULT_SCRIPT_B = `024000b17520${DEFAULT_INTERNAL_KEY}ac`;

const integerFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return integerFormatter.format(value);
}

function shortHex(hex: string, head = 12, tail = 8): string {
  if (hex.length <= head + tail + 1) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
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
      { label: 'Weight', value: '—', unit: 'WU' },
      { label: 'vByte', value: '—', unit: 'vB' },
      { label: 'Diskon witness', value: '—', unit: '%' },
      { label: 'Leaf MAST', value: '—' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE7_CALCULATOR: CalculatorDefinition = {
  id: 'm7-weight',
  moduleId: 7,
  title: 'Hitung Weight, vByte, dan Pohon Taproot',
  subtitle: 'Modul 07 — SegWit & Taproot',
  description:
    'Hitung weight unit dan vByte dari ukuran base/witness, lalu turunkan TapLeaf, TapBranch, TapTweak, dan alamat bc1p dari kunci internal serta script MAST.',
  fields: [
    {
      id: 'baseBytes',
      label: 'Ukuran base transaction',
      type: 'number',
      unit: 'byte',
      defaultValue: '113',
      min: 10,
      step: 1,
      hint: 'Byte non-witness: versi, input, output, dan locktime.',
    },
    {
      id: 'witnessBytes',
      label: 'Ukuran data witness',
      type: 'number',
      unit: 'byte',
      defaultValue: '68',
      min: 0,
      step: 1,
      hint: 'Byte witness: signature Schnorr 64 byte + panjang stack.',
    },
    {
      id: 'internalKey',
      label: 'Kunci internal (x-only)',
      type: 'text',
      defaultValue: DEFAULT_INTERNAL_KEY,
      hint: '32 byte hex, tanpa awalan 02/03.',
    },
    {
      id: 'script1',
      label: 'Script MAST #1',
      type: 'text',
      defaultValue: DEFAULT_SCRIPT_A,
      hint: 'Contoh: <pubkey> OP_CHECKSIG.',
    },
    {
      id: 'script2',
      label: 'Script MAST #2',
      type: 'text',
      defaultValue: DEFAULT_SCRIPT_B,
      hint: 'Kosongkan jika hanya memakai satu leaf.',
    },
  ],
  presets: [
    {
      id: 'p2tr-key',
      label: 'P2TR key-path',
      values: { baseBytes: '113', witnessBytes: '68' },
    },
    {
      id: 'p2wpkh',
      label: 'P2WPKH',
      values: { baseBytes: '113', witnessBytes: '109' },
    },
    {
      id: 'p2tr-script',
      label: 'P2TR script-path',
      values: { baseBytes: '113', witnessBytes: '169' },
    },
    {
      id: 'legacy',
      label: 'Legacy',
      values: { baseBytes: '219', witnessBytes: '0' },
    },
  ],
  compute(values) {
    const base = readInteger(values, 'baseBytes');
    const witness = readInteger(values, 'witnessBytes');

    const fieldErrors: Record<string, string> = {};
    if (base.error) fieldErrors.baseBytes = base.error;
    if (witness.error) fieldErrors.witnessBytes = witness.error;

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Isi ukuran base dan witness dengan angka bulat.', fieldErrors);
    }

    const baseBytes = base.value!;
    const witnessBytes = witness.value!;
    if (baseBytes <= 0) fieldErrors.baseBytes = 'Harus lebih besar dari 0.';
    if (witnessBytes < 0) fieldErrors.witnessBytes = 'Tidak boleh negatif.';
    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa kembali ukuran byte yang ditandai.', fieldErrors);
    }

    const weight = baseBytes * 4 + witnessBytes;
    const vBytes = Math.ceil(weight / 4);
    const legacyWeight = (baseBytes + witnessBytes) * 4;
    const savings = legacyWeight > 0 ? (1 - weight / legacyWeight) * 100 : 0;

    const internalKey = (values.internalKey ?? '').trim().toLowerCase();
    const scripts = [(values.script1 ?? '').trim(), (values.script2 ?? '').trim()].filter(
      (script) => script !== ''
    );

    let taproot: ReturnType<typeof computeTaprootScriptPath> | null = null;
    let taprootError: string | undefined;
    if (scripts.length === 0) {
      fieldErrors.script1 = 'Isi minimal satu script MAST.';
      taprootError = 'Tambahkan minimal satu script MAST untuk menghitung alamat Taproot.';
    } else {
      taproot = computeTaprootScriptPath(internalKey, scripts);
      if (!taproot.valid) {
        taprootError = taproot.error;
        if (taproot.error?.toLowerCase().includes('kunci internal')) {
          fieldErrors.internalKey = taproot.error;
        } else {
          fieldErrors.script1 = taproot.error ?? 'Script MAST tidak valid.';
        }
      }
    }

    const steps: CalcResult['steps'] = [
      {
        title: 'Hitung weight unit',
        formula: 'weight = baseBytes × 4 + witnessBytes',
        substitution: `${fmt(baseBytes)} × 4 + ${fmt(witnessBytes)}`,
        result: `${fmt(weight)} WU`,
      },
      {
        title: 'Konversi ke vByte',
        formula: 'vBytes = ceil(weight ÷ 4)',
        substitution: `ceil(${fmt(weight)} ÷ 4)`,
        result: `${fmt(vBytes)} vByte`,
      },
      {
        title: 'Hitung diskon witness',
        formula: 'savings = (1 − weight ÷ legacyWeight) × 100%',
        substitution: `(1 − ${fmt(weight)} ÷ ${fmt(legacyWeight)}) × 100%`,
        result: `${savings.toFixed(2)}%`,
        tone: savings > 0 ? 'good' : 'default',
      },
    ];

    if (taproot?.valid) {
      const leafLines = taproot.leaves
        .map((leaf, index) => `#${index + 1} = ${shortHex(leaf.leafHashHex)}`)
        .join('  |  ');
      steps.push(
        {
          title: 'Hash setiap TapLeaf',
          formula: 'TapLeafᵢ = taggedHash("TapLeaf", 0xc0 || compactSize(n) || scriptᵢ)',
          substitution: `${taproot.leaves.length} script → ${taproot.leaves.length} leaf`,
          result: leafLines,
        },
        {
          title: 'Gabungkan dengan TapBranch',
          formula: 'TapBranch = taggedHash("TapBranch", sorted(left, right))',
          substitution: `root dari ${taproot.leaves.length} leaf`,
          result: `merkleRoot = ${shortHex(taproot.merkleRootHex)}`,
        },
        {
          title: 'Terapkan TapTweak',
          formula: 'tweak = taggedHash("TapTweak", internalKey || merkleRoot)',
          substitution: `${shortHex(internalKey)} || ${shortHex(taproot.merkleRootHex)}`,
          result: `tweak = ${shortHex(taproot.tweakHex)}`,
        }
      );
    }

    const details: string[] = [
      `baseBytes = ${fmt(baseBytes)} byte`,
      `witnessBytes = ${fmt(witnessBytes)} byte`,
      `weight = ${fmt(weight)} WU`,
      `legacyWeight = (${fmt(baseBytes)} + ${fmt(witnessBytes)}) × 4 = ${fmt(legacyWeight)} WU`,
      `vBytes = ceil(${fmt(weight)} / 4) = ${fmt(vBytes)} vByte`,
    ];

    if (taproot?.valid) {
      details.push(
        `internalKey = ${taproot.internalPubkeyXOnlyHex}`,
        ...taproot.leaves.map(
          (leaf, index) =>
            `leaf #${index + 1}: script = ${leaf.scriptHex} · TapLeaf = ${leaf.leafHashHex}`
        ),
        `merkleRoot = ${taproot.merkleRootHex}`,
        `tweak = ${taproot.tweakHex}`,
        `outputKey Q = ${taproot.tweakedPubkeyXOnlyHex} · parity = ${taproot.outputKeyParity}`,
        `scriptPubKey = ${taproot.outputScriptHex}`,
        `controlBlock = ${taproot.controlBlockHex}`,
        `witness script-path = ${taproot.witnessStackHex.join(' | ')}`
      );
    }

    return {
      headline: [
        {
          label: 'Weight',
          value: fmt(weight),
          unit: 'WU',
          hint: 'base × 4 + witness',
        },
        {
          label: 'vByte',
          value: fmt(vBytes),
          unit: 'vB',
          hint: 'ceil(weight ÷ 4)',
        },
        {
          label: 'Diskon witness',
          value: savings.toFixed(2),
          unit: '%',
          hint: `legacy ${fmt(legacyWeight)} WU`,
        },
        {
          label: 'Leaf MAST',
          value: taproot?.valid ? String(taproot.leaves.length) : '—',
          hint: 'jumlah script alternatif',
        },
      ],
      highlight: taproot?.valid
        ? {
            label: 'Alamat Taproot (output key Q)',
            value: taproot.paymentAddress,
            hint: `scriptPubKey = ${taproot.outputScriptHex}`,
          }
        : undefined,
      steps,
      details,
      error: taprootError,
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      note: taproot?.valid
        ? `Alamat bc1p yang sama dipakai untuk key-path maupun script-path. Control block ${taproot.controlBlockItems.reduce(
            (sum, item) => sum + item.byteLength,
            0
          )} byte membuktikan leaf mana yang dipakai tanpa mengungkap seluruh pohon MAST.`
        : taprootError,
    };
  },
};
