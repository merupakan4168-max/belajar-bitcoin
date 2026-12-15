// Real Bitcoin Core mempool, CFeeRate, BIP 125 RBF, and CPFP ancestor-package calculations
// References: src/policy/feerate.cpp, src/policy/rbf.cpp, src/txmempool.cpp, src/node/miner.cpp

export const MAX_BLOCK_WEIGHT = 4_000_000;
export const MAX_BLOCK_VBYTES = MAX_BLOCK_WEIGHT / 4; // 1.000.000 vB
export const WITNESS_SCALE_FACTOR = 4;
export const DEFAULT_MIN_RELAY_FEE_PER_KVB = 1_000; // 1 sat/vB = 1000 sat/kvB
export const DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB = 1_000; // 1 sat/vB
export const MAX_BIP125_REPLACEMENT_CANDIDATES = 100;
export const RBF_MAX_SEQUENCE = 0xfffffffd; // BIP 125 opt-in threshold (< 0xfffffffe)
export const SEQUENCE_FINAL = 0xffffffff;

export interface MempoolTxItem {
  id: string;
  label: string;
  vBytes: number;
  feeSat: number;
  parentId?: string;
  signalsRbf: boolean;
  note?: string;
}

export interface EvaluatedMempoolPackageTx extends MempoolTxItem {
  weightUnits: number;
  ownFeeRate: number;
  ancestorFeeSat: number;
  ancestorVBytes: number;
  ancestorFeeRate: number;
  includedInBlock: boolean;
  reason: string;
}

export interface BlockAssemblyResult {
  blockCapacityVBytes: number;
  usedVBytes: number;
  usedWeightUnits: number;
  utilizationPercent: number;
  totalFeesSat: number;
  clearingFeeRateSatPerVb: number;
  includedCount: number;
  waitingCount: number;
  transactions: EvaluatedMempoolPackageTx[];
}

export interface Bip125RuleCheck {
  ruleNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  passed: boolean;
  detail: string;
}

export interface Bip125Evaluation {
  accepted: boolean;
  originalFeeRate: number;
  evictedTotalFeeSat: number;
  evictedTotalVBytes: number;
  replacementFeeRate: number;
  incrementalFeeRequiredSat: number;
  minAbsoluteFeeSat: number;
  minFeeRateRequiredSatPerVb: number;
  rules: Bip125RuleCheck[];
}

export interface CpfpEvaluation {
  parentFeeRate: number;
  childFeeRate: number;
  packageFeeSat: number;
  packageVBytes: number;
  effectiveFeeRate: number;
  rescuedParent: boolean;
  minChildFeeNeededSat: number;
  feeShortfallSat: number;
}

/**
 * Mirrors CFeeRate::GetFee(size) in Bitcoin Core (src/policy/feerate.cpp):
 * rounds up so tiny transactions never pay 0 sat when rate > 0.
 */
export function computeFeeFromRatePerKvb(
  vBytes: number,
  feeRateSatPerKvb: number
): number {
  if (vBytes <= 0 || feeRateSatPerKvb <= 0) return 0;
  return Math.ceil((vBytes * feeRateSatPerKvb) / 1000);
}

export function computeVirtualSize(weightUnits: number): number {
  return Math.ceil(Math.max(0, weightUnits) / WITNESS_SCALE_FACTOR);
}

export function computeFeeRate(feeSat: number, vBytes: number): number {
  if (vBytes <= 0) return 0;
  return feeSat / vBytes;
}

/**
 * Simulates Bitcoin Core's BlockAssembler::addPackageTxs() using ancestor fee-rate scoring:
 * - A child transaction boosts an unconfirmed low-fee parent if paying together raises
 *   ancestorFee / ancestorVBytes above competing standalone transactions (CPFP).
 */
export function assembleMempoolBlock(
  items: MempoolTxItem[],
  blockCapacityVBytes: number
): BlockAssemblyResult {
  const byId = new Map<string, MempoolTxItem>(items.map((tx) => [tx.id, tx]));

  const getAncestors = (tx: MempoolTxItem): MempoolTxItem[] => {
    const chain: MempoolTxItem[] = [];
    const seen = new Set<string>();
    let current: MempoolTxItem | undefined = tx;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      chain.unshift(current);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return chain;
  };

  // Evaluate static ancestor totals for each entry
  const enriched = items.map((tx) => {
    const chain = getAncestors(tx);
    const ancestorFeeSat = chain.reduce((sum, item) => sum + item.feeSat, 0);
    const ancestorVBytes = chain.reduce((sum, item) => sum + item.vBytes, 0);
    return {
      ...tx,
      weightUnits: tx.vBytes * WITNESS_SCALE_FACTOR,
      ownFeeRate: computeFeeRate(tx.feeSat, tx.vBytes),
      ancestorFeeSat,
      ancestorVBytes,
      ancestorFeeRate: computeFeeRate(ancestorFeeSat, ancestorVBytes),
    };
  });

  const includedIds = new Set<string>();
  let usedVBytes = 0;
  let totalFeesSat = 0;

  // Iteratively select the remaining package with highest dynamic ancestor score
  const maxSteps = enriched.length + 1;
  for (let step = 0; step < maxSteps; step++) {
    let bestCandidate: {
      txId: string;
      neededChain: MempoolTxItem[];
      packageFeeSat: number;
      packageVBytes: number;
      score: number;
    } | null = null;

    for (const tx of items) {
      if (includedIds.has(tx.id)) continue;
      const neededChain = getAncestors(tx).filter((anc) => !includedIds.has(anc.id));
      const packageVBytes = neededChain.reduce((sum, item) => sum + item.vBytes, 0);
      if (usedVBytes + packageVBytes > blockCapacityVBytes) continue;

      const packageFeeSat = neededChain.reduce((sum, item) => sum + item.feeSat, 0);
      const score = computeFeeRate(packageFeeSat, packageVBytes);
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          txId: tx.id,
          neededChain,
          packageFeeSat,
          packageVBytes,
          score,
        };
      }
    }

    if (!bestCandidate) break;

    for (const item of bestCandidate.neededChain) {
      if (!includedIds.has(item.id)) {
        includedIds.add(item.id);
        usedVBytes += item.vBytes;
        totalFeesSat += item.feeSat;
      }
    }
  }

  const includedTxs = enriched.filter((tx) => includedIds.has(tx.id));
  const clearingFeeRateSatPerVb =
    includedTxs.length > 0
      ? Math.min(...includedTxs.map((tx) => Math.max(tx.ownFeeRate, tx.ancestorFeeRate)))
      : 0;

  const transactions: EvaluatedMempoolPackageTx[] = enriched
    .map((tx) => {
      const includedInBlock = includedIds.has(tx.id);
      const isBoostedParent =
        includedInBlock &&
        enriched.some(
          (child) =>
            child.parentId === tx.id &&
            includedIds.has(child.id) &&
            child.ancestorFeeRate > tx.ownFeeRate
        );

      let reason = 'Menunggu di mempool (fee rate kalah prioritas blok ini).';
      if (includedInBlock) {
        reason = isBoostedParent
          ? 'Masuk blok berkat dorongan paket CPFP dari transaksi child.'
          : tx.parentId
            ? 'Masuk blok bersama transaksi parent sebagai satu paket.'
            : 'Masuk blok karena fee rate memenuhi batas minimum blok.';
      } else if (tx.vBytes > blockCapacityVBytes) {
        reason = 'Ukuran transaksi melebihi sisa kapasitas blok.';
      }

      return {
        ...tx,
        includedInBlock,
        reason,
      };
    })
    .sort((a, b) => {
      if (a.includedInBlock !== b.includedInBlock) return a.includedInBlock ? -1 : 1;
      return b.ancestorFeeRate - a.ancestorFeeRate;
    });

  const usedWeightUnits = usedVBytes * WITNESS_SCALE_FACTOR;
  const utilizationPercent =
    blockCapacityVBytes > 0 ? (usedVBytes / blockCapacityVBytes) * 100 : 0;

  return {
    blockCapacityVBytes,
    usedVBytes,
    usedWeightUnits,
    utilizationPercent,
    totalFeesSat,
    clearingFeeRateSatPerVb,
    includedCount: includedTxs.length,
    waitingCount: transactions.length - includedTxs.length,
    transactions,
  };
}

/**
 * Evaluates all 5 BIP 125 Opt-In Replace-By-Fee rules as implemented in Bitcoin Core (src/policy/rbf.cpp).
 */
export function evaluateBip125Rbf(params: {
  originalVBytes: number;
  originalFeeSat: number;
  originalSequence: number;
  evictedChildCount: number;
  evictedChildFeeSat: number;
  evictedChildVBytes: number;
  addsUnconfirmedInput: boolean;
  replacementVBytes: number;
  replacementFeeSat: number;
  incrementalRelayFeePerKvb?: number;
}): Bip125Evaluation {
  const incrementalPerKvb =
    params.incrementalRelayFeePerKvb ?? DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB;
  const evictedTotalFeeSat = params.originalFeeSat + params.evictedChildFeeSat;
  const evictedTotalVBytes = params.originalVBytes + params.evictedChildVBytes;
  const evictedCount = 1 + params.evictedChildCount;

  const originalFeeRate = computeFeeRate(params.originalFeeSat, params.originalVBytes);
  const replacementFeeRate = computeFeeRate(params.replacementFeeSat, params.replacementVBytes);

  const incrementalFeeRequiredSat = computeFeeFromRatePerKvb(
    params.replacementVBytes,
    incrementalPerKvb
  );

  // Rule 3 requires >= sum of all evicted fees; Rule 4 requires extra >= incremental relay fee for replacement size;
  // plus Bitcoin Core's PaysForRBF requires replacement feerate > max conflicting feerate.
  const minAbsoluteFeeSat = evictedTotalFeeSat + incrementalFeeRequiredSat;
  const minFeeRateRequiredSatPerVb = originalFeeRate;

  const rule1 = params.originalSequence <= RBF_MAX_SEQUENCE;
  const rule2 = !params.addsUnconfirmedInput;
  const rule3 =
    params.replacementFeeSat >= evictedTotalFeeSat &&
    replacementFeeRate > originalFeeRate;
  const rule4 = params.replacementFeeSat >= minAbsoluteFeeSat;
  const rule5 = evictedCount <= MAX_BIP125_REPLACEMENT_CANDIDATES;

  const rules: Bip125RuleCheck[] = [
    {
      ruleNumber: 1,
      title: 'Aturan 1 — Sinyal Opt-In (nSequence)',
      passed: rule1,
      detail: rule1
        ? `nSequence = 0x${params.originalSequence.toString(16)} (≤ 0xfffffffd), transaksi awal mengizinkan RBF.`
        : `nSequence = 0x${params.originalSequence.toString(16)} (> 0xfffffffd), transaksi ditandai final oleh pengirim.`,
    },
    {
      ruleNumber: 2,
      title: 'Aturan 2 — Tidak Menambah Input Unconfirmed Baru',
      passed: rule2,
      detail: rule2
        ? 'Transaksi pengganti hanya memakai UTXO terkonfirmasi atau input yang sudah ada sebelumnya.'
        : 'Ditolak: transaksi pengganti membelanjakan output unconfirmed baru yang bukan bagian dari paket awal.',
    },
    {
      ruleNumber: 3,
      title: 'Aturan 3 — Bayar Lebih Tinggi dari Semua Transaksi yang Diganti',
      passed: rule3,
      detail: rule3
        ? `Fee baru (${params.replacementFeeSat} sat · ${replacementFeeRate.toFixed(2)} sat/vB) melampaui total fee diganti (${evictedTotalFeeSat} sat · ${originalFeeRate.toFixed(2)} sat/vB).`
        : `Harus membayar ≥ ${evictedTotalFeeSat} sat dan fee rate > ${originalFeeRate.toFixed(2)} sat/vB.`,
    },
    {
      ruleNumber: 4,
      title: 'Aturan 4 — Tambahan Fee Menutup Bandwidth Relay (Incremental Fee)',
      passed: rule4,
      detail: rule4
        ? `Selisih +${params.replacementFeeSat - evictedTotalFeeSat} sat memenuhi minimal +${incrementalFeeRequiredSat} sat (${incrementalPerKvb / 1000} sat/vB × ${params.replacementVBytes} vB).`
        : `Kurang ${minAbsoluteFeeSat - params.replacementFeeSat} sat. Minimal total fee = ${evictedTotalFeeSat} + ${incrementalFeeRequiredSat} = ${minAbsoluteFeeSat} sat.`,
    },
    {
      ruleNumber: 5,
      title: 'Aturan 5 — Batas Maksimum 100 Transaksi Tergusur',
      passed: rule5,
      detail: rule5
        ? `Total transaksi yang digusur = ${evictedCount} (≤ ${MAX_BIP125_REPLACEMENT_CANDIDATES}).`
        : `Melebihi batas ${MAX_BIP125_REPLACEMENT_CANDIDATES} transaksi (${evictedCount} digusur) untuk mencegah serangan DoS mempool.`,
    },
  ];

  return {
    accepted: rule1 && rule2 && rule3 && rule4 && rule5,
    originalFeeRate,
    evictedTotalFeeSat,
    evictedTotalVBytes,
    replacementFeeRate,
    incrementalFeeRequiredSat,
    minAbsoluteFeeSat,
    minFeeRateRequiredSatPerVb,
    rules,
  };
}

/**
 * Evaluates Child-Pays-For-Parent (CPFP) ancestor package feerate.
 */
export function evaluateCpfpPackage(params: {
  parentVBytes: number;
  parentFeeSat: number;
  childVBytes: number;
  childFeeSat: number;
  targetMempoolCutoffSatPerVb: number;
}): CpfpEvaluation {
  const parentFeeRate = computeFeeRate(params.parentFeeSat, params.parentVBytes);
  const childFeeRate = computeFeeRate(params.childFeeSat, params.childVBytes);
  const packageFeeSat = params.parentFeeSat + params.childFeeSat;
  const packageVBytes = params.parentVBytes + params.childVBytes;
  const effectiveFeeRate = computeFeeRate(packageFeeSat, packageVBytes);
  const rescuedParent = effectiveFeeRate >= params.targetMempoolCutoffSatPerVb;

  const targetTotalFeeSat = Math.ceil(params.targetMempoolCutoffSatPerVb * packageVBytes);
  const minChildFeeNeededSat = Math.max(0, targetTotalFeeSat - params.parentFeeSat);
  const feeShortfallSat = Math.max(0, minChildFeeNeededSat - params.childFeeSat);

  return {
    parentFeeRate,
    childFeeRate,
    packageFeeSat,
    packageVBytes,
    effectiveFeeRate,
    rescuedParent,
    minChildFeeNeededSat,
    feeShortfallSat,
  };
}
