import { ArrowRight, Layers, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM4() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Apa Itu Model UTXO? */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Dasar Model UTXO</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Bitcoin Tidak Punya &ldquo;Saldo Rekening&rdquo;—Melainkan Kumpulan UTXO Utuh
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Pada sistem rekening bank biasa, server menyimpan satu angka saldo per nasabah.{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                Bitcoin tidak menyimpan angka saldo seperti itu.
              </strong>
            </p>
            <p>
              Protokol Bitcoin mencatat daftar potongan nilai yang belum dibelanjakan, disebut{' '}
              <TermTip moduleId={4} termId="utxo"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                UTXO / Unspent Transaction Output (potongan koin keluaran transaksi sebelumnya yang
                belum dibelanjakan)
              </strong></TermTip>
              . Jika wallet menampilkan saldo <code className="font-mono text-xs">0,75 BTC</code>,
              sebenarnya ada beberapa catatan UTXO terpisah (misalnya{' '}
              <code className="font-mono text-xs">0,50 BTC</code> dan{' '}
              <code className="font-mono text-xs">0,25 BTC</code>) yang terkunci ke alamat Anda.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">1. Dihabiskan Utuh</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  UTXO tidak dapat dipotong separuh. Untuk membayar{' '}
                  <code className="font-mono">0,15 BTC</code> dari UTXO{' '}
                  <code className="font-mono">0,50 BTC</code>, seluruh{' '}
                  <code className="font-mono">0,50 BTC</code> wajib dimasukkan sebagai{' '}
                  <strong>Input</strong> (masukan transaksi).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Change Output (Kembalian)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Transaksi lalu mencetak <strong>Output</strong> (keluaran baru): satu untuk
                  penerima (<code className="font-mono">0,15 BTC</code>) dan satu lagi sebagai{' '}
                  <em>change output</em> (keluaran kembalian kembali ke alamat milik Anda).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  3. Selisih = Miner Fee (Biaya)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Tidak ada kolom field khusus untuk biaya. Penambang otomatis mengambil selisihnya:{' '}
                  <code className="font-mono">Total Input − Total Output</code> dalam satuan{' '}
                  <TermTip moduleId={4} termId="satoshi">
                    <em>satoshi</em>
                  </TermTip>{' '}
                  (unit terkecil Bitcoin, 1 BTC = 100.000.000 satoshi).
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Siklus Hidup Satu Koin UTXO
            </div>
            <div className="space-y-2.5">
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-3 text-xs">
                <span className="text-emerald-800 dark:text-emerald-300 font-semibold">Output Baru (Unspent):</span>{' '}
                <span className="text-slate-700 dark:text-slate-300">
                  Tercipta oleh transaksi sebelumnya dan disimpan di{' '}
                  <code className="font-mono">UTXO Set</code> (daftar seluruh UTXO aktif di memori
                  node).
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 font-medium pl-2">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Ditunjuk lewat Outpoint (TXID transaksi lama + nomor urut vout-nya)
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
                <span className="text-slate-900 dark:text-slate-100 font-semibold">Dihapus Permanen (Spent):</span>{' '}
                <span className="text-slate-700 dark:text-slate-300">
                  Saat transaksi divalidasi masuk ke blok, UTXO lama ditandai terpakai (spent) sehingga tidak dapat dibelanjakan lagi pada rantai aktif. Sebelum konfirmasi, konflik double-spend (pembelanjaan ganda) dan penggantian RBF masih mungkin terjadi di mempool.
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              Satu-satunya transaksi tanpa UTXO lama adalah{' '}
              <strong>Transaksi Coinbase</strong> (transaksi pertama di blok untuk mencetak hadiah
              penambang), yang kolom TXID input-nya diisi nol semua (
              <code className="font-mono">00...00</code>).
            </p>
          </div>
        </div>
      </div>

      {/* Bagian 2: Anatomi Byte Transaksi Mentah */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Anatomi Byte Transaksi Mentah (Wire Format)</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Apa Saja Isi Rangkaian Byte Saat Transaksi Dikirim ke Jaringan?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Saat dikirim antar node, transaksi dikemas dalam <em>wire format</em> (susunan byte
            biner mentah yang padat tanpa spasi atau teks label) dengan urutan berikut:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              1. Header &amp; Penanda SegWit
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">nVersion + Marker/Flag</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              4 byte <code className="font-mono">nVersion</code> (penanda versi aturan transaksi)
              dalam format{' '}
              <TermTip moduleId={4} termId="little-endian">
                <em>little-endian</em>
              </TermTip>{' '}
              (urutan byte terbalik, byte terkecil di depan).
              Jika transaksi memakai format SegWit, disusul 2 byte{' '}
              <em>marker &amp; flag</em> (penanda khusus saksi):{' '}
              <code className="font-mono font-bold">00 01</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
              2. Daftar Input (vin)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Outpoint + scriptSig + nSequence</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Diawali jumlah input format <TermTip moduleId={4} termId="compactsize"><em>CompactSize</em></TermTip> (penulisan angka hemat ruang 1–9
              byte). Tiap input memuat 32 byte TXID lama (dibalik), 4 byte indeks output,{' '}
              <em>scriptSig</em> (skrip pembuka kunci untuk transaksi Legacy), dan 4 byte{' '}
              <em>nSequence</em> (pengatur fitur penggantian biaya RBF &amp; batas waktu relatif).
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              3. Daftar Output (vout)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">nValue (8 Byte) + scriptPubKey</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Diawali jumlah output (<code className="font-mono">CompactSize</code>). Tiap output
              berisi 8 byte <code className="font-mono">nValue</code> (jumlah satoshi sebagai
              bilangan bulat 64-bit) dan <em>scriptPubKey</em> (skrip pengunci atau syarat alamat
              penerima).
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300">
              4. Witness &amp; Penutup
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Witness Stack + nLockTime</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Pada format SegWit, tanda tangan dan kunci publik dipindah ke blok{' '}
              <strong>Witness</strong> (data saksi terpisah agar TXID tetap stabil dan biaya lebih
              ringan) sebelum ditutup 4 byte <em>nLockTime</em> (batas waktu atau tinggi blok
              paling awal transaksi boleh sah).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/70 px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            Perhatian: Semua data UTXO dan tanda tangan di simulator modul ini dibuat khusus untuk
            latihan membaca struktur byte—bukan transaksi sungguhan ke jaringan Mainnet. Penjelasan
            lanjutan setiap istilah tersedia di Glosarium di bawah.
          </span>
        </div>
      </div>
    </section>
  );
}
