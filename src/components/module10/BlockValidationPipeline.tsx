import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, GitBranch, ShieldCheck, XCircle } from 'lucide-react';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import {
  buildValidationPipeline,
  VALIDATION_SCENARIOS,
  type UtxoCoinView,
  type ValidationScenarioId,
} from './validationPipelineModel';

const fmt = new Intl.NumberFormat('id-ID');

const COIN_STATUS_STYLE: Record<UtxoCoinView['status'], string> = {
  available: 'border-line bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
  checking: 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200',
  spent: 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200',
  'spent-temp': 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  created: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
  'created-temp': 'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
  missing: 'border-red-400 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200',
  discarded: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-200',
};

const COIN_STATUS_LABEL: Record<UtxoCoinView['status'], string> = {
  available: 'Tersedia (persisten)',
  checking: 'Sedang diperiksa (belum dibelanjakan)',
  spent: 'Berhasil dibelanjakan (UpdateCoins)',
  'spent-temp': 'Terpakai sementara (cache)',
  created: 'UTXO baru (persisten)',
  'created-temp': 'Output sementara (cache)',
  missing: 'Tidak ditemukan',
  discarded: 'Perubahan dibatalkan (persisten utuh)',
};

export function BlockValidationPipeline() {
  const [scenarioId, setScenarioId] = useState<ValidationScenarioId>('valid');
  const result = useMemo(() => buildValidationPipeline(scenarioId), [scenarioId]);
  const failedGate = result.gates.find((g) => g.status === 'failed');

  return (
    <section aria-label="Peta gerbang validasi blok Bitcoin" className="min-w-0">
      <div className="rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-deep dark:text-amber-300">
          <GitBranch className="h-4 w-4" aria-hidden="true" />
          <span>Simulasi Interaktif · Lanjutan</span>
        </div>
        <h3 className="mt-1.5 text-lg font-bold text-ink dark:text-slate-100 sm:text-xl">
          Peta Gerbang Validasi Blok — dari Header, CheckBlock, hingga ConnectBlock
        </h3>
        <p className="mt-2 min-w-0 text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
          <strong>Apa yang dilihat:</strong> pemetaan edukatif dari verdict{' '}
          <code className="font-mono">validateBlockConsensus()</code> ke empat gerbang validasi Bitcoin Core{' '}
          <strong>v28.0</strong> (<code className="font-mono">src/validation.cpp</code>).{' '}
          <strong>Mengapa penting:</strong> header dapat diterima jauh sebelum blok dihubungkan, dan dalam alur Core
          perubahan UTXO hanya menjadi persisten setelah <code className="font-mono">ConnectBlock</code> lolos seluruh
          ceknya. <strong>Bagaimana membaca:</strong> pilih skenario, lalu ikuti keempat gerbangnya — bila terjadi
          kegagalan, gerbang setelah titik gagal diberi label{' '}
          <em>Tidak dilanjutkan di simulasi</em> (pemetaan visual alur belajar, bukan rekonstruksi eksekusi
          short-circuit internal mesin Bitcoin Core), dan timeline UTXO membedakan antara pemeriksaan input, cache
          sementara, dan state persisten.
        </p>

        <SimulatorAudioGuide
          moduleLabel="Modul 10 · Peta Gerbang Validasi Blok"
          steps={[
            {
              id: 'valpipe-1',
              title: 'Langkah 1 · Pilih skenario dan lihat pemetaan gerbangnya',
              spokenText: result.applied
                ? `Skenario blok valid: keempat gerbang dipetakan lolos pada model simulasi ini, dari header sampai ConnectBlock.`
                : `Skenario terpilih dipetakan gagal di ${failedGate?.numberLabel} ${failedGate?.title} dengan reject code ${result.firstRejectCode}. Pada alur simulasi ini, gerbang berikutnya tidak ditampilkan sebagai proses lanjutan.`,
            },
            {
              id: 'valpipe-2',
              title: 'Langkah 2 · Bedakan pemeriksaan input, UpdateCoins di cache sementara, & flush persisten',
              spokenText: result.applied
                ? `Di dalam loop transaksi, CheckTxInputs memeriksa input lalu pada jalur paralel (saat CCheckQueue::HasThreads() bernilai true, worker_threads_num lebih dari nol) CheckInputScripts mengisi vChecks lewat control.Add sehingga UpdateCoins langsung memperbarui cache sementara—termasuk output coinbase i=0—sebelum control.Wait dan batas coinbase selesai. Setelah keduanya lolos, WriteUndoDataForBlock menulis data undo ke disk untuk kebutuhan DisconnectBlock saat reorg, baru ConnectTip me-flush cache ke state persisten.`
                : `Pada kegagalan ini UTXO set persisten tidak berubah${result.firstFailedGateId === 'state' ? (scenarioId === 'script-fail' ? ', karena pada simulasi jalur paralel (CCheckQueue::HasThreads() true, pvChecks non-null) perubahan sementara dari UpdateCoins dibuang saat control.Wait gagal tanpa WriteUndoDataForBlock maupun flush; sedangkan pada jalur sinkron saat HasThreads() false (pvChecks nullptr), CheckInputScripts gagal di loop sebelum UpdateCoins' : ', karena setiap perubahan sementara pada CCoinsViewCache—termasuk dari UpdateCoins sebelum bad-cb-amount gagal—langsung dibuang tanpa WriteUndoDataForBlock maupun flush') : ''}.`,
            },
            {
              id: 'valpipe-3',
              title: 'Langkah 3 · Pemetaan edukatif di atas model simulasi',
              spokenText: `Panel ini memetakan laporan validateBlockConsensus() ke alur gerbang Core v28.0, bukan menjalankan node Bitcoin Core.`,
            },
          ]}
          bitcoinComparison="Gerbang mengikuti alur Bitcoin Core v28.0: AcceptBlockHeader (CheckBlockHeader + ContextualCheckBlockHeader) saat header diterima, CheckBlock (ukuran pra-witness & legacy sigops) + ContextualCheckBlock (nLockTime BIP 113, BIP 34, witness commitment, bobot penuh 4M WU) saat badan blok diterima, lalu ConnectBlock saat blok menjadi tip terbaik: loop per tx (CheckTxInputs, BIP 68 SequenceLocks, GetTransactionSigOpCost <= 80.000, CheckInputScripts [eksekusi sinkron langsung bila CCheckQueue::HasThreads() false / pvChecks == nullptr, atau masukkan ke vChecks lewat control.Add bila HasThreads() true], lalu UpdateCoins pada CCoinsViewCache termasuk coinbase i=0), diikuti pasca-loop bad-cb-amount, control.Wait(), WriteUndoDataForBlock(), dan flush cache di ConnectTip."
        />

        <div className="mt-5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Skenario blok
          </span>
          <div className="mt-2 grid min-w-0 grid-cols-1 gap-1.5 min-[480px]:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Skenario validasi blok">
            {VALIDATION_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                id={`valpipe-scenario-${s.id}`}
                aria-pressed={scenarioId === s.id}
                onClick={() => setScenarioId(s.id)}
                className={`min-h-[44px] min-w-0 rounded-lg px-3 py-2 text-left text-xs font-semibold leading-tight transition [overflow-wrap:anywhere] ${
                  scenarioId === s.id
                    ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="mt-2 min-w-0 text-xs leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
            {result.scenario.description}
          </p>
        </div>

        <ol className="mt-5 space-y-0" aria-label="Empat gerbang validasi blok">
          {result.gates.map((gate, gateIdx) => (
            <li key={gate.id} className="relative min-w-0 pb-3 last:pb-0">
              {gateIdx < result.gates.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-0 left-[19px] top-10 w-px bg-line dark:bg-slate-700" />
              )}
              <div
                className={`relative min-w-0 rounded-xl border p-4 ${
                  gate.status === 'failed'
                    ? 'border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30'
                    : gate.status === 'not-run'
                      ? 'border-line bg-slate-50 opacity-75 dark:border-slate-800 dark:bg-slate-800/50'
                      : 'border-line bg-white dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      gate.status === 'failed'
                        ? 'bg-rose-600 text-white'
                        : gate.status === 'passed'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                    }`}
                    aria-hidden="true"
                  >
                    {gate.numberLabel.replace('Gerbang ', 'G')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-ink dark:text-slate-100">
                      {gate.numberLabel} · {gate.title}
                    </div>
                    <div className="min-w-0 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {gate.coreFunction}
                    </div>
                  </div>
                  <span
                    className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      gate.status === 'failed'
                        ? 'bg-rose-600 text-white'
                        : gate.status === 'passed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {gate.status === 'failed' ? (
                      <><XCircle className="h-3 w-3" aria-hidden="true" /> Titik gagal</>
                    ) : gate.status === 'passed' ? (
                      <><CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Lolos</>
                    ) : (
                      'Tidak dilanjutkan di simulasi'
                    )}
                  </span>
                </div>
                <p className="mt-2 min-w-0 text-[11px] leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
                  {gate.timing}
                </p>
                <ul className="mt-3 space-y-2">
                  {gate.checks.map((chk) => (
                    <li key={chk.id} className="flex min-w-0 items-start gap-2">
                      {chk.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{chk.label}</span>{' '}
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                            chk.evidence === 'computed'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {chk.evidence === 'computed' ? 'DIHITUNG' : 'FIXTURE'}
                        </span>
                        {!chk.passed && gate.status === 'failed' && (
                          <span className="ml-1 break-all font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300">
                            {chk.rejectCode}
                          </span>
                        )}
                        <span className="block min-w-0 text-[11px] leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
                          {chk.detail}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 min-w-0 border-t border-line pt-2 text-[11px] leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:border-slate-700 dark:text-slate-300">
                  {gate.status === 'passed' ? gate.passedNote : gate.status === 'failed' ? gate.failedNote : gate.notRunNote}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-3 min-w-0 rounded-lg border border-line bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          <strong>Catatan pemetaan gerbang:</strong> {result.mappingNotice}
        </p>

        <div className="mt-5 min-w-0">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink dark:text-slate-100">
            <Coins className="h-4 w-4 text-brand-deep dark:text-amber-300" aria-hidden="true" />
            Timeline UTXO — dari pemeriksaan input hingga cache &amp; state persisten
          </h4>
          <div
            className={`mt-2 grid min-w-0 gap-2 ${
              result.utxoTimeline.length === 4 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-3'
            }`}
          >
            {result.utxoTimeline.map((stage) => (
              <div key={stage.id} className="min-w-0 rounded-xl border border-line bg-surface-soft p-3 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-xs font-bold text-ink [overflow-wrap:anywhere] dark:text-slate-100">{stage.title}</div>
                <ul className="mt-2 space-y-1.5">
                  {stage.coins.map((coin) => (
                    <li
                      key={coin.id}
                      className={`min-w-0 rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight ${COIN_STATUS_STYLE[coin.status]}`}
                    >
                      <span className="block min-w-0 [overflow-wrap:anywhere] font-semibold">{coin.label}</span>
                      <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono">{fmt.format(coin.amountSat)} sat</span>
                        <span className="font-bold">{COIN_STATUS_LABEL[coin.status]}</span>
                      </span>
                      {coin.detail && (
                        <span className="mt-0.5 block min-w-0 text-[10px] opacity-85 [overflow-wrap:anywhere]">
                          {coin.detail}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 min-w-0 text-[11px] leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
                  {stage.note}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 grid min-w-0 gap-2 rounded-xl border border-line bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 lg:grid-cols-3">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <div className="font-bold text-slate-900 dark:text-slate-100">1. Cache sementara (UpdateCoins) dibuang saat gagal</div>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">{result.undoSemantics.cacheDiscard}</p>
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <div className="font-bold text-slate-900 dark:text-slate-100">2. Undo disiapkan &amp; ditulis setelah lolos (WriteUndoDataForBlock)</div>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">{result.undoSemantics.undoRecording}</p>
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <div className="font-bold text-slate-900 dark:text-slate-100">3. Undo dipakai hanya saat reorg (DisconnectBlock)</div>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">{result.undoSemantics.reorgDisconnect}</p>
            </div>
          </div>
        </div>

        <div
          className={`mt-4 flex min-w-0 items-start gap-2 rounded-xl border p-4 ${
            result.applied
              ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
              : 'border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40'
          }`}
          role="status"
        >
          {result.applied ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-ink dark:text-slate-100">{result.outcomeTitle}</div>
            <p className="mt-1 min-w-0 text-xs leading-relaxed text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
              {result.outcomeNote}
            </p>
          </div>
        </div>

        <details className="mt-4 min-w-0 rounded-xl border border-line p-4 dark:border-slate-700">
          <summary className="flex min-h-[32px] cursor-pointer items-center gap-2 text-sm font-semibold text-ink dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
            Catatan akurasi alur Core v28.0 &amp; batas model ini
          </summary>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              Urutan waktu Core tidak berjalan dalam satu fungsi linear tunggal: cek header (Gerbang 0) terjadi di{' '}
              <code className="font-mono">AcceptBlockHeader</code>, <code className="font-mono">CheckBlock</code> +
              {' '}<code className="font-mono">ContextualCheckBlock</code> saat badan blok diterima, dan{' '}
              <code className="font-mono">ConnectBlock</code> hanya saat blok menjadi tip terbaik lewat{' '}
              <code className="font-mono">ConnectTip</code>.
            </li>
            <li>
              <code className="font-mono">ConnectBlock</code> memeriksa ulang <code className="font-mono">CheckBlock</code>,
              tetapi tidak memanggil ulang <code className="font-mono">ContextualCheckBlock</code>. Pemeriksaan juga
              dapat dilewati karena cache (<code className="font-mono">fChecked</code>, cache Merkle root dan skrip)
              atau jalur assumevalid — panel ini tidak memodelkan jalur-jalur tersebut.
            </li>
            <li>
              Penempatan di panel ini mengikuti posisi fungsi pada Bitcoin Core v28.0 (
              <code className="font-mono">GetBlockWeight</code> di{' '}
              <code className="font-mono">ContextualCheckBlock</code>,{' '}
              <code className="font-mono">GetTransactionSigOpCost</code> di{' '}
              <code className="font-mono">ConnectBlock</code>), sementara verdict tetap bersumber dari{' '}
              <code className="font-mono">validateBlockConsensus()</code> (<code className="font-mono">src/crypto/consensus.ts</code>)
              tanpa mengubah hasil konsensusnya. Perlu dicatat bahwa <code className="font-mono">final-tx</code> di{' '}
              <code className="font-mono">consensus.ts</code> masih menggabungkan teks <code className="font-mono">nLockTime</code> dan{' '}
              <code className="font-mono">BIP 68</code>, padahal di Core v28.0 <code className="font-mono">SequenceLocks</code> (BIP 68)
              berjalan di <code className="font-mono">ConnectBlock</code> karena memerlukan tinggi/MTP UTXO.
            </li>
            <li>
              Pemeriksaan skrip adalah <strong>FIXTURE</strong>: model tidak mengeksekusi script input. Alasan
              penolakan lain (input hilang, nilai, coinbase) berasal dari angka/boolean fixture simulator, kecuali
              bila caller menyediakan header/txid asli (badge DIHITUNG).
            </li>
            {result.notImplemented.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
