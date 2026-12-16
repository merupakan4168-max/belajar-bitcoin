import { Coins, Cpu, Gauge, Hammer, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM9() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Block Header 80-byte & Inti Proof-of-Work */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Konsensus Proof-of-Work (CBlockHeader 80 Byte &amp; CheckProofOfWork)
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Bagaimana Penambang Membuktikan Kerja Komputasi Hanya dengan Header 80 Byte
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Di Bitcoin, penambangan bukan memecahkan persamaan aljabar rumit, melainkan{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">lotre probabilistik</strong>{' '}
              memakai fungsi hash <code className="font-mono">SHA-256d</code> (Modul 01). Penambang
              mengambil ringkasan blok bernama{' '}
              <TermTip moduleId={9} termId="block-header-80"><strong className="font-semibold text-slate-900 dark:text-slate-100">CBlockHeader</strong></TermTip> yang ukurannya
              selalu tepat <strong className="font-semibold text-slate-900 dark:text-slate-100">80 byte</strong>, lalu
              mencari nilai <code className="font-mono">nNonce</code> 32-bit hingga hasil hash-nya
              lebih kecil atau sama dengan angka batas bernama{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">target 256-bit</strong>.
            </p>
            <p>
              Karena keluaran SHA-256d bersifat acak seragam, tidak ada cara pintas selain mencoba
              miliaran hingga triliunan kombinasi <code className="font-mono">nNonce</code> per
              detik. Jika semua 4,29 miliar nilai <code className="font-mono">nNonce</code> habis
              terpakai tanpa memenuhi target, penambang mengubah{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">extraNonce</strong> di dalam
              scriptSig transaksi coinbase atau menggeser <code className="font-mono">nTime</code> (field header itu sendiri berubah), atau
              mengubah <code className="font-mono">hashMerkleRoot</code> sehingga ruang
              pencarian dimulai ulang dari nol.
            </p>
            <p>
              Sebaliknya, setiap full node cukup menjalankan{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">satu kali</strong> fungsi{' '}
              <code className="font-mono">CheckProofOfWork()</code> untuk memastikan apakah sebuah
              blok sah. Ketidakseimbangan inilah (<em>mahal dibuat, instan diverifikasi</em>) yang
              membuat pemalsuan riwayat menjadi sangat mahal. Penyerang bermayoritas hash tetap tidak dapat memalsukan tanda tangan orang lain atau memaksa node menerima aturan di luar konsensus — tetapi ia dapat melakukan reorg, sensor, dan double-spend atas transaksinya sendiri.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Struktur CBlockHeader (80 Byte)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  4 B <code className="font-mono">nVersion</code> + 32 B{' '}
                  <code className="font-mono">hashPrevBlock</code> + 32 B{' '}
                  <code className="font-mono">hashMerkleRoot</code> + 4 B{' '}
                  <code className="font-mono">nTime</code> + 4 B{' '}
                  <TermTip moduleId={9} termId="nbits-compact"><code className="font-mono">nBits</code></TermTip> + 4 B{' '}
                  <code className="font-mono">nNonce</code>.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Field nBits (Compact Target)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Format ringkas 4 byte (<code className="font-mono">1 byte exponent + 3 byte mantissa</code>)
                  untuk menyimpan target 256-bit di header blok.
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Hammer className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Syarat Mutlak Sahnya Proof-of-Work</span>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <p>
                Pada <code className="font-mono">src/pow.cpp</code>, Bitcoin Core mendekode{' '}
                <code className="font-mono">nBits</code> menjadi target 256-bit lalu menguji:
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3 py-3 font-mono text-[11px] leading-relaxed text-slate-100 [overflow-wrap:anywhere]">
                target = mantissa × 2^(8 × (exponent − 3))
                <br />
                blockHash = SHA256(SHA256(header80))
                <br />
                valid = (target &le; powLimit) &amp;&amp; (blockHash &le; target)
              </div>
              <p>
                Di blok Genesis #0 (2009), <code className="font-mono">nBits = 0x1d00ffff</code>{' '}
                menghasilkan difficulty <strong>1</strong>. Di era ASIC modern, target mengecil
                puluhan triliun kali lipat sehingga hash harus diawali sekitar 19–20 angka nol
                heksadesimal.
              </p>
              <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 p-3">
                <div className="font-semibold text-sky-900 dark:text-sky-200">Bukti nyata Blok Genesis #0</div>
                <p className="mt-1 text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                  Pada nonce <code className="font-mono">2083236893</code>, header 80-byte
                  Satoshi menghasilkan hash{' '}
                  <code className="font-mono">000000000019d668...8ce26f</code>, lebih kecil dari
                  target <code className="font-mono">00000000ffff0000...</code>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Retarget 2016 Blok & Jadwal Halving */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Termostat Kesulitan &amp; Kebijakan Moneter Deterministik</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Penyesuaian Kesulitan Setiap 2.016 Blok dan Halving Subsidi Setiap 210.000 Blok
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Dua mekanisme matematika ini menjaga agar blok tetap terbit rata-rata tiap 10 menit dan
            total suplai BTC tidak pernah melewati batas 21 juta koin:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  <TermTip moduleId={9} termId="retarget-2016">Retarget 2.016 Blok (CalculateNextWorkRequired)</TermTip>
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                Target 1.209.600 detik
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Jika total hashrate global naik, 2.016 blok akan selesai lebih cepat dari 2 minggu
              (1.209.600 detik). Node memperkecil angka <strong>target</strong> secara proporsional
              agar kesulitan naik. Demi keamanan, perubahan per periode dijepit maksimal{' '}
              <strong>faktor 4×</strong> (antara 3,5 hari s/d 8 minggu).
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              clamped = clamp(actualTimespan, 302.400, 4.838.400)
              <br />
              newTarget = (oldTarget × clamped) / 1.209.600
              <br />
              difficulty = targetGenesis / newTarget
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Semua full node menghitung target baru secara independen tanpa server pusat.</li>
              <li>• Terdapat bug bersejarah off-by-one di Bitcoin Core (mengukur 2.015 interval blok) yang dipertahankan demi konsensus.</li>
            </ul>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" aria-hidden="true" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  Halving &amp; Coinbase Maturity (GetBlockSubsidy)
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                Tiap 210.000 blok
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Setiap 210.000 blok (~4 tahun), subsidi koin baru yang boleh dicetak transaksi
              coinbase dipotong separuh dengan geser bit bilangan bulat{' '}
              <code className="font-mono">nSubsidy &gt;&gt;= halvings</code>. Penambang juga baru
              bisa membelanjakan hadiah coinbase setelah <strong>100 konfirmasi blok</strong>{' '}
              (COINBASE_MATURITY).
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-amber-200 [overflow-wrap:anywhere]">
              halvings = floor(height / 210.000)
              <br />
              subsidy = (50 × 100.000.000 sat) &gt;&gt; halvings
              <br />
              coinbaseReward = subsidy + totalTxFees
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Era 0 (Blok 0): 50 BTC → Era 4 (Blok 840.000): 3,125 BTC.</li>
              <li>• Node menolak blok bila transaksi coinbase mengklaim 1 satoshi pun lebih banyak dari <code className="font-mono">subsidy + fees</code>.</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/35 p-4 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Mengapa PoW + Chainwork Menjaga Konsensus Terdesentralisasi</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Jika dua penambang menemukan blok sah hampir bersamaan, node tidak memilih rantai
            terpanjang berdasarkan jumlah blok, melainkan rantai dengan akumulasi{' '}
            <TermTip moduleId={9} termId="proof-of-work"><strong>total kerja Proof-of-Work terbesar (nChainWork)</strong></TermTip>—topik yang akan
            dibedah lebih lanjut di modul validasi &amp; reorg. Sekarang mari uji sendiri
            penambangan header 80-byte nyata di simulator bawah ini.
          </p>
        </div>
      </div>
    </section>
  );
}
