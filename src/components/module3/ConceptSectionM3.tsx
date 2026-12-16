import { ArrowRight, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM3() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Apa Itu Alamat Bitcoin Sebenarnya? */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Dasar</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Alamat Bitcoin Bukan Akun—Melainkan Instruksi Kunci + Pengaman Salah Ketik
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Di Modul 2, Anda sudah melihat bagaimana kunci privat menghasilkan kunci publik 33
              byte berupa hex panjang seperti <code className="font-mono text-xs">0279be66...</code>.
              Tetapi wallet tidak pernah menyuruh pengguna mengirim Bitcoin langsung ke hex mentah
              66 karakter itu karena terlalu mudah salah ketik dan belum memiliki penanda jenis
              jaringan maupun aturan belanjanya.
            </p>
            <p>
              Maka dibuatlah{' '}
              <TermTip moduleId={3} termId="alamat"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                alamat Bitcoin (kode instruksi tujuan pembayaran yang ringkas dan terproteksi)
              </strong></TermTip>
              . Secara teknis, alamat membungkus{' '}
              <em>payload</em> (data inti berupa ringkasan kunci atau skrip) dengan tiga komponen
              utama:
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">1. Prefix / HRP</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <em>Prefix</em> (awalan huruf/angka seperti <code className="font-mono">1</code>,{' '}
                  <code className="font-mono">3</code>) atau <em>HRP / Human-Readable Part</em>{' '}
                  (awalan teks yang dapat dibaca manusia seperti{' '}
                  <code className="font-mono">bc</code> untuk Mainnet dan{' '}
                  <code className="font-mono">tb</code> untuk Testnet) menandai jaringan dan tipe
                  aturannya.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">2. Payload (Data Inti)</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Programnya: HASH160(pubkey) 20 byte untuk P2PKH dan P2WPKH; HASH160(redeemScript) 20 byte untuk P2SH; SHA-256(witnessScript) 32 byte untuk P2WSH; atau{' '}
                  <em>tweaked pubkey</em> (kunci publik yang sudah digeser secara matematis) 32 byte
                  pada Taproot.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100"><TermTip moduleId={3} termId="checksum">3. Checksum (Anti-Typo)</TermTip></div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <em>Checksum</em> (kode penguji kecocokan di bagian ujung alamat) membuat wallet
                  otomatis menolak transaksi apabila ada satu huruf saja yang salah ketik.
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Posisi Modul 3 dalam Alur Kunci → Alamat
            </div>
            <div className="space-y-2.5">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Modul 2:</span>{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  Kunci Publik Terkompresi (33 byte / format 02 atau 03)
                </strong>
              </div>
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 font-medium pl-2">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Diringkas (HASH160 20 byte) atau digeser (TapTweak 32 byte)</span>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Modul 3:</span>{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  Encoding (pengubahan byte menjadi teks aman): Base58Check / Bech32 / Bech32m
                </strong>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              Catatan penting: Alamat yang Anda terima di wallet bukan sekadar &ldquo;nomor
              rekening&rdquo; permanen. Satu kunci privat dapat menghasilkan keempat tipe alamat, dan
              secara privasi sebaiknya memakai alamat baru untuk setiap transaksi masuk.
            </p>
          </div>
        </div>
      </div>

      {/* Bagian 2: Empat Generasi Alamat Bitcoin */}
      <div className="space-y-4">
        <div>
          <div className="text-xs font-medium text-sky-800 dark:text-sky-300">02. Empat Format Utama</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Evolusi Alamat: Dari Legacy (1...) ke Taproot (bc1p...)
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Setiap pembaruan protokol Bitcoin melahirkan format alamat yang lebih aman, ringkas,
            dan hemat biaya transaksi:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* 1. Legacy */}
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                Generasi 1 · P2PKH (Base58Check)
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">Awalan 1...</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Legacy / P2PKH (Pay-to-Public-Key-Hash)
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Format asli sejak 2009 yang mengunci koin ke hash kunci publik. Memakai{' '}
              <code className="font-mono text-xs">version byte 0x00</code> (1 byte penanda versi
              alamat) + <code className="font-mono text-xs">HASH160(pubkey)</code> + 4 byte checksum
              SHA-256d, lalu dikodekan dengan{' '}
              <TermTip moduleId={3} termId="base58check">
                <strong>Base58Check</strong>
              </TermTip>{' '}
              (pengodean 58 simbol
              tanpa karakter mirip <code className="font-mono text-xs">0, O, I, l</code>).
            </p>
            <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
              Kekurangan: untuk jumlah input yang sama, biayanya umumnya paling besar — biaya akhir tetap bergantung jenis/jumlah input dan sat/vB — dan{' '}
              <em>case-sensitive</em> (huruf besar dan kecil harus persis sama).
            </div>
          </div>

          {/* 2. P2SH */}
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                Generasi 2 · P2SH (Base58Check, BIP 13)
              </span>
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">Awalan 3...</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              P2SH (Pay-to-Script-Hash) / Nested SegWit
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Mengunci Bitcoin pada hash dari sebuah <em>redeem script</em> (skrip aturan belanja,
              misalnya dompet bersama 2-dari-3 orang atau pembungkus SegWit lama) memakai{' '}
              <code className="font-mono text-xs">version byte 0x05</code>. Dibuat agar wallet lama
              tetap bisa mengirim dana ke transaksi SegWit tanpa error.
            </p>
            <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
              Kelebihan: jembatan kompatibilitas. Kekurangan: masih butuh lapisan pembungkus ekstra.
            </div>
          </div>

          {/* 3. Native SegWit */}
          <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300">
                Generasi 3 · Native SegWit v0 (Bech32, BIP 173)
              </span>
              <span className="font-mono text-xs font-bold text-sky-900 dark:text-sky-200">Awalan bc1q...</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Native SegWit / P2WPKH (Pay-to-Witness-Public-Key-Hash)
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Memakai standar <TermTip moduleId={3} termId="bech32"><strong>Bech32</strong></TermTip> (pengodean 32 huruf kecil dan angka yang
              mengonversi data 8-bit menjadi kelompok 5-bit): pemisah{' '}
              <code className="font-mono text-xs">1</code> setelah HRP{' '}
              <code className="font-mono text-xs">bc</code>, <em>witness version</em> (nomor versi
              aturan SegWit) <code className="font-mono text-xs">0</code> (huruf{' '}
              <code className="font-mono text-xs">q</code>), program 20 byte, dan 6 karakter checksum{' '}
              <em>PolyMod</em> (checksum aljabar pendeteksi letak salah ketik).
            </p>
            <div className="pt-1 text-xs text-sky-900 dark:text-sky-200 font-medium">
              Kelebihan: biaya transaksi jauh lebih murah &amp; checksum lebih kuat menangkap typo.
            </div>
          </div>

          {/* 4. Taproot */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-6 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                Generasi 4 · Taproot v1 (Bech32m, BIP 341 &amp; 350)
              </span>
              <span className="font-mono text-xs font-bold text-amber-900 dark:text-amber-200">Awalan bc1p...</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Taproot / P2TR (Pay-to-Taproot)
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Memakai witness version <code className="font-mono text-xs">1</code> (huruf{' '}
              <code className="font-mono text-xs">p</code>) dengan checksum versi perbaikan bernama{' '}
              <strong>Bech32m</strong>. Berisi output key 32 byte — kunci internal yang digeser <em>TapTweak</em> (hash berlabel khusus) berdasarkan root pohon skrip. Hanya jalur key-path yang tampak seperti transaksi single-sig biasa; bila dibelanjakan lewat script-path, skrip spend justru terbuka.
            </p>
            <div className="pt-1 text-xs text-amber-900 dark:text-amber-200 font-medium">
              Kelebihan: privasi lebih baik, mendukung tanda tangan Schnorr, dan efisien untuk
              skrip kompleks.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/70 px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            Semua kunci dan alamat latihan di modul ini adalah data uji publik atau dibuat khusus
            untuk simulasi—jangan mengirim Bitcoin asli ke alamat latihan. Penjelasan lanjutan setiap
            istilah tersedia di Glosarium di bawah.
          </span>
        </div>
      </div>
    </section>
  );
}
