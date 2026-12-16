import { Cpu, Layers, ShieldAlert } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM5() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Apa Itu Bitcoin Script & Mesin Stack? */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Dasar Bitcoin Script</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Setiap Koin Bitcoin Sebenarnya Dikunci oleh Program Mini Berbasis Stack
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Pada Modul 4 kita melihat bahwa setiap output transaksi memiliki kolom{' '}
              <code className="font-mono text-xs">scriptPubKey</code> (skrip pengunci yang berisi
              syarat pembelanjaan). Syarat itu tidak ditulis dalam bahasa teks bebas, melainkan
              dalam bahasa pemrograman khusus bernama{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                Bitcoin Script (bahasa instruksi biner sederhana bawaan protokol Bitcoin)
              </strong>
              .
            </p>
            <p>
              Berbeda dari bahasa pemrograman umum seperti JavaScript atau Python, Bitcoin Script
              bersifat{' '}
              <TermTip moduleId={5} termId="stack-lifo"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                stack-based (bekerja dengan satu tumpukan data berprinsip LIFO / Last-In First-Out,
                artinya data yang paling terakhir ditaruh di puncak adalah yang pertama diambil)
              </strong></TermTip>{' '}
              dan{' '}
              <TermTip moduleId={5} termId="non-turing"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                non-Turing-complete (sengaja tidak memiliki perintah perulangan berulang / loop tak
                terbatas)
              </strong></TermTip>{' '}
              agar mustahil ada transaksi yang menjebak seluruh node dalam proses hitung tanpa akhir.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">1. Tidak Punya Variabel</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Tidak ada nama variabel seperti <code className="font-mono">x = 5</code>. Setiap
                  data langsung didorong (<em>push</em>) ke puncak <strong>stack</strong> (tumpukan
                  memori kerja sementara), lalu diambil (<em>pop</em>) oleh instruksi berikutnya.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Opcode (1 Byte Instruksi)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Setiap perintah—disebut <TermTip moduleId={5} termId="opcode"><strong>opcode</strong></TermTip> (kode operasi sepanjang 1 byte,
                  misal <code className="font-mono">0x76</code> untuk{' '}
                  <code className="font-mono">OP_DUP</code>)—mengambil data teratas stack, memprosesnya,
                  lalu menaruh hasilnya kembali ke puncak stack.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  3. Hasil Akhir: Puncak Stack TRUE
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Setelah semua opcode selesai dijalankan, transaksi dianggap sah hanya jika eksekusi
                  tidak gagal di tengah jalan dan nilai puncak stack akhir bernilai{' '}
                  <strong>TRUE</strong> (bukan nol / kosong—disebut aturan{' '}
                  <TermTip moduleId={5} termId="cleanstack">
                    <em>CLEANSTACK</em>
                  </TermTip>
                  ). Flag CLEANSTACK (
                  <code className="font-mono">SCRIPT_VERIFY_CLEANSTACK</code>) wajib untuk spend
                  witness; script legacy cukup puncak TRUE, dan simulator ini memeriksa tepat 1
                  elemen sebagai penyederhanaan edukasi.
                </p>
              </div>
            </div>
          </div>

          {/* Alur Dua Tahap */}
          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers className="h-4 w-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Cara Node Mengeksekusi Gabungan Dua Skrip</span>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-3.5">
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Tahap A · scriptSig / Witness (Skrip Pembuka di Input Baru)
                </div>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  Pengirim baru menyediakan data pembuka (seperti tanda tangan digital dan kunci
                  publik). Mesin stack menaruh data ini ke stack yang awalnya kosong.
                </p>
              </div>

              <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-3.5">
                <div className="font-semibold text-sky-900 dark:text-sky-200">
                  Tahap B · scriptPubKey (Skrip Pengunci di Output Lama)
                </div>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  Menggunakan isi stack hasil Tahap A, mesin melanjutkan mengeksekusi opcode syarat
                  milik UTXO lama (seperti <code className="font-mono">OP_DUP</code>,{' '}
                  <code className="font-mono">OP_HASH160</code>,{' '}
                  <code className="font-mono">OP_EQUALVERIFY</code>,{' '}
                  <code className="font-mono">OP_CHECKSIG</code>).
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              Catatan: Di Bitcoin Core, Tahap A dan B dijalankan dengan dua panggilan{' '}
              <code className="font-mono text-slate-900 dark:text-slate-100">EvalScript()</code> terpisah yang berbagi
              satu stack—bukan sekadar menempelkan dua teks skrip menjadi satu—agar data input tidak
              bisa menyisipkan perintah pengatur alur seperti <code className="font-mono">OP_IF</code>{' '}
              ke dalam skrip pengunci.
            </p>
          </div>
        </div>
      </div>

      {/* Bagian 2: Anatomi Eksekusi P2PKH & Keluarga Opcode */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Kelompok Opcode Utama &amp; Studi Kasus P2PKH</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Bagaimana P2PKH Mengecek Alamat &amp; Tanda Tangan di Atas Stack?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Berikut 4 kelompok opcode yang paling sering dipakai beserta peran pastinya pada skrip
            klasik <code className="font-mono">P2PKH</code> (Pay-to-PubKey-Hash / bayar ke hash kunci
            publik):
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
              OP_DUP (0x76) · OP_DROP (0x75)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Manipulasi Stack</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <code className="font-mono">OP_DUP</code> menggandakan elemen teratas stack (kunci
              publik) agar salinannya bisa di-hash tanpa menghilangkan kunci publik aslinya.{' '}
              <code className="font-mono">OP_DROP</code> membuang item teratas jika sudah tidak
              dipakai.
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300">
              OP_HASH160 (0xa9) · OP_SHA256 (0xa8)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Fungsi Hash di Stack</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <code className="font-mono">OP_HASH160</code> mengambil salinan kunci publik teratas,
              menghitung <em>RIPEMD160(SHA256(pubkey))</em> sepanjang 20 byte secara langsung, lalu
              menaruh ringkasan 20 byte itu kembali ke puncak stack.
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              OP_EQUALVERIFY (0x88)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Pencocokan &amp; Hentikan Jika Beda</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Menggabungkan <code className="font-mono">OP_EQUAL</code> (membandingkan dua data
              teratas byte-per-byte) dan <code className="font-mono">OP_VERIFY</code> (menggagalkan
              transaksi seketika bila tidak cocok). Jika cocok, kedua hash dibuang sehingga di stack
              tinggal tanda tangan + kunci publik asli.
            </p>
          </div>

          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 space-y-2">
            <div className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
              OP_CHECKSIG (0xac) · OP_CLTV (0xb1)
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Tanda Tangan &amp; Timelock</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <code className="font-mono">OP_CHECKSIG</code> memeriksa apakah tanda tangan sah
              untuk kunci publik tersebut lalu menaruh TRUE (1) bila valid atau FALSE (0) bila tidak valid (di simulator ini mode edukasi memakai saklar, bukan verifikasi ECDSA terhadap sighash).{' '}
              <code className="font-mono">OP_CLTV</code> (CheckLockTimeVerify / pengunci waktu)
              mengecek batas blok atau tanggal sebelum dana bisa dicairkan.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/70 px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300">
          <ShieldAlert className="h-4 w-4 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Transparansi Modul 5 vs Modul 6:</strong> Di simulator stack di bawah ini, semua
            operasi stack, pengodean angka <code className="font-mono">CScriptNum</code>, fungsi
            hash (<code className="font-mono">OP_SHA256</code>,{' '}
            <code className="font-mono">OP_HASH160</code>), pencocokan byte,{' '}
            <code className="font-mono">OP_CLTV</code>, dan validasi titik kunci publik{' '}
            <code className="font-mono">secp256k1</code> berjalan 100% nyata. Khusus langkah hitung
            tanda tangan kriptografis pada <code className="font-mono">OP_CHECKSIG</code> dikontrol
            lewat saklar simulasi (mode edukasi) karena algoritma <em>sighash</em>, ECDSA, dan Schnorr
            baru dibedah penuh di Modul 6. Simulator ini bukan replika Bitcoin Core: opcode
            nonaktif/reserved dan opcode Tapscript tidak dijalankan, dan daftar opcode yang
            didukung maupun batas stack/script ditampilkan di panel simulator.
          </span>
        </div>
      </div>
    </section>
  );
}
