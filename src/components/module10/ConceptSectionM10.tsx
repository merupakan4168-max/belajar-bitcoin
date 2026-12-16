import { GitFork, Layers, Scale, ShieldAlert, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM10() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Tiga Gerbang Validasi Blok Bitcoin Core */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Alur Validasi Blok Bitcoin Core v28.0 (AcceptBlockHeader · CheckBlock · ContextualCheckBlock · ConnectBlock)
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Bagaimana Full Node Mengaudit Setiap Blok Sebelum Mengubah Status Saldo UTXO
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Sebuah blok yang lolos Proof-of-Work (Modul 09) belum tentu sah secara konsensus. Jika
              seorang penambang menghabiskan miliaran hash untuk menambang blok yang mencetak
              1.000 BTC di era sekarang, setiap full node akan{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">langsung menolaknya</strong>. Di
              dalam <code className="font-mono">src/validation.cpp</code> (Bitcoin Core v28.0),
              validasi tidak berjalan sebagai satu urutan linear tunggal yang langsung menyentuh
              UTXO: validasi header (<code className="font-mono">AcceptBlockHeader</code>: cek PoW
              &amp; target <code className="font-mono">nBits</code> serta timestamp{' '}
              <code className="font-mono">nTime &gt; MTP</code> dan batas masa depan) terjadi lebih
              awal saat header diterima, pemeriksaan badan blok berjalan saat blok diterima, dan
              koneksi ke UTXO set baru berjalan saat blok menjadi tip terbaik.
            </p>
            <p>
              Saat badan blok diperiksa,{' '}
              <TermTip moduleId={10} termId="check-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">CheckBlock()</strong></TermTip> bersifat{' '}
              <em>bebas konteks</em>: node memeriksa header PoW (bila diminta), kecocokan{' '}
              <code className="font-mono">BlockMerkleRoot</code> beserta deteksi mutasi CVE-2012-2459,
              batas ukuran dasar <em>pra-witness</em> (<code className="font-mono">TX_NO_WITNESS</code>{' '}
              &times; 4 &le; <code className="font-mono">4.000.000 WU</code> dengan kode{' '}
              <code className="font-mono">bad-blk-length</code>), tepat satu coinbase di{' '}
              <code className="font-mono">vtx[0]</code>, validitas dasar tiap transaksi (termasuk
              deteksi input ganda CVE-2018-17144), serta hitungan{' '}
              <em>legacy SigOps</em> (<code className="font-mono">GetLegacySigOpCount</code> &times; 4
              &le; 80.000). Data witness belum dipakai untuk batas bobot di sini sebelum witness
              commitment diperiksa.
            </p>
            <p>
              Berikutnya,{' '}
              <TermTip moduleId={10} termId="contextual-check-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">ContextualCheckBlock()</strong></TermTip> hanya
              bergantung pada header induk (<code className="font-mono">pindexPrev</code>, tanpa
              database UTXO): memastikan semua transaksi sudah final untuk{' '}
              <code className="font-mono">nLockTime</code> absolut (<code className="font-mono">IsFinalTx</code>{' '}
              memakai acuan <strong>Median-Time-Past (MTP)</strong> 11 blok sesuai{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">BIP 113</strong>),
              kewajiban tinggi blok di <code className="font-mono">scriptSig</code> coinbase (BIP 34),
              verifikasi witness commitment SegWit (BIP 141), barulah memeriksa{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">bobot blok penuh</strong>{' '}
              (<code className="font-mono">GetBlockWeight(block) &le; 4.000.000 WU</code>, kode{' '}
              <code className="font-mono">bad-blk-weight</code>).
            </p>
            <p>
              Hanya ketika cabang blok menjadi tip terbaik (<code className="font-mono">ConnectTip</code>),{' '}
              <TermTip moduleId={10} termId="connect-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">ConnectBlock()</strong></TermTip> memproses
              seluruh transaksi dalam sebuah loop terhadap himpunan UTXO sementara (<code className="font-mono">CCoinsViewCache</code>):
              untuk transaksi non-coinbase, node menjalankan{' '}
              <code className="font-mono">CheckTxInputs()</code> (keberadaan UTXO, usia minimal{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">100 blok</strong>{' '}
              <code className="font-mono">COINBASE_MATURITY</code>, dan konservasi nilai), menguji{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">BIP 68 Sequence Locks</strong>{' '}
              (<code className="font-mono">SequenceLocks</code>), mengakumulasi{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">SigOps Cost penuh</strong>{' '}
              (<code className="font-mono">GetTransactionSigOpCost &le; 80.000</code>), lalu memanggil{' '}
              <code className="font-mono">CheckInputScripts()</code> (bila{' '}
              <code className="font-mono">CCheckQueue::HasThreads()</code> bernilai{' '}
              <code className="font-mono">false</code> karena{' '}
              <code className="font-mono">worker_threads_num == 0</code>, maka{' '}
              <code className="font-mono">pvChecks == nullptr</code> dan skrip dieksekusi sinkron
              sebelum <code className="font-mono">UpdateCoins()</code>; bila{' '}
              <code className="font-mono">HasThreads()</code> bernilai{' '}
              <code className="font-mono">true</code>, cek dikumpulkan ke{' '}
              <code className="font-mono">vChecks</code> lalu diantrekan lewat{' '}
              <code className="font-mono">control.Add</code> ke pekerja{' '}
              <code className="font-mono">CCheckQueue</code>). Di dalam loop yang sama (termasuk untuk coinbase{' '}
              <code className="font-mono">i = 0</code>),{' '}
              <code className="font-mono">UpdateCoins()</code> langsung memperbarui{' '}
              <code className="font-mono">CCoinsViewCache</code> sementara dan menyiapkan data undo
              (<code className="font-mono">CTxUndo</code> untuk <code className="font-mono">i &gt; 0</code>).
              Baru <em>setelah loop selesai</em>, Core memeriksa batas imbalan coinbase &le;{' '}
              <code className="font-mono">subsidy + fee</code> (<code className="font-mono">bad-cb-amount</code>),
              memanggil <code className="font-mono">control.Wait()</code> untuk memastikan seluruh
              verifikasi skrip paralel berhasil, menulis data undo ke disk lewat{' '}
              <code className="font-mono">WriteUndoDataForBlock()</code> (untuk kebutuhan{' '}
              <code className="font-mono">DisconnectBlock</code> saat reorg), dan meneruskannya ke{' '}
              <code className="font-mono">ConnectTip()</code> untuk me-flush cache menjadi state persisten.
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Tahap Validasi di Bitcoin Core v28.0 (src/validation.cpp)</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-indigo-900 dark:text-indigo-200">
                  0. AcceptBlockHeader (Saat Header Tiba)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  <code className="font-mono">CheckBlockHeader</code> (PoW &amp; target) +{' '}
                  <code className="font-mono">ContextualCheckBlockHeader</code> (nTime &gt; MTP 11 blok &amp;
                  &le; +2 jam, <code className="font-mono">nBits</code> sesuai jadwal difficulty).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-sky-900 dark:text-sky-200">
                  1. CheckBlock (Context-Free)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Merkle root + anti-mutasi CVE-2012-2459, ukuran pra-witness{' '}
                  <code className="font-mono">TX_NO_WITNESS</code> &times; 4 &le; 4M WU (
                  <code className="font-mono">bad-blk-length</code>), 1 coinbase di vtx[0], cek dasar
                  tx, dan legacy SigOps &times; 4 &le; 80.000.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-amber-900 dark:text-amber-200">
                  2. ContextualCheckBlock (Konteks Induk)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  <code className="font-mono">IsFinalTx</code> (<code className="font-mono">nLockTime</code>{' '}
                  dengan cutoff MTP BIP 113), tinggi blok BIP 34 di coinbase, witness commitment
                  SegWit, lalu bobot blok penuh <code className="font-mono">GetBlockWeight</code> &le;
                  4.000.000 WU (<code className="font-mono">bad-blk-weight</code>).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-emerald-900 dark:text-emerald-200">
                  3. ConnectBlock (UTXO Cache &amp; Ekonomi)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  <strong>Loop per tx:</strong> <code className="font-mono">CheckTxInputs</code> (UTXO ada,
                  maturitas &ge; 100 blok, nilai), BIP 68 <code className="font-mono">SequenceLocks</code>,
                  SigOps Cost penuh <code className="font-mono">GetTransactionSigOpCost</code> &le; 80.000,{' '}
                  <code className="font-mono">CheckInputScripts</code> (sinkron bila{' '}
                  <code className="font-mono">HasThreads()</code> <code className="font-mono">false</code> /{' '}
                  <code className="font-mono">pvChecks == nullptr</code>, atau antre ke{' '}
                  <code className="font-mono">CCheckQueue</code> bila{' '}
                  <code className="font-mono">HasThreads()</code> <code className="font-mono">true</code>), lalu{' '}
                  <code className="font-mono">UpdateCoins</code> di{' '}
                  <code className="font-mono">CCoinsViewCache</code> (termasuk coinbase{' '}
                  <code className="font-mono">i=0</code>).{' '}
                  <strong>Pasca-loop:</strong> cek batas coinbase &le; subsidi + fee (
                  <code className="font-mono">bad-cb-amount</code>),{' '}
                  <code className="font-mono">control.Wait()</code>,{' '}
                  <code className="font-mono">WriteUndoDataForBlock</code>, lalu flush via{' '}
                  <code className="font-mono">ConnectTip</code> (bila gagal, cache dibuang tanpa flush
                  maupun undo).
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Chainwork, Reorg & Consensus vs Policy */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Penentuan Rantai Terberat (nChainWork) &amp; Consensus vs Policy</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Mengapa Chainwork Selalu Mengalahkan Jumlah Blok, dan Bedanya Aturan Konsensus vs Kebijakan Mempool
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Chainwork &amp; Reorganisasi (ActivateBestChain)
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Jika dua penambang menyiarkan blok sah secara bersamaan, terjadi{' '}
              <strong>fork sementara</strong>. Node tidak memilih cabang dengan jumlah blok
              terbanyak, melainkan cabang yang memiliki total akumulasi kerja PoW terbesar (
              <code className="font-mono">nChainWork</code>) melalui rumus{' '}
              <code className="font-mono">GetBlockProof()</code> di{' '}
              <code className="font-mono">src/chain.cpp</code>.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              blockWork = (~target / (target + 1)) + 1
              <br />
              nChainWork = parent.nChainWork + blockWork
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Ketika cabang penantang yang sah melampaui <code className="font-mono">nChainWork</code>{' '}
              cabang aktif, fungsi <code className="font-mono">ActivateBestChain()</code>{' '}
              menjalankan <strong>reorg</strong>: memutar balik transaksi di blok lama lewat{' '}
              <code className="font-mono">DisconnectBlock()</code>, mengembalikan UTXO-nya, lalu
              menerapkan blok cabang pemenang lewat <code className="font-mono">ConnectBlock()</code>.
            </p>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Aturan Konsensus vs Kebijakan Mempool (Policy)
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Tidak semua penolakan di mempool berarti pelanggaran konsensus. Bitcoin Core
              membedakan secara tegas antara <TermTip moduleId={10} termId="consensus-vs-policy"><strong>aturan konsensus wajib seluruh jaringan</strong></TermTip>{' '}
              dan <strong>aturan kebijakan lokal (standardness / policy)</strong> untuk mencegah
              serangan spam node:
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-slate-100">• Consensus Rules (Mutlak):</strong> Batas suplai
                21 juta, kecocokan Merkle root, validitas tanda tangan, batas 4M WU blok. Melanggar
                satu aturan saja membuat blok ditolak permanen oleh seluruh node.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">• Policy / Standardness (Lokal Mempool):</strong>{' '}
                Fee minimal (<code className="font-mono">minRelayTxFee</code>), batas transaksi
                100 kvB (<code className="font-mono">MAX_STANDARD_TX_WEIGHT</code>), larangan{' '}
                <em>dust output</em>, atau batas <code className="font-mono">OP_RETURN</code>. Jika
                penambang memasukkannya langsung ke blok, full node <strong>tetap menerima</strong>{' '}
                blok tersebut!
              </li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/35 p-4 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kedaulatan Node Penuh (Don&rsquo;t Trust, Verify)</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Penambang menentukan <em>urutan transaksi</em> di dalam blok, tetapi{' '}
            <strong>full node yang Anda jalankan sendiri</strong> adalah hakim terakhir atas{' '}
            <em>keabsahan aturan konsensus</em>. Bahkan 99% penambang tidak bisa memaksa full node
            menerima pencetakan BTC ilegal atau pembelanjaan coinbase sebelum 100 blok.
          </p>
        </div>
      </div>
    </section>
  );
}
