import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowRight, CheckCircle2, Wallet } from 'lucide-react';
import { buildPracticeTransaction, formatSatoshisToBtc, type PracticeUtxo } from '../../crypto/tx';
import { MODULE4_PRACTICE_UTXOS } from '../../data/module4Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { computeUtxoSetPreview, DUST_CHANGE_MIN_SAT } from './utxoSetModel';

const RECIPIENT_ADDRESS = 'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5';
const CHANGE_ADDRESS = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';

function fmtSat(amountSat: bigint): string {
  return `${amountSat.toLocaleString('id-ID')} sat`;
}

function shortOutpoint(coin: PracticeUtxo): string {
  return `${coin.txid.slice(0, 12)}…:${coin.vout}`;
}

type BadgeTone = 'amber' | 'emerald' | 'slate' | 'sky' | 'red';

function Badge({ tone, children }: { tone: BadgeTone; children: string }) {
  const classes: Record<BadgeTone, string> = {
    amber:
      'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200',
    emerald:
      'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200',
    slate:
      'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
    sky: 'border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200',
    red: 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300',
  };
  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${classes[tone]}`}
    >
      {children}
    </span>
  );
}

export function UtxoSetVisualizer() {
  const coins = MODULE4_PRACTICE_UTXOS;
  const [selectedIds, setSelectedIds] = useState<string[]>(['utxo-1']);
  const [sendSatStr, setSendSatStr] = useState<string>('15000000');
  const [feeSatStr, setFeeSatStr] = useState<string>('1500');

  const toggleCoin = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const amounts = useMemo(() => {
    try {
      return {
        sendSat: sendSatStr.trim() ? BigInt(sendSatStr.trim()) : 0n,
        feeSat: feeSatStr.trim() ? BigInt(feeSatStr.trim()) : 0n,
        parseError: null as string | null,
      };
    } catch {
      return { sendSat: 0n, feeSat: 0n, parseError: 'Masukkan angka satoshi bulat tanpa koma/titik.' };
    }
  }, [sendSatStr, feeSatStr]);

  const preview = useMemo(
    () =>
      amounts.parseError
        ? null
        : computeUtxoSetPreview(coins, selectedIds, amounts.sendSat, amounts.feeSat),
    [coins, selectedIds, amounts]
  );

  // Transaksi berikutnya dirakit nyata oleh builder yang sama dengan tab
  // "Rakit Transaksi UTXO" — TXID/outpoint kembalian di bawah adalah hasil hash binernya.
  const builtTx = useMemo(() => {
    if (!preview?.valid) return null;
    return buildPracticeTransaction({
      selectedUtxos: preview.selectedCoins,
      recipientAddress: RECIPIENT_ADDRESS,
      sendSat: amounts.sendSat,
      feeSat: amounts.feeSat,
      changeAddress: CHANGE_ADDRESS,
      version: 2,
      locktime: 0,
      enableRbf: true,
      includeSampleWitness: true,
    });
  }, [preview, amounts.sendSat, amounts.feeSat]);

  const newChangeOutpoint =
    preview?.valid && preview.changeIncluded && builtTx?.valid && builtTx.parsed?.outputs.length
      ? `${builtTx.parsed.txid}:1`
      : null;

  const audioSteps = [
    {
      id: 'utxoset-pilih',
      title: 'Langkah 1 · Pilih Koin yang Dibelanjakan Utuh',
      spokenText:
        preview && preview.selectedCoins.length > 0
          ? `Anda memilih ${preview.selectedCoins.length} koin dengan total ${fmtSat(preview.totalSelectedSat)}. Setiap koin dibelanjakan utuh — tidak bisa dipotong separuh — dan hilang dari himpunan UTXO wallet setelah transaksi terkonfirmasi.`
          : 'Pilih minimal satu koin UTXO pada kolom Sebelum untuk mulai membentuk transaksi berikutnya.',
    },
    {
      id: 'utxoset-kekekalan',
      title: 'Langkah 2 · Persamaan Kekekalan Nilai',
      spokenText:
        preview?.valid
          ? `Total koin terpilih ${fmtSat(preview.totalSelectedSat)} sama dengan yang dikirim ${fmtSat(amounts.sendSat)} ditambah fee penambang ${fmtSat(preview.effectiveFeeSat)}${
              preview.changeIncluded
                ? ` ditambah kembalian ${fmtSat(preview.rawChangeSat)} yang menjadi UTXO baru.`
                : ` — kembalian di bawah ${fmtSat(DUST_CHANGE_MIN_SAT)} digabung ke fee, jadi tidak ada UTXO baru.`
            }`
          : 'Periksa kembali pilihan koin dan jumlah kirim: total terpilih harus menutup kirim ditambah fee.',
    },
    {
      id: 'utxoset-sesudah',
      title: 'Langkah 3 · Himpunan Sesudahnya',
      spokenText:
        preview?.valid
          ? `Sesudah transaksi, wallet menyisakan ${preview.remainingCoins.length} koin lama${preview.changeIncluded ? ' ditambah satu koin kembalian baru' : ''}, dengan total ${fmtSat(preview.walletTotalAfterSat)}. Koin yang terpilih ditandai terpakai dan keluar dari himpunan.`
          : 'Kolom Sesudah akan terbentuk setelah pilihan koin dan jumlah valid.',
    },
  ];

  return (
    <section
      aria-label="Peta evolusi UTXO set"
      className="border-b border-line dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="min-w-0">
          <div className="text-xs font-medium text-brand-deep dark:text-amber-300">
            Simulasi Interaktif · Lanjutan
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-slate-100 sm:text-3xl">
            Peta Evolusi UTXO Set: Satu Transaksi Mengubah Himpunan
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft dark:text-slate-400">
            Transaksi baru tidak mengubah “saldo” — ia{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">
              menghapus koin lama dan mencetak koin baru
            </strong>
            .
            Pilih koin pada kolom Sebelum, atur kirim dan fee, lalu lihat himpunan sesudahnya:
            koin terpilih hilang, kembalian (bila lolos ambang dust contoh) muncul sebagai UTXO baru
            dengan outpoint sungguhan dari transaksi yang dirakit simulator.
          </p>
        </div>

        <div className="mt-6">
          <SimulatorAudioGuide
            moduleLabel="Modul 04 · Peta Evolusi UTXO Set"
            steps={audioSteps}
            bitcoinComparison="Di Bitcoin Core, himpunan UTXO nyata disimpan node dalam coins view (src/coins.h, CCoinsViewCache): setiap transaksi terkonfirmasi menghapus entri coin yang dihabiskan dan menambahkan entri baru untuk outputnya. Di sini outpoint koin awal adalah outpoint latihan yang sama dengan tab perakit, sedangkan transaksi berikutnya dirakit dan di-hash oleh buildPracticeTransaction yang sama — jadi TXID dan outpoint kembalian baru adalah hasil perhitungan binernya, bukan ilustrasi."
          />
        </div>

        {/* Kontrol transaksi berikutnya */}
        <div className="mt-6 rounded-2xl border border-line dark:border-slate-800 bg-surface-soft dark:bg-slate-950 p-4 shadow-card sm:p-5">
          <div className="text-sm font-semibold text-ink dark:text-slate-100">
            Atur Transaksi Berikutnya
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="utxoset-send-sat" className="block text-xs font-medium text-ink-soft dark:text-slate-300">
                Jumlah Kirim ke Penerima (satoshi)
              </label>
              <input
                id="utxoset-send-sat"
                type="number"
                min={1}
                step={10000}
                value={sendSatStr}
                onChange={(e) => setSendSatStr(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-sm text-ink dark:text-slate-100 focus:border-brand focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="utxoset-fee-sat" className="block text-xs font-medium text-ink-soft dark:text-slate-300">
                Fee Penambang yang Diminta (satoshi)
              </label>
              <input
                id="utxoset-fee-sat"
                type="number"
                min={0}
                step={100}
                value={feeSatStr}
                onChange={(e) => setFeeSatStr(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-sm text-ink dark:text-slate-100 focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div aria-live="polite" className="mt-3 min-w-0">
            {amounts.parseError ? (
              <p className="flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> {amounts.parseError}
              </p>
            ) : preview?.valid ? (
              <p className="rounded-lg border border-line dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                {fmtSat(preview.totalSelectedSat)} terpilih = kirim {fmtSat(amounts.sendSat)} + fee{' '}
                {fmtSat(preview.effectiveFeeSat)}
                {preview.changeIncluded
                  ? ` + kembalian ${fmtSat(preview.rawChangeSat)}`
                  : ` (kembalian ${fmtSat(preview.rawChangeSat)} < ${fmtSat(DUST_CHANGE_MIN_SAT)} digabung ke fee)`}
              </p>
            ) : (
              <p className="flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> {preview?.error}
              </p>
            )}
          </div>
        </div>

        {/* Sebelum → Sesudah */}
        <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* SEBELUM */}
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-950 p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink dark:text-slate-100">
                <Wallet className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
                Sebelum — UTXO Set Wallet
              </h3>
              <span className="font-mono text-xs font-semibold text-ink dark:text-slate-200">
                total {preview ? fmtSat(preview.walletTotalBeforeSat) : '—'}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
              Centang koin yang akan dibelanjakan oleh transaksi berikutnya.
            </p>
            <div className="mt-3 space-y-2.5">
              {coins.map((coin) => {
                const checked = selectedIds.includes(coin.id);
                return (
                  <div
                    key={coin.id}
                    className={`min-w-0 rounded-xl border p-3.5 ${
                      checked
                        ? 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/30'
                        : 'border-line dark:border-slate-800 bg-surface-soft dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <label
                        htmlFor={`utxoset-coin-${coin.id}`}
                        className="min-w-0 cursor-pointer text-xs font-bold leading-snug text-ink dark:text-slate-100 [overflow-wrap:anywhere]"
                      >
                        {coin.label}
                      </label>
                      <Badge tone={checked ? 'amber' : 'slate'}>{checked ? 'Dipakai tx berikutnya' : 'Tetap di set'}</Badge>
                    </div>
                    <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                      <input
                        id={`utxoset-coin-${coin.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCoin(coin.id)}
                        className="h-4 w-4 shrink-0 accent-amber-700"
                      />
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                        {shortOutpoint(coin)} · {coin.type}
                      </span>
                      <span className="font-mono text-xs font-bold text-ink dark:text-slate-100">
                        {fmtSat(coin.amountSat)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PANAH */}
          <div className="flex items-center justify-center py-1 lg:self-center lg:py-0" aria-hidden="true">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line dark:border-slate-700 bg-surface-soft dark:bg-slate-900 text-brand-deep dark:text-amber-300">
              <ArrowDown className="h-5 w-5 lg:hidden" />
              <ArrowRight className="hidden h-5 w-5 lg:block" />
            </span>
          </div>

          {/* SESUDAH */}
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-950 p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink dark:text-slate-100">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                Sesudah — UTXO Set Wallet
              </h3>
              <span className="font-mono text-xs font-semibold text-ink dark:text-slate-200">
                total {preview?.valid ? fmtSat(preview.walletTotalAfterSat) : '—'}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
              Hasil menerapkan transaksi berikutnya pada himpunan di kiri.
            </p>

            {!preview?.valid ? (
              <div className="mt-3 rounded-xl border border-dashed border-line dark:border-slate-700 p-4 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
                Pratinjau sesudah belum terbentuk — perbaiki pilihan koin atau jumlah pada kontrol di
                atas, lalu kolom ini akan terisi otomatis.
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {preview.remainingCoins.map((coin) => (
                  <div
                    key={`after-${coin.id}`}
                    className="min-w-0 rounded-xl border border-line dark:border-slate-800 bg-surface-soft dark:bg-slate-900 p-3.5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <span className="min-w-0 text-xs font-bold leading-snug text-ink dark:text-slate-100 [overflow-wrap:anywhere]">
                        {coin.label}
                      </span>
                      <Badge tone="emerald">Tetap tersedia</Badge>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      {shortOutpoint(coin)} · {coin.type} ·{' '}
                      <span className="font-bold text-ink dark:text-slate-100">{fmtSat(coin.amountSat)}</span>
                    </div>
                  </div>
                ))}

                {preview.selectedCoins.map((coin) => (
                  <div
                    key={`spent-${coin.id}`}
                    className="min-w-0 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/20 p-3.5 opacity-80"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <span className="min-w-0 text-xs font-bold leading-snug text-slate-600 dark:text-slate-300 [overflow-wrap:anywhere]">
                        {coin.label}
                      </span>
                      <Badge tone="red">Habis terpakai</Badge>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      {shortOutpoint(coin)} · dahulu {fmtSat(coin.amountSat)} — kini keluar dari set
                    </div>
                  </div>
                ))}

                <div className="min-w-0 rounded-xl border border-dashed border-sky-300 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/20 p-3.5">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <span className="min-w-0 text-xs font-bold leading-snug text-sky-950 dark:text-sky-100 [overflow-wrap:anywhere]">
                      Output #0 · Penerima (alamat eksternal)
                    </span>
                    <Badge tone="sky">Keluar dari wallet</Badge>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                    {fmtSat(amounts.sendSat)} → {RECIPIENT_ADDRESS}
                  </div>
                </div>

                {preview.changeIncluded ? (
                  <div className="min-w-0 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 p-3.5">
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <span className="min-w-0 text-xs font-bold leading-snug text-emerald-950 dark:text-emerald-100 [overflow-wrap:anywhere]">
                        Output #1 · Kembalian — UTXO baru
                      </span>
                      <Badge tone="emerald">Baru masuk set</Badge>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-emerald-900 dark:text-emerald-200 break-all">
                      {newChangeOutpoint ?? '—'} · {fmtSat(preview.rawChangeSat)}
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-line dark:border-slate-700 bg-surface-soft dark:bg-slate-900 p-3.5 text-xs leading-relaxed text-ink-soft dark:text-slate-300">
                    Kembalian {fmtSat(preview.rawChangeSat)} berada di bawah ambang dust contoh (
                    {fmtSat(DUST_CHANGE_MIN_SAT)}), sehingga tidak dibuatkan UTXO baru — nilainya
                    bergabung ke fee. (Ambang dust adalah kebijakan relay, bukan konsensus.)
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Detail teknis */}
        <details className="mt-6 rounded-2xl border border-line dark:border-slate-800 bg-surface-soft dark:bg-slate-950 p-4 shadow-card sm:p-5">
          <summary className="cursor-pointer text-sm font-semibold text-brand-deep dark:text-amber-300">
            Detail teknis: outpoint baru, TXID transaksi berikutnya, dan persamaan kekekalan
          </summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 [overflow-wrap:anywhere]">
            <li>
              Persamaan: total terpilih (
              {preview ? fmtSat(preview.totalSelectedSat) : '—'}) = kirim (
              {fmtSat(amounts.sendSat)}) + fee efektif (
              {preview ? fmtSat(preview.effectiveFeeSat) : '—'})
              {preview?.changeIncluded ? ` + kembalian ${fmtSat(preview.rawChangeSat)}` : ''}.
            </li>
            <li>
              TXID transaksi berikutnya (dihash dari byte transaksi yang dirakit):{' '}
              {builtTx?.valid && builtTx.parsed ? builtTx.parsed.txid : 'belum terbentuk'}
            </li>
            {builtTx?.parsed?.isSegwit ? (
              <li>WTXID (termasuk witness): {builtTx.parsed.wtxid}</li>
            ) : null}
            <li>
              Outpoint kembalian baru: {newChangeOutpoint ?? '(tidak ada — lihat catatan dust di atas)'}
            </li>
            <li>
              Total wallet sebelum {preview ? fmtSat(preview.walletTotalBeforeSat) : '—'} → sesudah{' '}
              {preview?.valid ? fmtSat(preview.walletTotalAfterSat) : '—'}; selisih keluar dari wallet
              adalah kirim ke penerima.
            </li>
          </ul>
        </details>
      </div>
    </section>
  );
}
