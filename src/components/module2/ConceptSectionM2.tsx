import { ArrowRight, KeyRound, ShieldAlert } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM2() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Ide Inti Kunci Privat & Kunci Publik */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Dasar</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Kunci Privat dan Kunci Publik: Bagaimana Kepemilikan Bitcoin Bekerja?
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Di Bitcoin, tidak ada akun dengan username dan password di server bank. Kepemilikan
              Bitcoin sepenuhnya bertumpu pada kriptografi asimetris (sistem keamanan dua kunci yang
              berbeda untuk mengunci dan membuka): sebuah{' '}
              <TermTip moduleId={2} termId="privkey"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                kunci privat (angka rahasia 256-bit pembuka hak belanja)
              </strong></TermTip>{' '}
              dan pasangannya berupa{' '}
              <TermTip moduleId={2} termId="pubkey"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                kunci publik (koordinat titik di kurva yang boleh diketahui publik)
              </strong></TermTip>
              .
            </p>
            <p>
              Hubungan keduanya berjalan{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                satu arah secara praktis (mudah dihitung maju, sangat tidak layak dihitung mundur pada komputer klasik)
              </strong>
              :
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <KeyRound className="h-4 w-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
                  <span>Kunci Privat (Skalar k)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Hanyalah satu <strong>skalar (angka bulat tunggal)</strong> acak rahasia berukuran
                  32 byte (256 bit). Siapa pun yang mengetahui angka ini dapat membuat tanda tangan
                  sah untuk membelanjakan Bitcoin milik pasangannya.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Kunci Publik (Q = k × G)</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Dihitung dari kunci privat melalui{' '}
                  <em>scalar multiplication</em> (perkalian titik pada kurva){' '}
                  <TermTip moduleId={2} termId="secp256k1">
                    <strong>secp256k1</strong>
                  </TermTip>
                  . Dari kunci publik inilah alamat Bitcoin dibuat lewat
                  HASH160 (ringkasan 20 byte di Modul 1).
                </p>
              </div>
            </div>
          </div>

          {/* Alur Hubungan Satu Arah */}
          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Alur Pembuatan Kunci di Bitcoin
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Langkah 1 (Rahasia)</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Angka Acak 256-bit (Kunci Privat / k)
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300 pl-2">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dikali titik generator G (titik awal baku) di kurva secp256k1</span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Langkah 2 (Boleh Publik)</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Koordinat (x, y) → Kunci Publik Compressed (33 Byte)
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 pl-2">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Diringkas dengan HASH160 (SHA-256 + RIPEMD-160)</span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Langkah 3 (Modul 3)</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Alamat Bitcoin (20 byte + checksum penguji typo)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Penjelasan Teknis secp256k1 & Kompresi Kunci */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6">
          <div className="text-xs font-mono font-semibold text-sky-800 dark:text-sky-300">y² ≡ x³ + 7 (mod p)</div>
          <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">1. Kurva secp256k1</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Nama standar <em>elliptic curve</em> (kurva persamaan matematika khusus berbentuk
            lengkungan simetris) yang dipakai Bitcoin, dengan titik awal baku <strong>G</strong>{' '}
            dan pembatas <em>finite field</em> (ruang angka sisa bagi prima) <strong>p</strong>.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Operasi <code className="font-mono">k × G</code> menggunakan aturan{' '}
            <em>point addition</em> (penjumlahan titik dengan garis potong/singgung lalu memantul
            simetris) — secara konseptual Q adalah G yang dijumlahkan berulang, tetapi dalam praktik dihitung dengan double-and-add berdasarkan bit-bit <code className="font-mono">k</code>, bukan k kali penjumlahan harfiah.
          </p>
        </div>

        <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6">
          <div className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300">
            Maksimal 256 langkah
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
            2. Teknik Double-and-Add
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Walau nilai <code className="font-mono">k</code> sangat besar (~77 digit), komputer cukup
            melakukan <code className="font-mono">&lt; 1 milidetik</code> memakai algoritma{' '}
            <em>double-and-add</em> (menggandakan titik berulang kali sesuai angka biner 0 dan 1).
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Kebalikannya—mencari <code className="font-mono">k</code> dari titik akhir{' '}
            <code className="font-mono">Q</code> (masalah <em>ECDLP / Discrete Logarithm</em>)—tidak
            memiliki rumus cepat di komputer modern.
          </p>
        </div>

        <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6">
          <div className="text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300">
            65 byte → 33 byte
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
            <TermTip moduleId={2} termId="compressed">3. Compressed Key (02 / 03)</TermTip>
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Format <em>uncompressed</em> (tak terkompresi) menyimpan <code className="font-mono">x</code>{' '}
            dan <code className="font-mono">y</code> utuh dengan awalan{' '}
            <code className="font-mono">04</code> (65 byte). Format <em>compressed</em>{' '}
            (terkompresi) cukup menyimpan <code className="font-mono">x</code> (32 byte).
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Ditambah 1 byte penanda <em>parity</em> (sifat genap atau ganjil) nilai{' '}
            <code className="font-mono">y</code>: <strong>02 (genap)</strong> atau{' '}
            <strong>03 (ganjil)</strong>—karena dari <code className="font-mono">x</code> hanya ada
            dua kemungkinan <code className="font-mono">y</code> yang simetris.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 px-5 py-4 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 text-amber-800 dark:text-amber-300 shrink-0" aria-hidden="true" />
        <div>
          <strong>Peringatan Keamanan:</strong> Semua kunci di modul ini (seperti k = 1, k = 2, k =
          3, maupun tombol acak di simulator) hanya untuk belajar. Kunci uji publik sudah diketahui
          semua orang di internet—jangan pernah mengirim Bitcoin asli ke alamat yang dibuat dari
          kunci latihan. Implementasi di halaman ini memakai BigInt JavaScript yang tidak
          constant-time dan bukan wallet: jangan pernah memasukkan private key atau seed asli
          milik Anda di sini atau di situs belajar mana pun.
        </div>
      </div>
    </section>
  );
}
