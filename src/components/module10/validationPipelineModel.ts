import {
  BLOCK_VALIDATION_NOT_IMPLEMENTED,
  validateBlockConsensus,
  type BlockValidationReport,
  type SimulatedBlockValidationInput,
  type ValidationStepCheck,
} from '../../crypto/consensus';
import { DEFAULT_VALID_BLOCK } from './BlockConsensusSimulator';

// Model presentasi Slice 6 (Fase 2.1): Peta Gerbang Validasi Blok Modul 10.
// TIDAK membuat validator baru — semua verdict berasal dari
// validateBlockConsensus() existing (src/crypto/consensus.ts, tidak diubah).
// File ini hanya (a) memetakan skenario ke override input model, (b)
// mengelompokkan check laporan ke empat gerbang sesuai alur Bitcoin Core
// v28.0 (AcceptBlockHeader → CheckBlock → ContextualCheckBlock →
// ConnectBlock), dan (c) menyusun timeline UTXO edukatif.
// Satu-satunya check tambahan adalah 'script-verify' yang dinyatakan
// eksplisit sebagai FIXTURE karena model tidak mengeksekusi script.

export type PipelineGateId = 'header' | 'structural' | 'contextual' | 'state';
export type PipelineGateStatus = 'passed' | 'failed' | 'not-run';

export interface PipelineGateView {
  id: PipelineGateId;
  numberLabel: string;
  title: string;
  coreFunction: string;
  timing: string;
  status: PipelineGateStatus;
  checks: ValidationStepCheck[];
  passedNote: string;
  failedNote: string;
  notRunNote: string;
}

export type UtxoCoinStatus = 'available' | 'spent' | 'created' | 'missing';

export interface UtxoCoinView {
  id: string;
  label: string;
  amountSat: number;
  status: UtxoCoinStatus;
}

export interface UtxoTimelineStage {
  id: string;
  title: string;
  note: string;
  coins: UtxoCoinView[];
}

export type ValidationScenarioId =
  | 'valid'
  | 'pow-fail'
  | 'merkle-mismatch'
  | 'mtp-fail'
  | 'coinbase-height'
  | 'missing-utxo'
  | 'script-fail'
  | 'output-exceeds'
  | 'coinbase-excess';

export interface ValidationScenarioDef {
  id: ValidationScenarioId;
  label: string;
  description: string;
  overrides: Partial<SimulatedBlockValidationInput>;
  /** Timeline UTXO pada kegagalan di Gerbang 2 (state). */
  stateFailureKind?: 'missing-utxo' | 'script' | 'value' | 'coinbase-amount';
}

export const VALIDATION_SCENARIOS: ValidationScenarioDef[] = [
  {
    id: 'valid',
    label: 'Blok valid (baseline)',
    description: 'Preset simulator #840.005: semua pemeriksaan model lolos dan blok diterapkan ke UTXO set.',
    overrides: {},
  },
  {
    id: 'pow-fail',
    label: 'Proof of Work gagal',
    description: 'Hash header melebihi target nBits — ditolak saat header diterima.',
    overrides: { headerPowValid: false },
  },
  {
    id: 'merkle-mismatch',
    label: 'Merkle root tidak cocok',
    description: 'hashMerkleRoot di header tidak sama dengan perhitungan isi transaksi.',
    overrides: { merkleRootOverrideBad: true },
  },
  {
    id: 'mtp-fail',
    label: 'Timestamp tidak lolos MTP',
    description: 'nTime sama dengan Median Time Past parent — tidak lebih besar (time-too-old).',
    overrides: { nTime: 1713598200 },
  },
  {
    id: 'coinbase-height',
    label: 'Coinbase height mismatch',
    description: 'ScriptSig coinbase tidak diawali tinggi blok yang benar (BIP 34).',
    overrides: { bip34HeightValid: false },
  },
  {
    id: 'missing-utxo',
    label: 'Input merujuk UTXO hilang',
    description: 'Salah satu input menunjuk UTXO yang tidak ada di view (sudah terpakai / tidak pernah ada).',
    overrides: { missingOrDoubleSpentUtxo: true },
    stateFailureKind: 'missing-utxo',
  },
  {
    id: 'script-fail',
    label: 'Verifikasi skrip gagal (fixture)',
    description: 'CheckInputScripts menolak satu input — dinyatakan sebagai FIXTURE karena model tidak mengeksekusi script.',
    overrides: {},
    stateFailureKind: 'script',
  },
  {
    id: 'output-exceeds',
    label: 'Output melebihi input',
    description: 'Total output tx reguler (260.000.000 sat) lebih besar dari total inputnya (250.000.000 sat).',
    overrides: { totalRegularOutputsSat: 260_000_000, coinbaseClaimSat: 312_500_000 },
    stateFailureKind: 'value',
  },
  {
    id: 'coinbase-excess',
    label: 'Coinbase reward berlebih',
    description: 'Klaim coinbase melebihi subsidy + total fee blok sebesar 1 satoshi.',
    overrides: { coinbaseClaimSat: 312_500_000 + 15_000_000 + 1 },
    stateFailureKind: 'coinbase-amount',
  },
];

const GATE_CHECK_IDS: Record<PipelineGateId, string[]> = {
  // Di Core v28.0, PoW + difficulty + MTP diperiksa ContextualCheckBlockHeader
  // saat header diterima; model menaruh pow-header di tahap CheckBlock dan
  // mtp-time di ContextualCheckBlock — panel mengelompokkannya ke Gerbang 0
  // sesuai alur Core, dan perbedaan ini dinyatakan di catatan panel.
  header: ['pow-header', 'expected-difficulty', 'prev-block-hash', 'mtp-time'],
  structural: ['block-weight', 'block-sigops', 'coinbase-pos', 'merkle-root'],
  contextual: ['bip34-height', 'final-tx'],
  state: ['utxo-exists', 'cb-maturity', 'value-conservation', 'script-verify', 'coinbase-reward'],
};

const GATE_META: Record<
  PipelineGateId,
  { numberLabel: string; title: string; coreFunction: string; timing: string; passedNote: string; failedNote: string; notRunNote: string }
> = {
  header: {
    numberLabel: 'Gerbang 0',
    title: 'Header Validation',
    coreFunction: 'AcceptBlockHeader → CheckBlockHeader + ContextualCheckBlockHeader',
    timing: 'Terjadi saat header diterima — bisa jauh sebelum badan blok tiba atau diterapkan.',
    passedNote: 'Header masuk block index dan bersaing berdasarkan nChainWork.',
    failedNote: 'Header ditolak; blok tidak pernah masuk block index.',
    notRunNote: 'Tidak tercapai karena gerbang sebelumnya gagal.',
  },
  structural: {
    numberLabel: 'Gerbang 1',
    title: 'Structural Validation',
    coreFunction: 'CheckBlock',
    timing: 'Saat badan blok diterima (sebelum disimpan ke disk) dan diulang di ConnectBlock.',
    passedNote: 'Struktur blok bebas konteks sah — lanjut ke pemeriksaan kontekstual.',
    failedNote: 'Blok ditolak sebagai tidak sah secara struktural (tidak disimpan).',
    notRunNote: 'Tidak dijalankan karena penolakan sudah terjadi di gerbang sebelumnya.',
  },
  contextual: {
    numberLabel: 'Gerbang 1b',
    title: 'Contextual Validation',
    coreFunction: 'ContextualCheckBlock',
    timing: 'Bergantung hanya pada header induk (bukan UTXO set): finalitas, BIP 34, witness commitment, weight penuh.',
    passedNote: 'Blok kontekstual sah — disimpan ke disk dan dapat diaktifkan menjadi tip.',
    failedNote: 'Blok ditolak karena tidak cocok dengan konteks rantai induknya.',
    notRunNote: 'Tidak dijalankan karena penolakan sudah terjadi di gerbang sebelumnya.',
  },
  state: {
    numberLabel: 'Gerbang 2',
    title: 'State Transition',
    coreFunction: 'ConnectBlock (CCoinsViewCache)',
    timing: 'Hanya saat blok menjadi tip terbaik (ActivateBestChainStep → ConnectTip), bukan saat blok diterima.',
    passedNote: 'UTXO terpakai dihapus, output baru ditambahkan, undo data ditulis, view di-flush ke state.',
    failedNote: 'Perubahan pada cache dibuang — UTXO set persisten tidak berubah.',
    notRunNote: 'ConnectBlock tidak dijalankan; UTXO set persisten sama sekali tidak disentuh.',
  },
};

const GATE_ORDER: PipelineGateId[] = ['header', 'structural', 'contextual', 'state'];

const COIN_A: UtxoCoinView = { id: 'utxo-a', label: 'UTXO-A — input reguler', amountSat: 150_000_000, status: 'available' };
const COIN_B: UtxoCoinView = { id: 'utxo-b', label: 'UTXO-B — dari coinbase matang (umur 105)', amountSat: 100_000_000, status: 'available' };
const OUT_RECEIVER: UtxoCoinView = { id: 'out-recv', label: 'Output penerima — UTXO baru', amountSat: 200_000_000, status: 'created' };
const OUT_CHANGE: UtxoCoinView = { id: 'out-change', label: 'Output kembalian — UTXO baru', amountSat: 35_000_000, status: 'created' };

function spent(coin: UtxoCoinView): UtxoCoinView {
  return { ...coin, status: 'spent' };
}

export interface ValidationPipelineResult {
  scenario: ValidationScenarioDef;
  input: SimulatedBlockValidationInput;
  /** Laporan model existing (tanpa check fixture skrip). */
  baseReport: BlockValidationReport;
  /** Verdict panel setelah check fixture skrip (khusus skenario script-fail). */
  accepted: boolean;
  applied: boolean;
  firstFailedGateId: PipelineGateId | null;
  firstRejectCode: string | null;
  gates: PipelineGateView[];
  utxoTimeline: UtxoTimelineStage[];
  outcomeTitle: string;
  outcomeNote: string;
  notImplemented: string[];
}

const SCRIPT_FIXTURE_CHECK: ValidationStepCheck = {
  id: 'script-verify',
  stage: 'ConnectBlock',
  category: 'state',
  evidence: 'fixture-boolean',
  coreSymbol: 'CheckInputScripts',
  label: 'Verifikasi skrip setiap input (CheckInputScripts) — FIXTURE',
  passed: false,
  rejectCode: 'bad-script (fixture)',
  detail:
    'FIXTURE: panel ini menyatakan skrip input gagal tanpa mengeksekusinya. Di Bitcoin Core, CheckInputScripts menjalankan scriptSig/witness terhadap scriptPubKey setiap input dengan script flags blok; satu kegagalan menolak seluruh blok sebagai kegagalan konsensus.',
};

export function buildValidationPipeline(scenarioId: ValidationScenarioId): ValidationPipelineResult {
  const scenario = VALIDATION_SCENARIOS.find((s) => s.id === scenarioId) ?? VALIDATION_SCENARIOS[0];
  const input: SimulatedBlockValidationInput = { ...DEFAULT_VALID_BLOCK, ...scenario.overrides };
  const baseReport = validateBlockConsensus(input);

  const checksById = new Map(baseReport.checks.map((c) => [c.id, c]));
  if (scenario.id === 'script-fail') checksById.set(SCRIPT_FIXTURE_CHECK.id, SCRIPT_FIXTURE_CHECK);

  const gatesRaw: PipelineGateView[] = GATE_ORDER.map((gateId) => {
    const meta = GATE_META[gateId];
    const checks = GATE_CHECK_IDS[gateId]
      .map((id) => checksById.get(id))
      .filter((c): c is ValidationStepCheck => Boolean(c));
    return { id: gateId, ...meta, status: 'passed' as PipelineGateStatus, checks };
  });

  let firstFailedGateId: PipelineGateId | null = null;
  let firstRejectCode: string | null = null;
  for (const gate of gatesRaw) {
    const failed = gate.checks.find((c) => !c.passed);
    if (failed) {
      firstFailedGateId = gate.id;
      firstRejectCode = failed.rejectCode;
      break;
    }
  }
  if (firstFailedGateId) {
    const failedIdx = GATE_ORDER.indexOf(firstFailedGateId);
    gatesRaw.forEach((gate, idx) => {
      gate.status = idx === failedIdx ? 'failed' : idx > failedIdx ? 'not-run' : 'passed';
    });
  }

  const accepted = firstFailedGateId === null;
  const applied = accepted;
  const failedGate = firstFailedGateId ? gatesRaw.find((g) => g.id === firstFailedGateId) : undefined;
  const failedCheck = failedGate?.checks.find((c) => !c.passed);

  const utxoTimeline = buildUtxoTimeline(scenario, firstFailedGateId, applied);

  const outcomeTitle = applied
    ? 'Blok diterapkan: view di-flush ke UTXO set'
    : `Blok ditolak di ${failedGate?.numberLabel ?? '—'} (${firstRejectCode ?? '—'})`;
  const outcomeNote = applied
    ? 'Semua gerbang lolos pada model ini. UTXO-A dan UTXO-B terpakai dihapus (disimpan sebagai undo data untuk DisconnectTip saat reorg), output penerima dan kembalian menjadi UTXO baru, lalu CCoinsViewCache di-flush oleh ConnectTip. Ini tetap model simulasi — bukan bukti diterima Bitcoin Core.'
    : failedGate && failedCheck
      ? `${failedCheck.label}: ${failedCheck.detail} Pemeriksaan pada gerbang berikutnya tidak dilanjutkan, dan UTXO set persisten tidak berubah${firstFailedGateId === 'state' ? ' — perubahan yang sempat dibuat pada cache dibuang tanpa flush' : ' karena ConnectBlock tidak pernah dijalankan'}.`
      : '';

  return {
    scenario,
    input,
    baseReport,
    accepted,
    applied,
    firstFailedGateId,
    firstRejectCode,
    gates: gatesRaw,
    utxoTimeline,
    outcomeTitle,
    outcomeNote,
    notImplemented: BLOCK_VALIDATION_NOT_IMPLEMENTED,
  };
}

function buildUtxoTimeline(
  scenario: ValidationScenarioDef,
  firstFailedGateId: PipelineGateId | null,
  applied: boolean
): UtxoTimelineStage[] {
  const before: UtxoTimelineStage = {
    id: 'before',
    title: '1 · UTXO set sebelum blok',
    note: 'Dua UTXO tersedia di view. Keduanya akan dicari oleh input transaksi reguler di blok ini (total 250.000.000 sat).',
    coins: [COIN_A, COIN_B],
  };

  if (applied) {
    return [
      before,
      {
        id: 'spent',
        title: '2 · Input menghabiskan UTXO',
        note: 'UTXO-A dan UTXO-B ditandai terpakai dan disisihkan ke undo data — salinan nilai asal disimpan agar DisconnectTip dapat memulihkannya saat reorg.',
        coins: [spent(COIN_A), spent(COIN_B)],
      },
      {
        id: 'added',
        title: '3 · Output baru menjadi UTXO, lalu flush',
        note: 'Output penerima (200.000.000 sat) dan kembalian (35.000.000 sat) ditambahkan sebagai UTXO baru; coinbase blok ini juga dapat dibelanjakan setelah 100 blok. ConnectTip kemudian me-flush cache ke state persisten.',
        coins: [spent(COIN_A), spent(COIN_B), OUT_RECEIVER, OUT_CHANGE],
      },
    ];
  }

  if (firstFailedGateId !== 'state') {
    return [
      before,
      {
        id: 'not-connected',
        title: '2 · ConnectBlock tidak dijalankan',
        note: 'Penolakan terjadi sebelum transisi state. Tidak ada UTXO yang dicari, dihapus, atau ditambahkan — UTXO set persisten persis seperti sebelum blok datang.',
        coins: [COIN_A, COIN_B],
      },
    ];
  }

  const spentStage: UtxoTimelineStage = {
    id: 'spent',
    title: '2 · Input menghabiskan UTXO (pada cache)',
    note: 'Perubahan ini hanya terjadi pada CCoinsViewCache selama ConnectBlock berjalan — belum persisten.',
    coins: [spent(COIN_A), spent(COIN_B)],
  };

  switch (scenario.stateFailureKind) {
    case 'missing-utxo':
      return [
        before,
        {
          id: 'search',
          title: '2 · Input mencari UTXO di view: UTXO-B tidak ditemukan',
          note: 'CheckTxInputs gagal karena satu input tidak merujuk ke UTXO aktif. ConnectBlock berhenti; cache dibuang tanpa flush sehingga kedua UTXO tetap utuh pada state persisten.',
          coins: [spent(COIN_A), { ...COIN_B, status: 'missing' }],
        },
      ];
    case 'script':
      return [
        before,
        spentStage,
        {
          id: 'discarded',
          title: '3 · Skrip gagal — cache dibuang, tidak ada flush',
          note: 'Output tidak pernah ditambahkan secara persisten. Di Core, kegagalan CheckInputScripts adalah kegagalan konsensus seluruh blok; di panel ini statusnya FIXTURE (skrip tidak dieksekusi).',
          coins: [spent(COIN_A), spent(COIN_B)],
        },
      ];
    case 'value':
      return [
        before,
        spentStage,
        {
          id: 'discarded',
          title: '3 · Output melebihi input — cache dibuang',
          note: 'Nilai yang diciptakan transaksi melebihi nilai yang dibelanjakan (penciptaan uang). ConnectBlock berhenti; tidak ada output yang menjadi UTXO persisten.',
          coins: [spent(COIN_A), spent(COIN_B)],
        },
      ];
    case 'coinbase-amount':
      return [
        before,
        spentStage,
        {
          id: 'discarded',
          title: '3 · Output dibuat di cache, tetapi coinbase berlebih — dibuang',
          note: 'Semua transaksi lolos per-tx, tetapi klaim coinbase melampaui subsidy + total fee sebesar 1 sat. Blok ditolak di akhir ConnectBlock dan cache tidak di-flush.',
          coins: [spent(COIN_A), spent(COIN_B), OUT_RECEIVER, OUT_CHANGE],
        },
      ];
  }
  return [before];
}
