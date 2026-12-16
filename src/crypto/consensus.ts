// Educational model of the three block-validation layers, mirroring Bitcoin Core's
// CheckBlock (structural), ContextualCheckBlock (contextual), and ConnectBlock (state).
// IMPORTANT LIMIT: unless a real `headerInput` / `txidsDisplayHex` is supplied, several
// checks are driven by BOOLEAN FIXTURES from the caller (e.g. headerPowValid). A fixture
// pass is a simulation input, NOT protocol proof; such checks are labelled
// evidence='fixture-boolean' in the report, and `consensusValidated` is always false.
// References: src/validation.cpp, src/consensus/merkle.cpp, src/chain.cpp, src/pow.cpp

import { bytesToHex, hexToBytes, reverseHexBytes, sha256dFast } from './hash';
import {
  compactBitsToTarget,
  evaluateBlockHeaderPow,
  getBlockSubsidy,
  type BlockHeaderInput,
} from './pow';

export const MAX_BLOCK_WEIGHT = 4_000_000;
export const MAX_BLOCK_SIGOPS_COST = 80_000;
export const COINBASE_MATURITY = 100;
export const MAX_FUTURE_BLOCK_TIME_SEC = 2 * 60 * 60; // 7.200 detik

export interface MerkleRootResult {
  merkleRootHex: string; // Big-endian display hex
  mutated: boolean;
  levels: string[][];
}

/**
 * Mirrors BlockMerkleRoot in Bitcoin Core (src/consensus/merkle.cpp).
 * Detects duplicate adjacent hashes at any level (CVE-2012-2459 protection).
 */
export function computeBlockMerkleRoot(txidsDisplayHex: string[]): MerkleRootResult {
  if (txidsDisplayHex.length === 0) {
    return {
      merkleRootHex: '0'.repeat(64),
      mutated: false,
      levels: [],
    };
  }

  let currentLevel = txidsDisplayHex.map((txid) => {
    const clean = txid.trim().toLowerCase();
    const res = hexToBytes(reverseHexBytes(clean));
    return res.bytes && res.bytes.length === 32 ? res.bytes : new Uint8Array(32);
  });

  const levels: string[][] = [
    currentLevel.map((b) => reverseHexBytes(bytesToHex(b))),
  ];
  let mutated = false;

  while (currentLevel.length > 1) {
    // Check adjacent duplicates before duplicating odd tail (CVE-2012-2459)
    for (let i = 0; i + 1 < currentLevel.length; i += 2) {
      if (bytesToHex(currentLevel[i]) === bytesToHex(currentLevel[i + 1])) {
        mutated = true;
      }
    }

    const nextLevel: Uint8Array[] = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : currentLevel[i];
      const combined = new Uint8Array(64);
      combined.set(left, 0);
      combined.set(right, 32);
      const hashed = sha256dFast(combined);
      nextLevel.push(hashed.digestBytes);
    }

    currentLevel = nextLevel;
    levels.push(currentLevel.map((b) => reverseHexBytes(bytesToHex(b))));
  }

  return {
    merkleRootHex: reverseHexBytes(bytesToHex(currentLevel[0])),
    mutated,
    levels,
  };
}

/**
 * Mirrors CScript() << nHeight (BIP 34) in Bitcoin Core.
 */
export function encodeBip34HeightHex(height: number): string {
  if (height === 0) return '00';
  let val = Math.floor(height);
  const bytes: number[] = [];
  while (val > 0) {
    bytes.push(val & 0xff);
    val = Math.floor(val / 256);
  }
  if ((bytes[bytes.length - 1] & 0x80) !== 0) {
    bytes.push(0x00);
  }
  const pushLen = bytes.length.toString(16).padStart(2, '0');
  return pushLen + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface SimulatedBlockValidationInput {
  height: number;
  headerPowValid: boolean;
  blockWeight: number;
  sigopsCost: number;
  txCount: number;
  hasCoinbaseFirst: boolean;
  hasExtraCoinbase: boolean;
  duplicateTxidInBlock: boolean;
  merkleRootOverrideBad: boolean;
  nTime: number;
  medianTimePast: number;
  networkAdjustedTime: number;
  bip34HeightValid: boolean;
  nonFinalTxPresent: boolean;
  missingOrDoubleSpentUtxo: boolean;
  oldestSpentCoinbaseAge: number; // >= 100 required if spending a coinbase UTXO
  spendsCoinbaseUtxo: boolean;
  totalInputsSat: number;
  totalRegularOutputsSat: number;
  coinbaseClaimSat: number;
  /**
   * Optional REAL header (80-byte fields). When present, PoW is computed from it
   * (mainnet-limit mode) instead of trusting `headerPowValid`.
   */
  headerInput?: BlockHeaderInput;
  /** Optional REAL txid list (display hex). When present, the Merkle root and
   *  duplicate detection are computed from these ids instead of synthetic ones. */
  txidsDisplayHex?: string[];
  /** Optional expected difficulty (nBits) from the previous block context. */
  expectedBits?: number;
  /** Optional previous-block hash the header must point to (contextual check). */
  previousBlockHashHex?: string;
}

export type ValidationStage = 'CheckBlock' | 'ContextualCheckBlock' | 'ConnectBlock';

export type ValidationCategory = 'structural' | 'contextual' | 'state';

export type ValidationEvidence = 'computed' | 'fixture-boolean';

export interface ValidationStepCheck {
  id: string;
  stage: ValidationStage;
  /** Audit grouping: structural (context-free), contextual (chain context), state (UTXO set). */
  category: ValidationCategory;
  /** 'computed' = derived here from supplied data; 'fixture-boolean' = caller-supplied boolean. */
  evidence: ValidationEvidence;
  coreSymbol: string;
  label: string;
  passed: boolean;
  rejectCode: string;
  detail: string;
}

export interface ValidationStageSummary {
  category: ValidationCategory;
  stage: ValidationStage;
  title: string;
  total: number;
  passedCount: number;
  failedCount: number;
  /** How the checks in this stage obtained their verdicts. */
  evidenceKinds: ValidationEvidence[];
}

export interface BlockValidationReport {
  /** True only when every check in this SIMULATION model passed. */
  accepted: boolean;
  /** Always false: this educational model is not a Bitcoin Core validator. */
  consensusValidated: false;
  isSimulation: true;
  failedStage: ValidationStage | null;
  firstRejectCode: string | null;
  calculatedSubsidySat: number;
  totalFeesSat: number;
  maxAllowedCoinbaseSat: number;
  computedMerkleRoot: string;
  merkleMutated: boolean;
  checks: ValidationStepCheck[];
  stageSummaries: ValidationStageSummary[];
  fixtureCheckIds: string[];
  computedCheckIds: string[];
  /** Checks deliberately not implemented by this model (must be shown to the user). */
  notImplementedChecks: string[];
  limitations: string[];
}

export const BLOCK_VALIDATION_NOT_IMPLEMENTED: string[] = [
  'Eksekusi skrip per transaksi (script validation) — tidak dijalankan di model ini',
  'Witness commitment (BIP 141) di coinbase — tidak diperiksa',
  'Aturan deployment/versionhs (BIP 9 lineage) — tidak diperiksa',
  'SigOps cost dihitung dari transaksi — di sini angka diberikan pemanggil',
  'Block weight dihitung dari serialisasi — di sini angka diberikan pemanggil',
  'BIP 68 sequence locks terperinci per input — disederhanakan menjadi satu boolean fixture',
];

export function validateBlockConsensus(input: SimulatedBlockValidationInput): BlockValidationReport {
  const usingRealTxids = Array.isArray(input.txidsDisplayHex) && input.txidsDisplayHex.length > 0;
  const txids = usingRealTxids
    ? input.txidsDisplayHex!.map((t) => t.trim().toLowerCase())
    : Array.from({ length: Math.max(1, input.txCount) }, (_, idx) => {
        const seed = idx === 1 && input.duplicateTxidInBlock ? 0 : idx + 1;
        const raw = new TextEncoder().encode(`btc-block-${input.height}-tx-${seed}`);
        return sha256dFast(raw).displayHexBigEndian;
      });
  const hasDuplicateRealTxid = new Set(txids).size !== txids.length;
  const realHeaderPow = input.headerInput
    ? evaluateBlockHeaderPow(input.headerInput, 'mainnet-limit')
    : null;
  const powPassed = realHeaderPow ? realHeaderPow.meetsTarget : input.headerPowValid;

  const merkle = computeBlockMerkleRoot(txids);
  const subsidy = Number(getBlockSubsidy(input.height).subsidySat);
  const totalFeesSat = Math.max(0, input.totalInputsSat - input.totalRegularOutputsSat);
  const maxAllowedCoinbaseSat = subsidy + totalFeesSat;

  const rawChecks: Array<Omit<ValidationStepCheck, 'category' | 'evidence'>> = [
    // STAGE 1: CheckBlock (Context-free)
    {
      id: 'pow-header',
      stage: 'CheckBlock',
      coreSymbol: 'CheckBlockHeader / CheckProofOfWork',
      label: 'Header 80-byte memenuhi target PoW',
      passed: powPassed,
      rejectCode: 'high-hash',
      detail: realHeaderPow
        ? realHeaderPow.meetsTarget
          ? `Dihitung dari header_input: SHA-256d(header)=${realHeaderPow.blockHashDisplayHex.slice(0, 16)}… <= target nBits 0x${(
              (input.headerInput!.bits >>> 0
            ).toString(16).padStart(8, '0'))} (mode mainnet-limit).`
          : `Dihitung dari header_input: hash melebihi target nBits atau target di luar pow limit mainnet.`
        : input.headerPowValid
          ? 'FIXTURE: SHA-256d(header) <= target dari nBits (boolean dari pemanggil, bukan dihitung di sini).'
          : 'FIXTURE: hash header melebihi target nBits sehingga blok ditolak langsung (boolean dari pemanggil).',
    },
    {
      id: 'block-weight',
      stage: 'CheckBlock',
      coreSymbol: 'MAX_BLOCK_WEIGHT',
      label: 'Weight blok <= 4.000.000 WU',
      passed: input.blockWeight > 0 && input.blockWeight <= MAX_BLOCK_WEIGHT,
      rejectCode: 'bad-blk-weight',
      detail: `${input.blockWeight.toLocaleString('id-ID')} / ${MAX_BLOCK_WEIGHT.toLocaleString('id-ID')} WU.`,
    },
    {
      id: 'block-sigops',
      stage: 'CheckBlock',
      coreSymbol: 'MAX_BLOCK_SIGOPS_COST',
      label: 'Biaya SigOps <= 80.000',
      passed: input.sigopsCost >= 0 && input.sigopsCost <= MAX_BLOCK_SIGOPS_COST,
      rejectCode: 'bad-blk-sigops',
      detail: `${input.sigopsCost.toLocaleString('id-ID')} / ${MAX_BLOCK_SIGOPS_COST.toLocaleString('id-ID')} sigops cost.`,
    },
    {
      id: 'coinbase-pos',
      stage: 'CheckBlock',
      coreSymbol: 'IsCoinBase',
      label: 'Tepat satu transaksi coinbase di indeks 0',
      passed: input.hasCoinbaseFirst && !input.hasExtraCoinbase && input.txCount >= 1,
      rejectCode: !input.hasCoinbaseFirst ? 'bad-cb-missing' : 'bad-cb-multiple',
      detail:
        input.hasCoinbaseFirst && !input.hasExtraCoinbase
          ? 'vtx[0] adalah coinbase, vtx[1..n] adalah transaksi biasa.'
          : !input.hasCoinbaseFirst
            ? 'Transaksi pertama bukan coinbase.'
            : 'Ditemukan lebih dari satu transaksi coinbase dalam satu blok.',
    },
    {
      id: 'merkle-root',
      stage: 'CheckBlock',
      coreSymbol: 'BlockMerkleRoot',
      label: 'Merkle root cocok & bebas mutasi CVE-2012-2459',
      passed:
        !input.merkleRootOverrideBad &&
        !merkle.mutated &&
        !(usingRealTxids ? hasDuplicateRealTxid : input.duplicateTxidInBlock),
      rejectCode:
        merkle.mutated || (usingRealTxids ? hasDuplicateRealTxid : input.duplicateTxidInBlock)
          ? 'bad-txns-duplicate'
          : 'bad-txnmrklroot',
      detail:
        merkle.mutated || (usingRealTxids ? hasDuplicateRealTxid : input.duplicateTxidInBlock)
          ? 'Terdeteksi TXID kembar / pohon Merkle termutasi (mutated = true).'
          : input.merkleRootOverrideBad
            ? 'hashMerkleRoot di header tidak cocok dengan hasil perhitungan isi transaksi.'
            : `hashMerkleRoot = ${merkle.merkleRootHex.slice(0, 16)}… terverifikasi.`,
    },

    // STAGE 2: ContextualCheckBlockHeader / ContextualCheckBlock
    {
      id: 'mtp-time',
      stage: 'ContextualCheckBlock',
      coreSymbol: 'GetMedianTimePast (BIP 113)',
      label: 'Timestamp > Median-Time-Past & <= +2 jam',
      passed:
        input.nTime > input.medianTimePast &&
        input.nTime <= input.networkAdjustedTime + MAX_FUTURE_BLOCK_TIME_SEC,
      rejectCode: input.nTime <= input.medianTimePast ? 'time-too-old' : 'time-too-new',
      detail:
        input.nTime <= input.medianTimePast
          ? `nTime (${input.nTime}) <= MTP (${input.medianTimePast}).`
          : input.nTime > input.networkAdjustedTime + MAX_FUTURE_BLOCK_TIME_SEC
            ? 'nTime lebih dari 2 jam di masa depan.'
            : `nTime (${input.nTime}) > MTP (${input.medianTimePast}) dan dalam batas +2 jam.`,
    },
    {
      id: 'bip34-height',
      stage: 'ContextualCheckBlock',
      coreSymbol: 'BIP 34 (Height in Coinbase)',
      label: 'ScriptSig coinbase diawali tinggi blok',
      passed: input.bip34HeightValid,
      rejectCode: 'bad-cb-height',
      detail: input.bip34HeightValid
        ? `Prefix scriptSig cocok dengan CScriptNum(${input.height}) = 0x${encodeBip34HeightHex(input.height)}.`
        : `Tinggi blok di coinbase tidak cocok dengan tinggi ${input.height}.`,
    },
    {
      id: 'final-tx',
      stage: 'ContextualCheckBlock',
      coreSymbol: 'IsFinalTx / SequenceLocks (BIP 68)',
      label: 'Semua transaksi memenuhi nLockTime & BIP 68',
      passed: !input.nonFinalTxPresent,
      rejectCode: 'bad-txns-nonfinal',
      detail: !input.nonFinalTxPresent
        ? 'Tidak ada transaksi yang timelock-nya belum jatuh tempo.'
        : 'Ada transaksi dengan nLockTime atau relative locktime di masa depan.',
    },

    // STAGE 3: ConnectBlock (UTXO & Economic State)
    {
      id: 'utxo-exists',
      stage: 'ConnectBlock',
      coreSymbol: 'CCoinsViewCache::SpendCoin',
      label: 'Semua UTXO input ada & tidak double-spend',
      passed: !input.missingOrDoubleSpentUtxo,
      rejectCode: 'bad-txns-inputs-missingorspent',
      detail: !input.missingOrDoubleSpentUtxo
        ? 'Seluruh input merujuk ke UTXO aktif dan hanya dibelanjakan sekali.'
        : 'Ditemukan input yang mengarah ke UTXO hilang atau sudah dibelanjakan.',
    },
    {
      id: 'cb-maturity',
      stage: 'ConnectBlock',
      coreSymbol: 'COINBASE_MATURITY = 100',
      label: 'Maturitas input coinbase >= 100 blok',
      passed: !input.spendsCoinbaseUtxo || input.oldestSpentCoinbaseAge >= COINBASE_MATURITY,
      rejectCode: 'bad-txns-premature-spend-of-coinbase',
      detail: !input.spendsCoinbaseUtxo
        ? 'Tidak ada input berasal dari UTXO coinbase muda.'
        : `Umur konfirmasi UTXO coinbase: ${input.oldestSpentCoinbaseAge} / ${COINBASE_MATURITY} blok.`,
    },
    {
      id: 'value-conservation',
      stage: 'ConnectBlock',
      coreSymbol: 'CheckTxInputs',
      label: 'Total input transaksi >= total output',
      passed: input.totalInputsSat >= input.totalRegularOutputsSat,
      rejectCode: 'bad-txns-in-belowout',
      detail: `Input ${input.totalInputsSat.toLocaleString('id-ID')} sat vs Output ${input.totalRegularOutputsSat.toLocaleString('id-ID')} sat (fee ${totalFeesSat.toLocaleString('id-ID')} sat).`,
    },
    {
      id: 'coinbase-reward',
      stage: 'ConnectBlock',
      coreSymbol: 'GetBlockSubsidy + nFees',
      label: 'Klaim coinbase <= Subsidi + Total Fee',
      passed: input.coinbaseClaimSat <= maxAllowedCoinbaseSat,
      rejectCode: 'bad-cb-amount',
      detail: `Klaim ${input.coinbaseClaimSat.toLocaleString('id-ID')} sat vs batas maks ${maxAllowedCoinbaseSat.toLocaleString('id-ID')} sat.`,
    },
  ];

  // Optional computed contextual checks that need a real header.
  if (input.headerInput && input.expectedBits !== undefined) {
    rawChecks.splice(5, 0, {
      id: 'expected-difficulty',
      stage: 'ContextualCheckBlock',
      coreSymbol: 'GetNextWorkRequired',
      label: 'nBits header sama dengan difficulty yang diharapkan konteks rantai',
      passed: (input.headerInput.bits >>> 0) === (input.expectedBits >>> 0),
      rejectCode: 'bad-diffbits',
      detail:
        (input.headerInput.bits >>> 0) === (input.expectedBits >>> 0)
          ? `nBits header = 0x${(input.headerInput.bits >>> 0).toString(16).padStart(8, '0')} sesuai konteks.`
          : `nBits header 0x${(input.headerInput.bits >>> 0).toString(16).padStart(8, '0')} != yang diharapkan 0x${(input.expectedBits >>> 0).toString(16).padStart(8, '0')}.`,
    });
  }
  if (input.headerInput && input.previousBlockHashHex) {
    const prevOk =
      input.headerInput.prevBlockHex.trim().toLowerCase() ===
      input.previousBlockHashHex.trim().toLowerCase();
    rawChecks.splice(6, 0, {
      id: 'prev-block-hash',
      stage: 'ContextualCheckBlock',
      coreSymbol: 'CBlockHeader::hashPrevBlock',
      label: 'Header menunjuk ke blok sebelumnya yang benar',
      passed: prevOk,
      rejectCode: 'bad-prevblk',
      detail: prevOk
        ? `hashPrevBlock cocok dengan konteks: ${input.previousBlockHashHex.slice(0, 16)}…`
        : 'hashPrevBlock tidak cocok dengan blok sebelumnya pada konteks rantai.',
    });
  }

  const computedIds = new Set([
    'block-weight',
    'block-sigops',
    'merkle-root',
    'value-conservation',
    'coinbase-reward',
    ...(realHeaderPow ? ['pow-header'] : []),
    ...(input.headerInput && input.expectedBits !== undefined ? ['expected-difficulty'] : []),
    ...(input.headerInput && input.previousBlockHashHex ? ['prev-block-hash'] : []),
  ]);
  const checks: ValidationStepCheck[] = rawChecks.map((c) => ({
    ...c,
    category:
      c.stage === 'CheckBlock'
        ? ('structural' as const)
        : c.stage === 'ContextualCheckBlock'
          ? ('contextual' as const)
          : ('state' as const),
    evidence: (computedIds.has(c.id) ? 'computed' : 'fixture-boolean') as ValidationEvidence,
  }));

  const stageMeta: Array<{ stage: ValidationStage; category: ValidationCategory; title: string }> = [
    { stage: 'CheckBlock', category: 'structural', title: 'Structural — context-free (CheckBlock)' },
    {
      stage: 'ContextualCheckBlock',
      category: 'contextual',
      title: 'Contextual — konteks rantai (ContextualCheckBlock)',
    },
    { stage: 'ConnectBlock', category: 'state', title: 'State — UTXO & ekonomi (ConnectBlock)' },
  ];
  const stageSummaries: ValidationStageSummary[] = stageMeta.map((meta) => {
    const inStage = checks.filter((c) => c.stage === meta.stage);
    return {
      category: meta.category,
      stage: meta.stage,
      title: meta.title,
      total: inStage.length,
      passedCount: inStage.filter((c) => c.passed).length,
      failedCount: inStage.filter((c) => !c.passed).length,
      evidenceKinds: [...new Set(inStage.map((c) => c.evidence))],
    };
  });

  const firstFailed = checks.find((c) => !c.passed) ?? null;
  const fixtureCheckIds = checks.filter((c) => c.evidence === 'fixture-boolean').map((c) => c.id);
  const computedCheckIds = checks.filter((c) => c.evidence === 'computed').map((c) => c.id);

  return {
    accepted: firstFailed === null,
    consensusValidated: false,
    isSimulation: true,
    failedStage: firstFailed ? firstFailed.stage : null,
    firstRejectCode: firstFailed ? firstFailed.rejectCode : null,
    calculatedSubsidySat: subsidy,
    totalFeesSat,
    maxAllowedCoinbaseSat,
    computedMerkleRoot: merkle.merkleRootHex,
    merkleMutated: merkle.mutated,
    checks,
    stageSummaries,
    fixtureCheckIds,
    computedCheckIds,
    notImplementedChecks: [...BLOCK_VALIDATION_NOT_IMPLEMENTED],
    limitations: [
      'Model simulasi edukasi tiga tahap — BUKAN validator Bitcoin Core. Lolos di sini tidak berarti blok diterima node Bitcoin mana pun.',
      fixtureCheckIds.length > 0
        ? `Pemeriksaan berbasis boolean fixture dari pemanggil (bukan dihitung): ${fixtureCheckIds.join(', ')}. Berikan headerInput/txidsDisplayHex asli agar PoW, difficulty, prev-hash, dan Merkle dihitung nyata.`
        : 'Semua pemeriksaan yang dijalankan dihitung dari data yang diberikan; pemeriksaan yang belum diimplementasikan tetap tercantum di bawah.',
      'Keberadaan UTXO, umur coinbase, posisi coinbase, BIP 34, dan finalitas masih berupa ringkasan/boolean pada model ini — lihat daftar belum diimplementasikan.',
    ],
  };
}

/**
 * Mirrors GetBlockProof in Bitcoin Core (src/chain.cpp):
 * (~bnTarget / (bnTarget + 1)) + 1 == 2^256 / (bnTarget + 1)
 */
export function getBlockProof(nBits: number): bigint {
  const decoded = compactBitsToTarget(nBits);
  if (!decoded.valid || decoded.target <= 0n) return 0n;
  const twoPow256Minus1 = (1n << 256n) - 1n;
  const bnTarget = decoded.target;
  const inverted = twoPow256Minus1 - bnTarget;
  return inverted / (bnTarget + 1n) + 1n;
}

export interface ForkComparisonResult {
  workPerBlockA: bigint;
  workPerBlockB: bigint;
  totalWorkA: bigint;
  totalWorkB: bigint;
  winner: 'A' | 'B' | 'TIE';
  reorgOccurred: boolean;
  disconnectedCount: number;
  connectedCount: number;
  summary: string;
}

export function evaluateForkReorg(
  blocksA: number,
  bitsA: number,
  blocksB: number,
  bitsB: number,
  currentlyActive: 'A' | 'B' = 'A'
): ForkComparisonResult {
  const safeA = Math.max(1, Math.floor(blocksA));
  const safeB = Math.max(1, Math.floor(blocksB));
  const workPerBlockA = getBlockProof(bitsA);
  const workPerBlockB = getBlockProof(bitsB);
  const totalWorkA = workPerBlockA * BigInt(safeA);
  const totalWorkB = workPerBlockB * BigInt(safeB);

  let winner: 'A' | 'B' | 'TIE' = 'TIE';
  if (totalWorkA > totalWorkB) winner = 'A';
  else if (totalWorkB > totalWorkA) winner = 'B';

  const reorgOccurred = winner !== 'TIE' && winner !== currentlyActive;
  const disconnectedCount = reorgOccurred ? (currentlyActive === 'A' ? safeA : safeB) : 0;
  const connectedCount = reorgOccurred ? (winner === 'A' ? safeA : safeB) : 0;

  let summary = '';
  if (winner === 'TIE') {
    summary =
      'Kedua cabang memiliki akumulasi nChainWork persis sama; node tetap mempertahankan cabang yang diterima lebih dulu.';
  } else if (reorgOccurred) {
    summary = `Reorg terjadi! Node memutus ${disconnectedCount} blok cabang ${currentlyActive} (DisconnectBlock) dan menyambung ${connectedCount} blok cabang ${winner} (ConnectBlock) karena total nChainWork lebih besar.`;
  } else {
    summary = `Cabang ${currentlyActive} tetap menjadi rantai aktif (ActivateBestChain) karena akumulasi nChainWork lebih unggul.`;
  }

  return {
    workPerBlockA,
    workPerBlockB,
    totalWorkA,
    totalWorkB,
    winner,
    reorgOccurred,
    disconnectedCount,
    connectedCount,
    summary,
  };
}
