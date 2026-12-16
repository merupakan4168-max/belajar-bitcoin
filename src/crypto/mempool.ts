// Educational model of mempool policy (CFeeRate, BIP 125 RBF, CPFP ancestor packages).
// IMPORTANT: mempool acceptance is NODE POLICY, not consensus. Different nodes can use
// different settings (opt-in RBF vs full-RBF, relay fees, descendant limits). This file
// models one configurable policy; it is not a Bitcoin Core mempool replica.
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
  /** Single-parent convenience (legacy shape). */
  parentId?: string;
  /** Multiple unconfirmed parents (a tx can spend several unconfirmed outputs). */
  parentIds?: string[];
  signalsRbf: boolean;
  note?: string;
}

/** Effective parent ids of a mempool item (parentIds wins when present). */
export function mempoolParentIds(tx: MempoolTxItem): string[] {
  if (tx.parentIds && tx.parentIds.length > 0) return [...tx.parentIds];
  return tx.parentId ? [tx.parentId] : [];
}

/** All ancestors of `txId` present in `items`, parents before children, de-duplicated. */
export function getMempoolAncestors(items: MempoolTxItem[], txId: string): MempoolTxItem[] {
  const byId = new Map(items.map((tx) => [tx.id, tx]));
  const out: MempoolTxItem[] = [];
  const seen = new Set<string>();
  const visit = (id: string, stack: Set<string>) => {
    if (seen.has(id) || stack.has(id)) return;
    const tx = byId.get(id);
    if (!tx) return;
    stack.add(id);
    for (const pid of mempoolParentIds(tx)) visit(pid, stack);
    stack.delete(id);
    seen.add(id);
    out.push(tx);
  };
  // Visit parents first, then the tx itself, by expanding from the target.
  const target = byId.get(txId);
  if (target) {
    for (const pid of mempoolParentIds(target)) visit(pid, new Set<string>());
    if (!seen.has(txId)) out.push(target);
  }
  return out;
}

/** All descendants of `txId` present in `items` (children, grandchildren, ...). */
export function getMempoolDescendants(items: MempoolTxItem[], txId: string): MempoolTxItem[] {
  const childrenOf = new Map<string, MempoolTxItem[]>();
  for (const tx of items) {
    for (const pid of mempoolParentIds(tx)) {
      const arr = childrenOf.get(pid) ?? [];
      arr.push(tx);
      childrenOf.set(pid, arr);
    }
  }
  const out: MempoolTxItem[] = [];
  const seen = new Set<string>([txId]);
  const queue: string[] = [txId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const child of childrenOf.get(cur) ?? []) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      out.push(child);
      queue.push(child.id);
    }
  }
  return out;
}

export interface DescendantLimitEvaluation {
  txId: string;
  descendantCount: number;
  maxDescendants: number;
  withinLimit: boolean;
}

/** Educational descendant-limit check (Core default mempool limit is 25). */
export function evaluateDescendantLimit(
  items: MempoolTxItem[],
  txId: string,
  maxDescendants: number
): DescendantLimitEvaluation {
  const descendantCount = getMempoolDescendants(items, txId).length;
  return { txId, descendantCount, maxDescendants, withinLimit: descendantCount <= maxDescendants };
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
  /** Educational policy assumptions used for this assembly. */
  policyNote: string;
}

export interface Bip125RuleCheck {
  ruleNumber: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  passed: boolean;
  detail: string;
}

/**
 * Which replacement policy the (simulated) node applies:
 * - 'opt-in': replacement allowed only when the original signals RBF (BIP 125).
 * - 'full-rbf': signal not required; the node's other fee rules still apply.
 * This is mempool POLICY configuration, never a consensus rule.
 */
export type MempoolRbfMode = 'opt-in' | 'full-rbf';

export interface Bip125Evaluation {
  accepted: boolean;
  /** Policy mode that was evaluated. */
  mode: MempoolRbfMode;
  /** Human-readable policy assumption shown in the UI. */
  policyLabel: string;
  signalingRequired: boolean;
  signalingPassed: boolean;
  originalFeeRate: number;
  evictedTotalFeeSat: number;
  evictedTotalVBytes: number;
  /** Original + evicted children + evicted descendants. */
  evictedTotalCount: number;
  evictedDescendantCount: number;
  replacementFeeRate: number;
  incrementalFeeRequiredSat: number;
  minAbsoluteFeeSat: number;
  minFeeRateRequiredSatPerVb: number;
  minRelayFeePerKvb: number;
  replacementMeetsMinRelayFee: boolean;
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
export interface AssembleMempoolOptions {
  /** Skip packages whose ancestor package is larger than this (educational limit). */
  maxAncestors?: number;
  /** Skip packages touching a tx with more descendants than this (educational limit). */
  maxDescendants?: number;
}

export function assembleMempoolBlock(
  items: MempoolTxItem[],
  blockCapacityVBytes: number,
  options?: AssembleMempoolOptions
): BlockAssemblyResult {
  const getAncestors = (tx: MempoolTxItem): MempoolTxItem[] => getMempoolAncestors(items, tx.id);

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
      if (options?.maxAncestors !== undefined && neededChain.length > options.maxAncestors) continue;
      if (
        options?.maxDescendants !== undefined &&
        neededChain.some(
          (anc) => getMempoolDescendants(items, anc.id).length > options.maxDescendants!
        )
      )
        continue;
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
            mempoolParentIds(child).includes(tx.id) &&
            includedIds.has(child.id) &&
            child.ancestorFeeRate > tx.ownFeeRate
        );

      let reason = 'Menunggu di mempool (fee rate kalah prioritas blok ini).';
      if (includedInBlock) {
        reason = isBoostedParent
          ? 'Masuk blok berkat dorongan paket CPFP dari transaksi child.'
          : mempoolParentIds(tx).length > 0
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
    policyNote:
      'Model kebijakan edukasi (bukan konsensus): skor paket = total fee paket ÷ total vByte paket; ' +
      (options?.maxAncestors !== undefined || options?.maxDescendants !== undefined
        ? `batas paket yang dipakai: maks ${options.maxAncestors ?? '∞'} ancestor, maks ${options.maxDescendants ?? '∞'} descendant. `
        : 'tanpa batas ancestor/descendant. ') +
      'Node lain dapat memakai kebijakan berbeda (mis. batas turunan 25 di Bitcoin Core secara default).',
  };
}

/**
 * Evaluates a configurable mempool replacement policy.
 *
 * Default mode 'opt-in' applies the 5 BIP 125 rules. Mode 'full-rbf' drops only the
 * signaling requirement (Rule 1); the fee/incremental/min-relay rules of the chosen
 * policy still apply. Either way this is mempool POLICY of one simulated node —
 * a block containing the replacement is judged by consensus rules (Modul 10),
 * and other nodes may refuse to relay/replace under their own settings.
 */
export function evaluateBip125Rbf(params: {
  originalVBytes: number;
  originalFeeSat: number;
  originalSequence: number;
  evictedChildCount: number;
  evictedChildFeeSat: number;
  evictedChildVBytes: number;
  /** Descendants that would also be evicted together with the conflict. */
  evictedDescendantCount?: number;
  evictedDescendantFeeSat?: number;
  evictedDescendantVBytes?: number;
  addsUnconfirmedInput: boolean;
  replacementVBytes: number;
  replacementFeeSat: number;
  incrementalRelayFeePerKvb?: number;
  /** Minimum relay fee of the simulated node (sat/kvB). Default 1000 = 1 sat/vB. */
  minRelayFeePerKvb?: number;
  /** Replacement policy of the simulated node. Default 'opt-in'. */
  mode?: MempoolRbfMode;
  /** Max number of transactions a replacement may evict. Default 100. */
  maxEvictedTransactions?: number;
  /** Label of the policy assumption, shown to the user. */
  policyLabel?: string;
}): Bip125Evaluation {
  const mode: MempoolRbfMode = params.mode ?? 'opt-in';
  const signalingRequired = mode === 'opt-in';
  const policyLabel =
    params.policyLabel ??
    (mode === 'full-rbf'
      ? 'Kebijakan simulasi node: Full-RBF (sinyal tidak disyaratkan)'
      : 'Kebijakan simulasi node: Opt-in RBF BIP 125');
  const incrementalPerKvb =
    params.incrementalRelayFeePerKvb ?? DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB;
  const minRelayFeePerKvb = params.minRelayFeePerKvb ?? DEFAULT_MIN_RELAY_FEE_PER_KVB;
  const maxEvicted = params.maxEvictedTransactions ?? MAX_BIP125_REPLACEMENT_CANDIDATES;
  const descendantCount = Math.max(0, params.evictedDescendantCount ?? 0);
  const descendantFee = Math.max(0, params.evictedDescendantFeeSat ?? 0);
  const descendantVBytes = Math.max(0, params.evictedDescendantVBytes ?? 0);

  const evictedTotalFeeSat = params.originalFeeSat + params.evictedChildFeeSat + descendantFee;
  const evictedTotalVBytes = params.originalVBytes + params.evictedChildVBytes + descendantVBytes;
  const evictedTotalCount = 1 + params.evictedChildCount + descendantCount;

  const originalFeeRate = computeFeeRate(params.originalFeeSat, params.originalVBytes);
  const replacementFeeRate = computeFeeRate(params.replacementFeeSat, params.replacementVBytes);

  const incrementalFeeRequiredSat = computeFeeFromRatePerKvb(
    params.replacementVBytes,
    incrementalPerKvb
  );

  // The replacement must outpay the whole evicted package, not just the original tx.
  const minAbsoluteFeeSat = evictedTotalFeeSat + incrementalFeeRequiredSat;
  const evictedPackageRate = computeFeeRate(evictedTotalFeeSat, evictedTotalVBytes);
  const minFeeRateRequiredSatPerVb = Math.max(originalFeeRate, evictedPackageRate);
  const replacementMeetsMinRelayFee = replacementFeeRate >= minRelayFeePerKvb / 1000;

  const signalingPassed = params.originalSequence <= RBF_MAX_SEQUENCE;
  const rule1 = mode === 'full-rbf' ? true : signalingPassed;
  const rule2 = !params.addsUnconfirmedInput;
  const rule3 =
    params.replacementFeeSat >= evictedTotalFeeSat &&
    replacementFeeRate > minFeeRateRequiredSatPerVb ||
    (params.replacementFeeSat >= evictedTotalFeeSat &&
      evictedTotalCount === 1 &&
      replacementFeeRate > originalFeeRate);
  const rule4 = params.replacementFeeSat >= minAbsoluteFeeSat;
  const rule5 = evictedTotalCount <= maxEvicted;
  const rule6 = replacementMeetsMinRelayFee;

  const rules: Bip125RuleCheck[] = [
    {
      ruleNumber: 1,
      title: signalingRequired
        ? 'Aturan 1 — Sinyal Opt-In (nSequence)'
        : 'Aturan 1 — Sinyal Tidak Disyaratkan (Full-RBF)',
      passed: rule1,
      detail: signalingRequired
        ? signalingPassed
          ? `nSequence = 0x${params.originalSequence.toString(16)} (≤ 0xfffffffd), transaksi awal mengizinkan RBF.`
          : `nSequence = 0x${params.originalSequence.toString(16)} (> 0xfffffffd), transaksi ditandai final oleh pengirim.`
        : `Mode Full-RBF pada node yang disimulasikan: transaksi boleh diganti walau tanpa sinyal opt-in (nSequence = 0x${params.originalSequence.toString(16)}). Ini pilihan kebijakan node, bukan aturan konsensus; aturan fee di bawah tetap harus lolos.`,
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
      title: 'Aturan 3 — Bayar Lebih Tinggi dari Semua Transaksi yang Digusur',
      passed: rule3,
      detail: rule3
        ? `Fee baru (${params.replacementFeeSat} sat · ${replacementFeeRate.toFixed(2)} sat/vB) melampaui total fee yang digusur (${evictedTotalFeeSat} sat, termasuk ${descendantCount} descendant) dan fee rate paket tergusur (${minFeeRateRequiredSatPerVb.toFixed(2)} sat/vB).`
        : `Harus membayar ≥ ${evictedTotalFeeSat} sat (termasuk ${descendantCount} descendant) dan fee rate > ${minFeeRateRequiredSatPerVb.toFixed(2)} sat/vB.`,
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
      title: 'Aturan 5 — Batas Jumlah Transaksi Tergusur',
      passed: rule5,
      detail: rule5
        ? `Total transaksi yang digusur = ${evictedTotalCount} (1 konflik + ${params.evictedChildCount} child + ${descendantCount} descendant; ≤ ${maxEvicted}).`
        : `Melebihi batas ${maxEvicted} transaksi (${evictedTotalCount} digusur) untuk mencegah serangan DoS mempool.`,
    },
    {
      ruleNumber: 6,
      title: 'Aturan 6 — Memenuhi Minimum Relay Fee Node',
      passed: rule6,
      detail: rule6
        ? `Fee rate pengganti ${replacementFeeRate.toFixed(2)} sat/vB ≥ minimum relay ${minRelayFeePerKvb / 1000} sat/vB dari kebijakan yang dipilih.`
        : `Fee rate pengganti ${replacementFeeRate.toFixed(2)} sat/vB < minimum relay ${minRelayFeePerKvb / 1000} sat/vB. Naikkan fee atau pilih kebijakan node lain.`,
    },
  ];

  return {
    accepted: rule1 && rule2 && rule3 && rule4 && rule5 && rule6,
    mode,
    policyLabel,
    signalingRequired,
    signalingPassed,
    originalFeeRate,
    evictedTotalFeeSat,
    evictedTotalVBytes,
    evictedTotalCount,
    evictedDescendantCount: descendantCount,
    replacementFeeRate,
    incrementalFeeRequiredSat,
    minAbsoluteFeeSat,
    minFeeRateRequiredSatPerVb,
    minRelayFeePerKvb,
    replacementMeetsMinRelayFee,
    rules,
  };
}

export interface CpfpPackageItem {
  vBytes: number;
  feeSat: number;
  label?: string;
}

export interface CpfpMultiEvaluation extends CpfpEvaluation {
  parentCount: number;
  childCount: number;
  parentFeeRates: number[];
  childFeeRates: number[];
  /** Aggregate fee rate of all parents (before any child helps). */
  parentsFeeRate: number;
  /** Aggregate fee rate of all children. */
  childrenFeeRate: number;
  /** Minimum extra fee the children together must add to reach the target. */
  minAdditionalFeeFromChildrenSat: number;
  rescuedPackage: boolean;
}

/**
 * Evaluates a CPFP package with one or more unconfirmed parents and one or more
 * children. The package score is always total fee ÷ total vBytes of the WHOLE
 * package — never a single parent's own rate.
 */
export function evaluateCpfpPackageMulti(params: {
  parents: CpfpPackageItem[];
  children: CpfpPackageItem[];
  targetMempoolCutoffSatPerVb: number;
}): CpfpMultiEvaluation {
  const parents = params.parents.filter((t) => t.vBytes > 0);
  const children = params.children.filter((t) => t.vBytes > 0);
  const parentFeeSat = parents.reduce((sum, t) => sum + Math.max(0, t.feeSat), 0);
  const parentVBytes = parents.reduce((sum, t) => sum + Math.max(0, t.vBytes), 0);
  const childFeeSat = children.reduce((sum, t) => sum + Math.max(0, t.feeSat), 0);
  const childVBytes = children.reduce((sum, t) => sum + Math.max(0, t.vBytes), 0);

  const packageFeeSat = parentFeeSat + childFeeSat;
  const packageVBytes = parentVBytes + childVBytes;
  const effectiveFeeRate = computeFeeRate(packageFeeSat, packageVBytes);
  const rescuedPackage = effectiveFeeRate >= params.targetMempoolCutoffSatPerVb;

  const targetTotalFeeSat = Math.ceil(params.targetMempoolCutoffSatPerVb * packageVBytes);
  const minAdditionalFeeFromChildrenSat = Math.max(0, targetTotalFeeSat - parentFeeSat);
  const feeShortfallSat = Math.max(0, minAdditionalFeeFromChildrenSat - childFeeSat);

  return {
    parentFeeRate: computeFeeRate(parentFeeSat, parentVBytes),
    childFeeRate: computeFeeRate(childFeeSat, childVBytes),
    packageFeeSat,
    packageVBytes,
    effectiveFeeRate,
    rescuedParent: rescuedPackage,
    minChildFeeNeededSat: minAdditionalFeeFromChildrenSat,
    feeShortfallSat,
    parentCount: parents.length,
    childCount: children.length,
    parentFeeRates: parents.map((t) => computeFeeRate(t.feeSat, t.vBytes)),
    childFeeRates: children.map((t) => computeFeeRate(t.feeSat, t.vBytes)),
    parentsFeeRate: computeFeeRate(parentFeeSat, parentVBytes),
    childrenFeeRate: computeFeeRate(childFeeSat, childVBytes),
    minAdditionalFeeFromChildrenSat,
    rescuedPackage,
  };
}

/**
 * Evaluates Child-Pays-For-Parent (CPFP) ancestor package feerate (1 parent + 1 child).
 * Prefer evaluateCpfpPackageMulti for packages with several parents/children.
 */
export function evaluateCpfpPackage(params: {
  parentVBytes: number;
  parentFeeSat: number;
  childVBytes: number;
  childFeeSat: number;
  targetMempoolCutoffSatPerVb: number;
}): CpfpEvaluation {
  const multi = evaluateCpfpPackageMulti({
    parents: [{ vBytes: params.parentVBytes, feeSat: params.parentFeeSat }],
    children: [{ vBytes: params.childVBytes, feeSat: params.childFeeSat }],
    targetMempoolCutoffSatPerVb: params.targetMempoolCutoffSatPerVb,
  });
  return {
    parentFeeRate: multi.parentFeeRate,
    childFeeRate: multi.childFeeRate,
    packageFeeSat: multi.packageFeeSat,
    packageVBytes: multi.packageVBytes,
    effectiveFeeRate: multi.effectiveFeeRate,
    rescuedParent: multi.rescuedParent,
    minChildFeeNeededSat: multi.minChildFeeNeededSat,
    feeShortfallSat: multi.feeShortfallSat,
  };
}
