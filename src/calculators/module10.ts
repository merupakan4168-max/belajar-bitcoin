import {
  COINBASE_MATURITY,
  evaluateForkReorg,
  MAX_BLOCK_SIGOPS_COST,
  MAX_BLOCK_WEIGHT,
} from '../crypto/consensus';
import { compactBitsToTarget, getBlockSubsidy, parseHexBitsInput } from '../crypto/pow';
import type { CalculatorDefinition, CalcResult } from './types';

const integerFormatter = new Intl.NumberFormat('id-ID');

function fmt(value: number): string {
  return integerFormatter.format(value);
}

function fmtBig(value: bigint): string {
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
      { label: 'Batas coinbase', value: '—', unit: 'sat' },
      { label: 'Kapasitas blok', value: '—', unit: '%' },
      { label: 'Maturitas coinbase', value: '—', unit: 'blok' },
      { label: 'Pemenang rantai', value: '—' },
    ],
    steps: [],
    error,
    fieldErrors,
  };
}

export const MODULE10_CALCULATOR: CalculatorDefinition = {
  id: 'm10-consensus',
  moduleId: 10,
  title: 'Audit Validasi Blok, Batas Coinbase & Chainwork Reorg',
  subtitle: 'Modul 10 — Validasi Blok & Konsensus',
  description:
    'Hitung batas maksimal imbalan coinbase (GetBlockSubsidy + fee), cek kelonggaran weight/sigops, tinggi buka kunci coinbase (100 blok), serta bandingkan nChainWork dua cabang fork.',
  fields: [
    {
      id: 'blockHeight',
      label: 'Tinggi blok yang divalidasi',
      type: 'number',
      unit: 'blok',
      defaultValue: '840000',
      min: 0,
      step: 1,
      hint: 'Dipakai untuk menghitung GetBlockSubsidy dan tinggi buka kunci COINBASE_MATURITY (+100).',
    },
    {
      id: 'totalFeesSat',
      label: 'Total fee seluruh transaksi di blok',
      type: 'number',
      unit: 'satoshi',
      defaultValue: '45000000',
      min: 0,
      step: 1000,
      hint: 'Contoh: 45.000.000 satoshi = 0,45 BTC.',
    },
    {
      id: 'blockWeight',
      label: 'Total Weight blok (WU)',
      type: 'number',
      unit: 'WU',
      defaultValue: '3960000',
      min: 1,
      step: 1000,
      hint: 'Batas konsensus MAX_BLOCK_WEIGHT = 4.000.000 WU.',
    },
    {
      id: 'sigopsCost',
      label: 'Total SigOps Cost blok',
      type: 'number',
      unit: 'sigops',
      defaultValue: '16400',
      min: 0,
      step: 100,
      hint: 'Batas konsensus MAX_BLOCK_SIGOPS_COST = 80.000.',
    },
    {
      id: 'forkABlocks',
      label: 'Cabang A: jumlah blok setelah titik fork',
      type: 'number',
      unit: 'blok',
      defaultValue: '3',
      min: 1,
      max: 100,
      step: 1,
      hint: 'Misalkan cabang aktif saat ini punya 3 blok dengan nBits Cabang A.',
    },
    {
      id: 'forkABits',
      label: 'Cabang A: nBits (compact target)',
      type: 'text',
      defaultValue: '0x1d00ffff',
      hint: 'Contoh: 0x1d00ffff (diff 1) atau 0x1c7fffff (diff 2).',
    },
    {
      id: 'forkBBlocks',
      label: 'Cabang B: jumlah blok penantang',
      type: 'number',
      unit: 'blok',
      defaultValue: '2',
      min: 1,
      max: 100,
      step: 1,
      hint: 'Cabang B hanya punya 2 blok, tetapi bisa menang jika difficulty-nya jauh lebih tinggi.',
    },
    {
      id: 'forkBBits',
      label: 'Cabang B: nBits (compact target)',
      type: 'text',
      defaultValue: '0x1c7fffff',
      hint: '0x1c7fffff memiliki target separuh 0x1d00ffff (~2× kerja per blok).',
    },
  ],
  presets: [
    {
      id: 'halving4-normal',
      label: 'Blok #840.000 Sah & Reorg 2 vs 3',
      values: {
        blockHeight: '840000',
        totalFeesSat: '45000000',
        blockWeight: '3960000',
        sigopsCost: '16400',
        forkABlocks: '3',
        forkABits: '0x1d00ffff',
        forkBBlocks: '2',
        forkBBits: '0x1c7fffff',
      },
    },
    {
      id: 'overweight-block',
      label: 'Pelanggaran Weight > 4.000.000 WU',
      values: {
        blockHeight: '850000',
        totalFeesSat: '12000000',
        blockWeight: '4000004',
        sigopsCost: '22000',
        forkABlocks: '2',
        forkABits: '0x1d00ffff',
        forkBBlocks: '2',
        forkBBits: '0x1d00ffff',
      },
    },
    {
      id: 'high-sigops',
      label: 'Pelanggaran SigOps > 80.000',
      values: {
        blockHeight: '860000',
        totalFeesSat: '18500000',
        blockWeight: '3200000',
        sigopsCost: '81200',
        forkABlocks: '4',
        forkABits: '0x1c7fffff',
        forkBBlocks: '3',
        forkBBits: '0x1c7fffff',
      },
    },
    {
      id: 'halving1-era',
      label: 'Era 2012 (Blok #210.000)',
      values: {
        blockHeight: '210000',
        totalFeesSat: '5000000',
        blockWeight: '920000',
        sigopsCost: '4800',
        forkABlocks: '1',
        forkABits: '0x1b04864c',
        forkBBlocks: '2',
        forkBBits: '0x1b04864c',
      },
    },
  ],
  compute(values) {
    const height = readInteger(values, 'blockHeight');
    const fees = readInteger(values, 'totalFeesSat');
    const weight = readInteger(values, 'blockWeight');
    const sigops = readInteger(values, 'sigopsCost');
    const blocksA = readInteger(values, 'forkABlocks');
    const blocksB = readInteger(values, 'forkBBlocks');
    const bitsA = parseHexBitsInput(values.forkABits ?? '');
    const bitsB = parseHexBitsInput(values.forkBBits ?? '');

    const fieldErrors: Record<string, string> = {};
    if (height.error) fieldErrors.blockHeight = height.error;
    if (fees.error) fieldErrors.totalFeesSat = fees.error;
    if (weight.error) fieldErrors.blockWeight = weight.error;
    if (sigops.error) fieldErrors.sigopsCost = sigops.error;
    if (blocksA.error) fieldErrors.forkABlocks = blocksA.error;
    if (blocksB.error) fieldErrors.forkBBlocks = blocksB.error;
    if (bitsA === null) fieldErrors.forkABits = 'Masukkan hex 32-bit yang sah (mis. 0x1d00ffff).';
    if (bitsB === null) fieldErrors.forkBBits = 'Masukkan hex 32-bit yang sah (mis. 0x1c7fffff).';

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Periksa kolom input yang bertanda merah.', fieldErrors);
    }

    const decA = compactBitsToTarget(bitsA!);
    const decB = compactBitsToTarget(bitsB!);
    if (!decA.valid) fieldErrors.forkABits = decA.error ?? 'nBits A tidak valid.';
    if (!decB.valid) fieldErrors.forkBBits = decB.error ?? 'nBits B tidak valid.';
    if (height.value! < 0) fieldErrors.blockHeight = 'Minimal 0.';
    if (fees.value! < 0) fieldErrors.totalFeesSat = 'Tidak boleh negatif.';
    if (weight.value! <= 0) fieldErrors.blockWeight = 'Minimal 1 WU.';
    if (sigops.value! < 0) fieldErrors.sigopsCost = 'Tidak boleh negatif.';
    if (blocksA.value! < 1) fieldErrors.forkABlocks = 'Minimal 1 blok.';
    if (blocksB.value! < 1) fieldErrors.forkBBlocks = 'Minimal 1 blok.';

    if (Object.keys(fieldErrors).length > 0) {
      return emptyResult('Ada nilai di luar batas yang valid.', fieldErrors);
    }

    const subsidy = getBlockSubsidy(height.value!);
    const totalFeesSat = BigInt(fees.value!);
    const maxCoinbaseSat = subsidy.subsidySat + totalFeesSat;
    const unlockHeight = height.value! + COINBASE_MATURITY;
    const weightPct = (weight.value! / MAX_BLOCK_WEIGHT) * 100;
    const weightOk = weight.value! <= MAX_BLOCK_WEIGHT;
    const sigopsOk = sigops.value! <= MAX_BLOCK_SIGOPS_COST;

    const fork = evaluateForkReorg(blocksA.value!, bitsA!, blocksB.value!, bitsB!, 'A');

    const winnerLabel =
      fork.winner === 'TIE'
        ? 'Seri (A tetap)'
        : fork.winner === 'B'
          ? 'Cabang B (Reorg!)'
          : 'Cabang A';

    return {
      headline: [
        {
          label: 'Batas coinbase',
          value: fmtBig(maxCoinbaseSat),
          unit: 'sat',
          hint: `${subsidy.subsidyBtc} BTC subsidi + ${fmt(fees.value!)} sat fee`,
        },
        {
          label: 'Kapasitas weight',
          value: weightPct.toFixed(1),
          unit: '%',
          hint: weightOk ? 'Lolos <= 4.000.000 WU' : 'DITOLAK (bad-blk-weight)',
        },
        {
          label: 'Coinbase cair di',
          value: `#${fmt(unlockHeight)}`,
          unit: '',
          hint: `Maturitas +${COINBASE_MATURITY} blok`,
        },
        {
          label: 'Pemenang rantai',
          value: winnerLabel,
          hint: fork.reorgOccurred
            ? `Putus ${fork.disconnectedCount}, sambung ${fork.connectedCount}`
            : 'Cabang A dipertahankan',
        },
      ],
      highlight: {
        label: 'Status Audit Blok & Keputusan ActivateBestChain',
        value:
          weightOk && sigopsOk
            ? `BLOK LOLOS BATAS KAPASITAS (WEIGHT & SIGOPS) · ${winnerLabel.toUpperCase()}`
            : `BLOK DITOLAK (${!weightOk ? 'bad-blk-weight' : 'bad-blk-sigops'})`,
        hint: fork.summary,
      },
      steps: [
        {
          title: 'Hitung batas maksimal output coinbase (ConnectBlock)',
          formula: 'maxCoinbase = GetBlockSubsidy(height) + sum(txFees)',
          substitution: `${fmtBig(subsidy.subsidySat)} sat + ${fmtBig(totalFeesSat)} sat`,
          result: `${fmtBig(maxCoinbaseSat)} sat`,
          tone: 'good',
        },
        {
          title: 'Cek batas kapasitas konsensus (Weight penuh & SigOps Cost)',
          formula: 'GetBlockWeight <= 4.000.000 WU (ContextualCheckBlock) && SigOpsCost <= 80.000 (ConnectBlock)',
          substitution: `weight = ${fmt(weight.value!)} WU, sigops = ${fmt(sigops.value!)}`,
          result:
            weightOk && sigopsOk
              ? 'LOLOS Batas Konsensus'
              : `GAGAL (${!weightOk ? 'bad-blk-weight' : 'bad-blk-sigops'})`,
          tone: weightOk && sigopsOk ? 'good' : 'warn',
        },
        {
          title: 'Hitung maturitas UTXO coinbase (COINBASE_MATURITY)',
          formula: 'unlockHeight = coinbaseBlockHeight + 100',
          substitution: `${fmt(height.value!)} + 100`,
          result: `Mulai boleh dibelanjakan di blok #${fmt(unlockHeight)}`,
        },
        {
          title: 'Bandingkan akumulasi nChainWork Cabang A vs Cabang B',
          formula: 'work = floor((2^256 - 1 - target) / (target + 1)) + 1',
          substitution: `A: ${blocksA.value!} × ${fmtBig(fork.workPerBlockA)} · B: ${blocksB.value!} × ${fmtBig(fork.workPerBlockB)}`,
          result: `Total A = ${fmtBig(fork.totalWorkA)} vs B = ${fmtBig(fork.totalWorkB)} -> ${winnerLabel}`,
          tone: fork.reorgOccurred ? 'warn' : 'good',
        },
      ],
      details: [
        `Tinggi #${fmt(height.value!)}: halving ke-${subsidy.halvings}, subsidi = ${subsidy.subsidyBtc} BTC (${fmtBig(subsidy.subsidySat)} sat).`,
        `Total fee = ${fmt(fees.value!)} sat -> batas coinbase = ${fmtBig(maxCoinbaseSat)} sat.`,
        `Weight = ${fmt(weight.value!)} / ${fmt(MAX_BLOCK_WEIGHT)} WU (${weightOk ? 'SAH' : 'MELEBIHI BATAS'}).`,
        `SigOps = ${fmt(sigops.value!)} / ${fmt(MAX_BLOCK_SIGOPS_COST)} (${sigopsOk ? 'SAH' : 'MELEBIHI BATAS'}).`,
        `nChainWork Cabang A = ${fmtBig(fork.totalWorkA)} · Cabang B = ${fmtBig(fork.totalWorkB)}.`,
      ],
      note: 'Bitcoin Core tidak pernah memilih cabang hanya dari banyaknya jumlah blok. Rantai dengan total akumulasi PoW (nChainWork) terbesar selalu menang meski jumlah bloknya lebih sedikit.',
    };
  },
};
