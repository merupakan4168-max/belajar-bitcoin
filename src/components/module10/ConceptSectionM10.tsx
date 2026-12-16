import { GitFork, Layers, Scale, ShieldAlert, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM10() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Tiga Gerbang Validasi Blok Bitcoin Core */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Tiga Gerbang Validasi Blok (CheckBlock · ContextualCheckBlock · ConnectBlock)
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
              dalam <code className="font-mono">src/validation.cpp</code>, Bitcoin Core membagi
              proses audit menjadi tiga tahap bertingkat agar kesalahan murah terdeteksi sebelum
              node menyentuh database UTXO.
            </p>
            <p>
              Tahap pertama adalah{' '}
              <TermTip moduleId={10} termId="check-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">CheckBlock()</strong></TermTip> yang bersifat{' '}
              <em>bebas konteks</em>: node mengecek hal-hal yang hanya bergantung pada isi blok itu
              sendiri—bobot maksimal <code className="font-mono">4.000.000 WU</code>, batas{' '}
              <code className="font-mono">80.000 SigOps</code>, posisi transaksi coinbase tunggal di
              indeks 0, ketiadaan TXID kembar, serta kecocokan{' '}
              <code className="font-mono">BlockMerkleRoot</code> (termasuk deteksi mutasi
              CVE-2012-2459).
            </p>
            <p>
              Tahap kedua adalah{' '}
              <TermTip moduleId={10} termId="contextual-check-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">ContextualCheckBlock()</strong></TermTip> yang
              mengaitkan blok dengan rantai leluhurnya: timestamp wajib lebih baru dari{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Median-Time-Past (MTP)</strong> 11
              blok sebelumnya (BIP 113), scriptSig coinbase harus diawali tinggi blok (BIP 34), dan
              semua timelock (<code className="font-mono">nLockTime</code> / BIP 68) harus sudah
              jatuh tempo.
            </p>
            <p>
              Terakhir,{' '}
              <TermTip moduleId={10} termId="connect-block"><strong className="font-semibold text-slate-900 dark:text-slate-100">ConnectBlock()</strong></TermTip> memverifikasi
              transaksi terhadap himpunan UTXO aktif (<code className="font-mono">CCoinsViewCache</code>):
              memastikan tidak ada <em>double-spend</em>, memvalidasi tanda tangan skrip, menahan
              coinbase selama <strong className="font-semibold text-slate-900 dark:text-slate-100">100 blok</strong>{' '}
              (<code className="font-mono">COINBASE_MATURITY</code>), dan memastikan klaim
              coinbase tidak lebih 1 satoshi pun dari <code className="font-mono">subsidy + fee</code>.
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Urutan Audit Blok di src/validation.cpp</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-sky-900 dark:text-sky-200">
                  1. CheckBlock (Context-Free)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  PoW header, weight &le; 4.000.000 WU, SigOps &le; 80.000, 1 coinbase di vtx[0],
                  Merkle root + anti-mutasi CVE-2012-2459.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-amber-900 dark:text-amber-200">
                  2. ContextualCheckBlock (Chain Context)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  nTime &gt; MTP(11 blok) &amp; &le; +2 jam, tinggi blok BIP 34 di scriptSig coinbase,
                  semua <code className="font-mono">nLockTime</code> / BIP 68 sudah final.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-emerald-900 dark:text-emerald-200">
                  3. ConnectBlock (UTXO &amp; Ekonomi)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Semua input ada di UTXO set, umur UTXO coinbase &ge; 100 blok, di Bitcoin Core juga verifikasi Script/Schnorr/ECDSA (model simulasi di bawah tidak menjalankannya per transaksi — lihat SIMULATOR_LIMITATIONS), serta klaim coinbase &le; subsidi + fee.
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
