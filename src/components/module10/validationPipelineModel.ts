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

export type UtxoCoinStatus =
  | 'available'
  | 'checking'
  | 'spent'
  | 'spent-temp'
  | 'created'
  | 'created-temp'
  | 'missing'
  | 'discarded';

export interface UtxoCoinView {
  id: string;
  label: string;
  amountSat: number;
  status: UtxoCoinStatus;
  detail?: string;
}

export type UtxoTimelinePhaseKind =
  | 'persistent-before'
  | 'checking'
  | 'temp-cache'
  | 'persistent-after'
  | 'discarded'
  | 'not-entered';

export interface UtxoTimelineStage {
  id: string;
  phaseKind: UtxoTimelinePhaseKind;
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
  // Pengelompokan check laporan model ke 4 gerbang mengikuti Bitcoin Core v28.0:
  // - AcceptBlockHeader: CheckBlockHeader + ContextualCheckBlockHeader (PoW, nBits, prevHash, MTP)
  // - CheckBlock: coinbase pos, Merkle root (+ cek TX_NO_WITNESS & legacy sigops di Core)
  // - ContextualCheckBlock: BIP 34, IsFinalTx (BIP 113 nLockTime), dan full block weight (4M WU)
  // - ConnectBlock: CheckTxInputs, SequenceLocks (BIP 68), GetTransactionSigOpCost (80k), CheckInputScripts, coinbase reward
  header: ['pow-header', 'expected-difficulty', 'prev-block-hash', 'mtp-time'],
  structural: ['coinbase-pos', 'merkle-root'],
  contextual: ['bip34-height', 'final-tx', 'block-weight'],
  state: ['utxo-exists', 'cb-maturity', 'value-conservation', 'block-sigops', 'script-verify', 'coinbase-reward'],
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
    passedNote: 'Header memenuhi cek model dan dipetakan lolos pada gerbang ini.',
    failedNote: 'Titik gagal pada header; di Core header ditolak sebelum masuk block index.',
    notRunNote: 'Gerbang berikutnya tidak ditampilkan sebagai proses lanjutan karena titik gagal terjadi sebelumnya.',
  },
  structural: {
    numberLabel: 'Gerbang 1',
    title: 'Structural Validation',
    coreFunction: 'CheckBlock',
    timing: 'Saat badan blok diterima (sebelum disimpan ke disk) dan diperiksa ulang di ConnectBlock; cek ukuran di Core menggunakan TX_NO_WITNESS dan legacy sigops.',
    passedNote: 'Cek struktural bebas konteks lolos pada pemetaan simulasi.',
    failedNote: 'Titik gagal struktural bebas konteks (badan blok cacat sebelum menyentuh konteks rantai).',
    notRunNote: 'Tidak dilanjutkan dalam alur simulasi — pemetaan edukatif dari laporan model karena titik gagal sudah terjadi pada gerbang sebelumnya.',
  },
  contextual: {
    numberLabel: 'Gerbang 1b',
    title: 'Contextual Validation',
    coreFunction: 'ContextualCheckBlock',
    timing: 'Bergantung hanya pada header induk (tanpa UTXO set): IsFinalTx (nLockTime + BIP 113 MTP), BIP 34 coinbase height, witness commitment, dan bobot penuh GetBlockWeight ≤ 4.000.000 WU. (Catatan: label final-tx pada consensus.ts ikut menyebut BIP 68, padahal BIP 68 SequenceLocks di Core v28.0 berjalan di ConnectBlock).',
    passedNote: 'Cek kontekstual terhadap header induk lolos pada pemetaan simulasi.',
    failedNote: 'Titik gagal kontekstual — blok tidak cocok dengan konteks rantai induknya.',
    notRunNote: 'Tidak dilanjutkan dalam alur simulasi — pemetaan edukatif dari laporan model karena titik gagal sudah terjadi pada gerbang sebelumnya.',
  },
  state: {
    numberLabel: 'Gerbang 2',
    title: 'State Transition',
    coreFunction: 'ConnectBlock (CCoinsViewCache)',
    timing: 'Di Core v28.0 berjalan saat blok menjadi tip terbaik (ConnectTip). Dalam loop per transaksi (mulai coinbase i=0): CheckTxInputs → BIP 68 SequenceLocks → GetTransactionSigOpCost (≤ 80.000) → CheckInputScripts (cek langsung bila CCheckQueue::HasThreads() false / pvChecks == nullptr, atau masukkan ke vChecks lewat control.Add bila HasThreads() true) → UpdateCoins (ubah cache sementara & siapkan CTxUndo untuk i > 0). Setelah loop: cek batas coinbase (bad-cb-amount) → control.Wait() (hasil akhir skrip paralel) → WriteUndoDataForBlock → flush cache di ConnectTip.',
    passedNote: 'Di dalam loop, CheckTxInputs & CheckInputScripts mengembalikan kontrol dan UpdateCoins mengubah cache; setelah loop, bad-cb-amount & control.Wait() lolos, WriteUndoDataForBlock menulis undo data (untuk DisconnectBlock saat reorg), dan ConnectTip me-flush cache ke state persisten.',
    failedNote: 'ConnectBlock gagal sebelum flush — perubahan sementara di cache dibuang (termasuk output coinbase bila loop sudah melewatinya) dan UTXO set persisten tidak berubah.',
    notRunNote: 'Gerbang berikutnya tidak ditampilkan sebagai proses lanjutan dalam simulasi — di Bitcoin Core, ConnectBlock tidak dipanggil bila gerbang sebelumnya sudah menolak blok, sehingga UTXO set persisten tetap utuh.',
  },
};

const GATE_ORDER: PipelineGateId[] = ['header', 'structural', 'contextual', 'state'];

const COIN_A: UtxoCoinView = { id: 'utxo-a', label: 'UTXO-A — input reguler', amountSat: 150_000_000, status: 'available' };
const COIN_B: UtxoCoinView = { id: 'utxo-b', label: 'UTXO-B — dari coinbase matang (umur 105)', amountSat: 100_000_000, status: 'available' };
const OUT_RECEIVER: UtxoCoinView = { id: 'out-recv', label: 'Output penerima — UTXO baru', amountSat: 200_000_000, status: 'created' };
const OUT_CHANGE: UtxoCoinView = { id: 'out-change', label: 'Output kembalian — UTXO baru', amountSat: 35_000_000, status: 'created' };
const OUT_COINBASE_VALID: UtxoCoinView = { id: 'out-cb', label: 'Output coinbase (i=0, matang +100 blok)', amountSat: 327_500_000, status: 'created' };
const OUT_COINBASE_EXCESS: UtxoCoinView = { id: 'out-cb-excess', label: 'Output coinbase berlebih (+1 sat di i=0)', amountSat: 327_500_001, status: 'created-temp' };

function coinWith(
  coin: UtxoCoinView,
  status: UtxoCoinStatus,
  detail?: string
): UtxoCoinView {
  return { ...coin, status, detail };
}

export interface UndoSemanticsNote {
  cacheDiscard: string;
  undoRecording: string;
  reorgDisconnect: string;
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
  mappingNotice: string;
  undoSemantics: UndoSemanticsNote;
  notImplemented: string[];
}

const SCRIPT_FIXTURE_CHECK: ValidationStepCheck = {
  id: 'script-verify',
  stage: 'ConnectBlock',
  category: 'state',
  evidence: 'fixture-boolean',
  coreSymbol: 'CheckInputScripts / control.Wait',
  label: 'Verifikasi skrip setiap input (CheckInputScripts & control.Wait) — FIXTURE',
  passed: false,
  rejectCode: 'bad-script (fixture)',
  detail:
    'FIXTURE: panel ini menyatakan pemeriksaan skrip gagal tanpa mengeksekusinya. Di Bitcoin Core v28.0, ConnectBlock mengevaluasi parallel_script_checks = m_chainman.GetCheckQueue().HasThreads() (bernilai true bila worker_threads_num > 0). Bila HasThreads() false (worker_threads_num == 0, tidak ada thread pekerja tambahan), pvChecks bernilai nullptr sehingga CheckInputScripts() mengeksekusi CScriptCheck secara sinkron di dalam loop dan gagal sebelum UpdateCoins() transaksi tersebut. Bila HasThreads() true (jalur paralel dengan worker thread CCheckQueue), CheckInputScripts() mengisi vChecks dan control.Add(...) mengantrekannya sehingga UpdateCoins() mengubah CCoinsViewCache sementara lebih dulu sebelum control.Wait() mendeteksi kegagalan dan membuang cache tanpa flush.',
};

const MAPPING_NOTICE =
  'Status gerbang di atas adalah pemetaan edukatif dari verdict validateBlockConsensus() (yang mengevaluasi seluruh daftar cek model) ke empat gerbang Bitcoin Core v28.0 — bukan rekonstruksi eksekusi short-circuit internal mesin Bitcoin Core.';

const UNDO_SEMANTICS: UndoSemanticsNote = {
  cacheDiscard:
    'UpdateCoins() mengubah CCoinsViewCache sementara di dalam loop (termasuk coinbase i=0). Bila ConnectBlock gagal di tengah atau pada bad-cb-amount / control.Wait(), perubahan sementara cache langsung dibuang tanpa Flush(). Mekanisme undo TIDAK dipakai untuk membatalkan blok yang gagal.',
  undoRecording:
    'UpdateCoins() juga menyiapkan data undo untuk input yang dibelanjakan ke CTxUndo (i > 0), sedangkan WriteUndoDataForBlock() baru menulis file undo tersebut ke disk setelah bad-cb-amount dan control.Wait() lolos.',
  reorgDisconnect:
    'Penggunaan undo saat reorg (DisconnectBlock / DisconnectTip): file undo baru dibaca kembali hanya ketika blok yang sebelumnya sudah terhubung persisten perlu dilepas saat rantai pindah ke cabang ber-nChainWork lebih tinggi.',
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
    ? 'Semua gerbang lolos pada model ini. Di Core v28.0, pemrosesan transaksi di loop memanggil UpdateCoins() pada CCoinsViewCache (bahkan saat tugas skrip paralel masih menunggu control.Wait()), lalu setelah bad-cb-amount dan control.Wait() lolos, WriteUndoDataForBlock() menyimpan undo data untuk DisconnectTip saat reorg dan ConnectTip() me-flush cache ke state persisten. Ini tetap model simulasi — bukan bukti diterima Bitcoin Core.'
    : failedGate && failedCheck
      ? `${failedCheck.label}: ${failedCheck.detail} Pada tampilan alur simulasi ini, gerbang berikutnya tidak ditampilkan sebagai proses lanjutan dan UTXO set persisten tidak berubah${
          firstFailedGateId === 'state'
            ? scenario.stateFailureKind === 'coinbase-amount'
              ? ' — UpdateCoins sempat menulis output coinbase (+1 sat) dan transaksi reguler ke CCoinsViewCache sementara di loop sebelum bad-cb-amount gagal setelah loop; seluruh cache dibuang tanpa WriteUndoDataForBlock maupun flush (bukan rollback undo)'
              : scenario.stateFailureKind === 'script'
                ? ' — pada jalur paralel ketika CCheckQueue::HasThreads() bernilai true (worker_threads_num > 0, pvChecks != nullptr), UpdateCoins sempat mengubah CCoinsViewCache sementara di dalam loop sebelum control.Wait() gagal; cache dibuang tanpa WriteUndoDataForBlock maupun flush (sedangkan pada jalur sinkron saat HasThreads() false / pvChecks == nullptr, CheckInputScripts gagal sebelum UpdateCoins transaksi tersebut)'
                : ' — transaksi yang gagal pada CheckTxInputs() tidak menjalankan UpdateCoins(); setiap perubahan sementara cache dari transaksi sebelumnya dibuang tanpa flush'
            : ' — di Core, ConnectBlock tidak dijalankan ketika header atau badan blok sudah ditolak'
        }.`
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
    mappingNotice: MAPPING_NOTICE,
    undoSemantics: UNDO_SEMANTICS,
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
    phaseKind: 'persistent-before',
    title: '1 · UTXO set persisten sebelum blok',
    note: 'Kedua UTXO berada di state persisten sebelum ConnectBlock dijalankan (total 250.000.000 sat).',
    coins: [
      coinWith(COIN_A, 'available', 'Ada di UTXO set aktif'),
      coinWith(COIN_B, 'available', 'Ada di UTXO set aktif (coinbase matang umur 105)'),
    ],
  };

  if (applied) {
    return [
      before,
      {
        id: 'checking',
        phaseKind: 'checking',
        title: '2 · Loop tx: CheckTxInputs, BIP 68 & CheckInputScripts',
        note: 'Untuk tiap transaksi non-coinbase di loop, CheckTxInputs(), SequenceLocks(), dan (untuk semua tx) GetTransactionSigOpCost() diperiksa sebelum UpdateCoins(). Bila m_chainman.GetCheckQueue().HasThreads() bernilai true (worker_threads_num > 0, pvChecks != nullptr), CheckInputScripts() memasukkan CScriptCheck ke vChecks dan control.Add(...) mengantrekannya ke CCheckQueue sebelum hasil akhir skrip diketahui.',
        coins: [
          coinWith(COIN_A, 'checking', 'CheckTxInputs & SequenceLocks diperiksa; cek skrip diantrekan ke CCheckQueue'),
          coinWith(COIN_B, 'checking', 'CheckTxInputs (umur 105 ≥ 100) & SequenceLocks diperiksa; cek skrip diantrekan'),
        ],
      },
      {
        id: 'temp-cache',
        phaseKind: 'temp-cache',
        title: '3 · Loop tx: UpdateCoins ubah cache sementara (sebelum control.Wait)',
        note: 'UpdateCoins() dipanggil DI DALAM loop transaksi—termasuk coinbase (i=0, undoDummy) dan tx reguler (menyiapkan CTxUndo)—sebelum batas coinbase diperiksa dan sambil verifikasi skrip paralel masih menunggu control.Wait(). State ini hanya di CCoinsViewCache sementara, belum persisten.',
        coins: [
          coinWith(COIN_A, 'spent-temp', 'Dihapus sementara di cache oleh UpdateCoins; cek skrip paralel masih berjalan'),
          coinWith(COIN_B, 'spent-temp', 'Dihapus sementara di cache oleh UpdateCoins; cek skrip paralel masih berjalan'),
          coinWith(OUT_RECEIVER, 'created-temp', 'Output baru sementara di CCoinsViewCache (belum di-flush)'),
          coinWith(OUT_CHANGE, 'created-temp', 'Output kembalian sementara di CCoinsViewCache (belum di-flush)'),
          coinWith(OUT_COINBASE_VALID, 'created-temp', 'Iterasi i=0: output coinbase masuk cache sementara (tanpa CTxUndo)'),
        ],
      },
      {
        id: 'applied',
        phaseKind: 'persistent-after',
        title: '4 · bad-cb-amount & control.Wait() lolos → WriteUndoDataForBlock → flush',
        note: 'Setelah loop transaksi selesai, Core mengecek bad-cb-amount dan memanggil control.Wait() untuk memastikan seluruh skrip paralel berhasil. Baru setelah keduanya lolos, WriteUndoDataForBlock() menulis undo data ke disk (untuk DisconnectBlock saat reorg) dan ConnectTip() me-flush cache menjadi state persisten.',
        coins: [
          coinWith(COIN_A, 'spent', 'Berhasil dibelanjakan · undo ditulis ke disk oleh WriteUndoDataForBlock'),
          coinWith(COIN_B, 'spent', 'Berhasil dibelanjakan · undo ditulis ke disk oleh WriteUndoDataForBlock'),
          coinWith(OUT_RECEIVER, 'created', 'UTXO baru aktif di state persisten setelah flush'),
          coinWith(OUT_CHANGE, 'created', 'Output kembalian aktif di state persisten setelah flush'),
          coinWith(OUT_COINBASE_VALID, 'created', 'Coinbase persisten di state (terkunci 100 blok COINBASE_MATURITY)'),
        ],
      },
    ];
  }

  if (firstFailedGateId !== 'state') {
    return [
      before,
      {
        id: 'not-connected',
        phaseKind: 'not-entered',
        title: '2 · ConnectBlock tidak dimasuki — UTXO utuh',
        note: 'Penolakan terjadi sebelum transisi state (header/CheckBlock/ContextualCheckBlock). Tidak ada input yang diperiksa, tidak ada perubahan pada CCoinsViewCache, dan tidak ada undo data yang ditulis.',
        coins: [
          coinWith(COIN_A, 'available', 'Tetap tersedia di UTXO set persisten'),
          coinWith(COIN_B, 'available', 'Tetap tersedia di UTXO set persisten'),
        ],
      },
    ];
  }

  switch (scenario.stateFailureKind) {
    case 'missing-utxo':
      return [
        {
          id: 'before',
          phaseKind: 'persistent-before',
          title: '1 · State view sebelum ConnectBlock',
          note: 'UTXO-A ada di view aktif, sedangkan UTXO-B yang dirujuk input sudah tidak ada di view (sudah terpakai sebelumnya atau tidak pernah ada).',
          coins: [
            coinWith(COIN_A, 'available', 'Ada di UTXO set aktif'),
            coinWith(COIN_B, 'missing', 'Tidak ditemukan di view aktif'),
          ],
        },
        {
          id: 'checking',
          phaseKind: 'checking',
          title: '2 · CheckTxInputs gagal — UTXO tidak dibelanjakan',
          note: 'CheckTxInputs memeriksa ketersediaan setiap input sebelum UpdateCoins. Karena UTXO-B tidak ditemukan (bad-txns-inputs-missingorspent), transaksi gagal di sini dan tidak ada input yang berhasil dibelanjakan.',
          coins: [
            coinWith(COIN_A, 'checking', 'Sedang diperiksa — tidak pernah ditandai terpakai'),
            coinWith(COIN_B, 'missing', 'Gagal ditemukan di CheckTxInputs'),
          ],
        },
        {
          id: 'discarded',
          phaseKind: 'discarded',
          title: '3 · Blok ditolak — perubahan dibatalkan tanpa flush',
          note: 'ConnectBlock berhenti sebelum WriteUndoDataForBlock maupun flush. Seandainya transaksi sebelumnya dalam blok sempat menulis entri sementara ke CCoinsViewCache, perubahan sementara tersebut langsung dibuang — state persisten sama sekali tidak berubah.',
          coins: [
            coinWith(COIN_A, 'discarded', 'Perubahan dibatalkan — UTXO-A tetap tersedia di state persisten'),
            coinWith(COIN_B, 'missing', 'Tetap tidak ada; tidak ada output baru yang diterapkan'),
          ],
        },
      ];
    case 'script':
      return [
        before,
        {
          id: 'checking',
          phaseKind: 'checking',
          title: '2 · Loop tx: CheckInputScripts (FIXTURE) — jalur paralel CCheckQueue vs sinkron',
          note: 'Simulasi ini menggambarkan jalur paralel ketika m_chainman.GetCheckQueue().HasThreads() bernilai true (worker_threads_num > 0): CheckTxInputs() & SequenceLocks() lolos, lalu CheckInputScripts() menerima pvChecks = &vChecks, mengumpulkan CScriptCheck, dan control.Add(...) mengantrekannya ke CCheckQueue tanpa menunggu hasil akhir. (Sebaliknya, bila HasThreads() bernilai false karena worker_threads_num == 0—sehingga pvChecks bernilai nullptr—CheckInputScripts() mengeksekusi CScriptCheck secara sinkron di tempat dan menggagalkan transaksi sebelum UpdateCoins().)',
          coins: [
            coinWith(COIN_A, 'checking', 'CheckTxInputs lolos; skrip dimasukkan ke vChecks untuk CCheckQueue (HasThreads() true)'),
            coinWith(COIN_B, 'checking', 'FIXTURE: verifikasi skrip diantrekan lewat control.Add; hasil akhir menunggu control.Wait()'),
          ],
        },
        {
          id: 'temp-cache',
          phaseKind: 'temp-cache',
          title: '3 · Jalur paralel (HasThreads true): UpdateCoins ubah cache sementara sebelum control.Wait()',
          note: 'Pada jalur paralel (HasThreads() true, pvChecks != nullptr), UpdateCoins() dipanggil di dalam loop setelah CheckInputScripts() mengisi vChecks dan control.Add(...) mengantrekannya—sehingga CCoinsViewCache berubah sementara bahkan sebelum control.Wait() mengetahui skrip ini gagal! (Tahap cache sementara untuk tx gagal tidak terjadi pada mode sinkron saat HasThreads() false / pvChecks == nullptr.)',
          coins: [
            coinWith(COIN_A, 'spent-temp', 'Diubah sementara di cache sementara antrean skrip masih berjalan'),
            coinWith(COIN_B, 'spent-temp', 'Diubah sementara di cache sementara antrean skrip masih berjalan'),
            coinWith(OUT_RECEIVER, 'created-temp', 'Output sementara di CCoinsViewCache (hasil skrip belum diketahui)'),
            coinWith(OUT_CHANGE, 'created-temp', 'Output sementara di CCoinsViewCache (hasil skrip belum diketahui)'),
          ],
        },
        {
          id: 'discarded',
          phaseKind: 'discarded',
          title: '4 · control.Wait() gagal (FIXTURE) — perubahan cache dibuang',
          note: 'Setelah loop selesai, control.Wait() mendeteksi kegagalan skrip (FIXTURE) dan menggagalkan ConnectBlock sebelum WriteUndoDataForBlock() maupun flush. Seluruh perubahan cache sementara dibuang tanpa memakai undo data; state persisten tetap utuh.',
          coins: [
            coinWith(COIN_A, 'discarded', 'Cache dibuang — UTXO-A tetap tersedia di state persisten'),
            coinWith(COIN_B, 'discarded', 'Cache dibuang — UTXO-B tetap tersedia di state persisten'),
            coinWith(OUT_RECEIVER, 'discarded', 'Dibatalkan — tidak pernah menjadi UTXO persisten'),
            coinWith(OUT_CHANGE, 'discarded', 'Dibatalkan — tidak pernah menjadi UTXO persisten'),
          ],
        },
      ];
    case 'value':
      return [
        before,
        {
          id: 'checking',
          phaseKind: 'checking',
          title: '2 · CheckTxInputs menolak nilai — gagal sebelum UpdateCoins',
          note: 'CheckTxInputs() memeriksa konservasi nilai sebelum CheckInputScripts() maupun UpdateCoins() untuk transaksi ini. Total output (260.000.000 sat) melebihi input (250.000.000 sat), sehingga UpdateCoins() tidak pernah dipanggil untuk transaksi ini.',
          coins: [
            coinWith(COIN_A, 'checking', 'Sedang diperiksa — tidak dibelanjakan'),
            coinWith(COIN_B, 'checking', 'Gagal cek nilai di CheckTxInputs (bad-txns-in-belowout)'),
          ],
        },
        {
          id: 'discarded',
          phaseKind: 'discarded',
          title: '3 · Nilai melampaui input — perubahan dibatalkan',
          note: 'Transaksi ditolak sebelum UpdateCoins(); perubahan cache sementara dari transaksi sebelumnya (bila ada di blok multi-transaksi) dibuang tanpa WriteUndoDataForBlock() maupun flush, dan tidak ada output baru yang masuk ke UTXO set persisten.',
          coins: [
            coinWith(COIN_A, 'discarded', 'Perubahan dibatalkan — UTXO-A tetap tersedia di state persisten'),
            coinWith(COIN_B, 'discarded', 'Perubahan dibatalkan — UTXO-B tetap tersedia di state persisten'),
          ],
        },
      ];
    case 'coinbase-amount':
      return [
        before,
        {
          id: 'temp-cache',
          phaseKind: 'temp-cache',
          title: '2 · Loop tx (termasuk coinbase i=0): UpdateCoins ubah cache sementara',
          note: 'Di dalam loop ConnectBlock(), Core memanggil UpdateCoins() untuk transaksi coinbase (i=0, memakai undoDummy) dan juga transaksi reguler (i>0, mengisi CTxUndo) sebelum pemeriksaan bad-cb-amount dijalankan setelah loop. Jadi output coinbase berlebih maupun UTXO reguler sama-sama sempat berada di CCoinsViewCache sementara.',
          coins: [
            coinWith(OUT_COINBASE_EXCESS, 'created-temp', 'Iterasi i=0: output coinbase (+1 sat berlebih) masuk cache sementara'),
            coinWith(COIN_A, 'spent-temp', 'Terpakai sementara di CCoinsViewCache (belum persisten)'),
            coinWith(COIN_B, 'spent-temp', 'Terpakai sementara di CCoinsViewCache (belum persisten)'),
            coinWith(OUT_RECEIVER, 'created-temp', 'Output sementara di cache (belum di-flush)'),
            coinWith(OUT_CHANGE, 'created-temp', 'Output sementara di cache (belum di-flush)'),
          ],
        },
        {
          id: 'discarded',
          phaseKind: 'discarded',
          title: '3 · bad-cb-amount setelah loop — seluruh cache (termasuk coinbase) dibuang',
          note: 'Setelah loop transaksi selesai, block.vtx[0]->GetValueOut() > blockReward gagal sebesar 1 satoshi. ConnectBlock berhenti sebelum control.Wait(), sebelum WriteUndoDataForBlock(), dan sebelum flush: seluruh perubahan sementara cache—termasuk output coinbase—dibuang tanpa mekanisme undo, sehingga state persisten tetap utuh.',
          coins: [
            coinWith(OUT_COINBASE_EXCESS, 'discarded', 'Dibatalkan — output coinbase berlebih tidak pernah menjadi UTXO persisten'),
            coinWith(COIN_A, 'discarded', 'Perubahan cache dibuang — UTXO-A tetap ada di state persisten'),
            coinWith(COIN_B, 'discarded', 'Perubahan cache dibuang — UTXO-B tetap ada di state persisten'),
            coinWith(OUT_RECEIVER, 'discarded', 'Dibatalkan — tidak pernah menjadi UTXO persisten'),
            coinWith(OUT_CHANGE, 'discarded', 'Dibatalkan — tidak pernah menjadi UTXO persisten'),
          ],
        },
      ];
  }
  return [before];
}

