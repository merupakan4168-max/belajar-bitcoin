import { ArrowUpRight, Cpu, Layers3, Replace, ShieldAlert } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM8() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Mempool, Weight, dan Fee Rate */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Mempool &amp; Pasar Ruang Blok (4.000.000 Weight Unit)
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Mengapa Biaya Bitcoin Dihitung per vByte (sat/vB), Bukan Persentase Nilai Koin
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Saat Anda mengirim Bitcoin, transaksi Anda tidak langsung masuk ke blockchain. Ia
              dikirim ke jaringan P2P dan masuk ke ruang tunggu sementara milik tiap node bernama{' '}
              <TermTip moduleId={8} termId="mempool"><strong className="font-semibold text-slate-900 dark:text-slate-100">mempool (memory pool)</strong></TermTip>.
              Setiap node menjaga mempool masing-masing di RAM dengan batas default{' '}
              <code className="font-mono">300 MB</code>.
            </p>
            <p>
              Setiap sekitar 10 menit, penambang hanya bisa memilih maksimal{' '}
              <TermTip moduleId={8} termId="max-block-weight"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                4.000.000 Weight Unit (1.000.000 vByte)
              </strong></TermTip>{' '}
              untuk satu blok baru. Karena ruangnya terbatas sementara jumlah transaksi yang antre
              bisa jauh lebih banyak, penambang mengurutkan antrean berdasarkan{' '}
              <TermTip moduleId={8} termId="fee-rate-sat-vb"><strong className="font-semibold text-slate-900 dark:text-slate-100">fee rate (sat/vB)</strong></TermTip>—yaitu
              berapa satoshi yang Anda tawarkan untuk setiap 1 vByte ruang blok yang Anda pakai.
            </p>
            <p>
              Itulah sebabnya mengirim 100 BTC dengan 1 input kecil biayanya sama persis dengan
              mengirim 0,001 BTC dengan 1 input kecil. Sebaliknya, transaksi yang mengumpulkan 10
              UTXO receh berukuran besar dalam vByte sehingga memerlukan biaya total lebih tinggi
              meski nominal koinnya kecil.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Biaya Total (Fee)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Selisih antara total input yang dibelanjakan dan total output yang dibuat (tidak
                  ditulis sebagai field eksplisit di transaksi).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Skor Antrean (sat/vB)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Bitcoin Core menyimpan rate dalam sat/kvB (<code className="font-mono">CFeeRate</code>).
                  Penambang memprioritaskan paket dengan skor sat/vB tertinggi.
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers3 className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Rumus Ruang Blok, Fee Rate, dan Minimum Relay</span>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <p>
                Setiap transaksi memakai porsi dari batas <strong>1.000.000 vByte</strong> per blok:
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3 py-3 font-mono text-[11px] leading-relaxed text-slate-100 [overflow-wrap:anywhere]">
                fee = sum(inputs) − sum(outputs)
                <br />
                vByte = ceil(weight / 4)
                <br />
                feeRate = fee / vByte  (sat/vB)
              </div>
              <p>
                Node juga memiliki ambang <strong>minRelayTxFee</strong> (default{' '}
                <code className="font-mono">1 sat/vB</code>) serta ambang <strong>dust</strong> (keduanya kebijakan relay per node, bukan aturan konsensus) agar
                jaringan tidak dibanjiri spam transaksi nol biaya.
              </p>
              <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 p-3">
                <div className="font-semibold text-sky-900 dark:text-sky-200">Contoh angka cepat</div>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  Transaksi Taproot 154 vB dengan fee 2.310 sat memiliki fee rate{' '}
                  <strong className="font-mono">15,00 sat/vB</strong>. Jika batas blok saat itu 12
                  sat/vB, transaksi ini berpeluang besar masuk di blok berikutnya.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: RBF vs CPFP */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Menyelamatkan Transaksi yang Terjebak di Mempool</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Dua Cara Menaikkan Fee di Mempool (Kebijakan Relay, Bukan Konsensus): Replace-By-Fee (RBF) dan Child-Pays-For-Parent (CPFP)
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ketika biaya jaringan tiba-tiba melonjak, transaksi ber-fee rendah bisa tertahan berjam-jam.
            Bitcoin Core dan node lain menyediakan dua mekanisme kebijakan mempool yang saling melengkapi:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Replace className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  RBF · Replace-By-Fee (BIP 125)
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                Pengirim mengganti tx lama
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Pengirim menyiarkan versi transaksi baru yang membelanjakan input yang sama, tetapi
              membayar fee lebih tinggi. Node hanya menerima penggantian jika{' '}
              <strong>aturan-aturan BIP 125</strong> (5 aturan inti BIP 125, ditambah syarat minimum relay fee node — di simulator ini dievaluasi sebagai 6 aturan) terpenuhi—dimulai dari sinyal{' '}
              <code className="font-mono">nSequence &le; 0xfffffffd</code> pada transaksi awal.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              Rule 1: nSequence &le; 0xfffffffd (opt-in)
              <br />
              Rule 3: newFee &ge; sum(evictedFees) &amp; newRate &gt; oldRate
              <br />
              Rule 4: newFee − evictedFees &ge; incrementalFee(newVBytes)
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Lebih hemat ruang blok karena transaksi lama dibuang dari mempool.</li>
              <li>• Hanya bisa dilakukan oleh pemilik kunci privat input (pengirim awal).</li>
              <li>• Bitcoin Core juga mendukung opsi <code className="font-mono">mempoolfullrbf</code> di node yang mengaktifkannya.</li>
            </ul>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" aria-hidden="true" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  CPFP · Child-Pays-For-Parent
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                Paket Parent + Child
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Jika transaksi awal tidak bisa di-RBF atau Anda adalah <strong>penerima</strong>,
              Anda bisa membelanjakan output yang belum terkonfirmasi dalam transaksi baru (child)
              dengan fee tinggi. Penambang mengevaluasi gabungan keduanya sebagai satu paket.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-amber-200 [overflow-wrap:anywhere]">
              ancestorFee = feeParent + feeChild
              <br />
              ancestorVBytes = vBParent + vBChild
              <br />
              effectiveRate = ancestorFee / ancestorVBytes
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Bisa dilakukan penerima (lewat outputnya) maupun pengirim (lewat uang kembalian).</li>
              <li>• Lebih mahal dari RBF karena Anda harus membayar vByte untuk dua transaksi.</li>
              <li>• Berguna saat pengirim menandai <code className="font-mono">nSequence = 0xffffffff</code>.</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/35 p-4 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Waspada Transaction Pinning &amp; Batas Mempool Descendant</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Karena BIP 125 Rule 3 mewajibkan transaksi pengganti membayar lebih tinggi dari{' '}
            <strong>seluruh</strong> transaksi anak yang ikut tergusur, pihak lawan pada kontrak
            bersama (seperti channel Lightning) bisa menempelkan transaksi anak berbiaya rendah tapi
            berukuran sangat besar untuk memblokir RBF—dikenal sebagai{' '}
            <TermTip moduleId={8} termId="transaction-pinning"><strong>transaction pinning</strong></TermTip>. Simulator di bawah memperlihatkan langsung efek
            paket mempool, Rule 1–5 RBF, dan CPFP.
          </p>
        </div>
      </div>
    </section>
  );
}
