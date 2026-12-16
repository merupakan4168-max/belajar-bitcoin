import { FileSignature, ShieldAlert, Sparkles } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM6() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Apa Itu Sighash & Bagaimana Tanda Tangan Mengikat Transaksi */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Sighash (Signature Hash)</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Kunci Privat Tidak Menandatangani &ldquo;Pesan Umum&rdquo;, Melainkan Ringkasan Isi
          Transaksi (Sighash)
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Pada Modul 2 Anda mengetahui bahwa kunci privat tidak boleh dibocorkan ke jaringan.
              Agar node percaya bahwa pemilik kunci privat benar-benar menyetujui perpindahan koin,
              dompet membuat{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                digital signature (tanda tangan digital matematis yang membuktikan persetujuan
                pemilik kunci privat tanpa pernah membeberkan kunci privat itu sendiri)
              </strong>
              .
            </p>
            <p>
              Namun, apa sebenarnya yang ditandatangani? Dompet terlebih dahulu menyusun ulang bagian
              transaksi tertentu menjadi <em>preimage</em> (rangkaian byte bahan baku sebelum di-hash)
              lalu menghitung hash 32-byte bernama{' '}
              <TermTip moduleId={6} termId="sighash"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                Sighash / Signature Hash (ringkasan kriptografis isi transaksi yang menjadi pesan
                resmi untuk ditandatangani)
              </strong></TermTip>
              . Bagian mana saja yang dikunci oleh sighash diatur oleh{' '}
              <TermTip moduleId={6} termId="sighash-flags"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                Sighash Flag (kode penanda 1 byte di ujung tanda tangan yang memilih komponen input
                dan output mana yang dikunci)
              </strong></TermTip>
              .
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  SIGHASH_ALL (0x01) / DEFAULT (0x00)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Mode yang dipakai hampir semua wallet secara bawaan: mengunci <strong>semua input</strong> dan{' '}
                  <strong>semua output</strong>. Jika ada satu angka satoshi atau alamat tujuan
                  diubah di jaringan, nilai sighash berubah total dan tanda tangan langsung batal.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                  SIGHASH_NONE (0x02) &amp; SINGLE (0x03)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <code className="font-mono">NONE</code> hanya mengunci input dan membiarkan output
                  kosong (siapa pun boleh mengisi alamat penerima);{' '}
                  <code className="font-mono">SINGLE</code> hanya mengunci satu output dengan nomor
                  urut indeks yang sama dengan inputnya.
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <FileSignature className="h-4 w-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Penggabung + SIGHASH_ANYONECANPAY (0x80)</span>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <p>
                Flag dasar (<code className="font-mono">ALL</code>,{' '}
                <code className="font-mono">NONE</code>, atau{' '}
                <code className="font-mono">SINGLE</code>) dapat digabungkan dengan bit{' '}
                <code className="font-mono font-semibold">0x80</code> bernama{' '}
                <strong>ANYONECANPAY</strong> (siapa saja boleh menambah input lain):
              </p>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Contoh nyata: ALL | ANYONECANPAY (0x81)
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Penandatangan mengunci <em>input miliknya sendiri</em> dan{' '}
                  <em>seluruh output tujuan</em> (misalnya target patungan 1 BTC), namun
                  mengizinkan orang lain menambahkan input tambahan agar total dananya tercapai.
                </p>
              </div>
              <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 p-3">
                <div className="font-semibold text-sky-900 dark:text-sky-200">Perbaikan Penting di Taproot (BIP 341)</div>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  Di BIP 143 (SegWit v0), sighash hanya mencantumkan jumlah satoshi untuk input yang
                  sedang ditandatangani. Di BIP 341 (<em>TapSighash</em>), node ikut mem-hash jumlah
                  satoshi dan <code className="font-mono">scriptPubKey</code> semua input untuk
                  mencegah penipuan biaya fee pada hardware wallet.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Perbandingan Matematika ECDSA vs Schnorr BIP 340 */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Dua Skema Tanda Tangan Bitcoin: ECDSA vs Schnorr (BIP 340)</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Mengapa Bitcoin Menambahkan Schnorr Setelah Bertahun-Tahun Memakai ECDSA?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Keduanya bekerja pada kurva eliptik <code className="font-mono">secp256k1</code> yang
            sama, tetapi memakai rumus pembuatan tanda tangan yang berbeda:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                ECDSA (Legacy &amp; SegWit v0)
              </h3>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                70–72 byte (DER + Flag)
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Menghitung titik sementara <code className="font-mono">R = k · G</code> dari angka
              rahasia sekali pakai bernama{' '}
              <TermTip moduleId={6} termId="nonce-k">
                <strong>nonce k</strong>
              </TermTip>{' '}
              (angka acak rahasia unik untuk
              satu tanda tangan saja), lalu mengambil koordinat <code className="font-mono">r = R.x mod n</code>{' '}
              dan menyelesaikan persamaan:
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              s = k⁻¹ · (z + r · d) mod n
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>
                <TermTip moduleId={6} termId="der-encoding">
                  <strong>Pengodean DER (Distinguished Encoding Rules):</strong>
                </TermTip>{' '}
                format pembungkus
                byte panjang variabel (<code className="font-mono">30 44 02 20 [r] 02 20 [s]</code>)
                yang boros sekitar 6–8 byte tambahan.
              </li>
              <li>
                <strong>Normalisasi Low-S (BIP 62 / BIP 146):</strong> karena{' '}
                <code className="font-mono">(r, s)</code> dan{' '}
                <code className="font-mono">(r, n - s)</code> sama-sama sah secara matematika,
                penanda tangan memilih <code className="font-mono">s &le; n/2</code> agar bentuknya
                tunggal dan tidak dapat dibalik pihak luar (malleability). Perlu dicatat konteksnya:
                BIP 146 menjadikan low-S syarat <strong>konsensus</strong> hanya untuk spend witness
                SegWit v0; pada input legacy, tanda tangan high-S tetap valid secara konsensus,
                tetapi dianggap non-standard oleh kebijakan relay/mempool. Karena itu signer di
                halaman ini selalu menormalisasi ke low-S.
              </li>
              <li>
                <strong>Tidak linear:</strong> karena mengandung pembagian invers{' '}
                <code className="font-mono">k⁻¹</code>, dua tanda tangan ECDSA tidak bisa digabung
                langsung menjadi satu.
              </li>
            </ul>
          </div>

          <div className="min-w-0 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/20 p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Schnorr BIP 340 (Taproot v1)
              </h3>
              <span className="font-mono text-xs font-semibold text-amber-900 dark:text-amber-200">
                Tepat 64 byte (atau 65 byte)
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Diaktifkan lewat Taproot (2021). Menggunakan kunci publik 32-byte tanpa awalan (
              <em>x-only pubkey</em> yang memaksa koordinat <code className="font-mono">y</code>{' '}
              selalu genap) dan menghitung persamaan penjumlahan linear murni:
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-amber-200 [overflow-wrap:anywhere]">
              e = H_tagged(&quot;BIP0340/challenge&quot;, R.x || P.x || m) mod n
              <br />s = (k + e · d) mod n &rarr; Verifikasi: s·G == R + e·P
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>
                <strong>Ringkas tanpa DER:</strong> langsung menempelkan 32 byte{' '}
                <code className="font-mono">R.x</code> + 32 byte{' '}
                <code className="font-mono">s</code> = 64 byte (65 byte hanya jika flag bukan{' '}
                <code className="font-mono">0x00</code>).
              </li>
              <li>
                <strong>Linear (MuSig2):</strong> persamaan{' '}
                <code className="font-mono">s = k + e·d</code> bersifat linear, sehingga kunci dan nonce dapat diagregasikan (dengan komitmen MuSig2 anti rogue-key) sehingga
                multisig 3-dari-3 bisa digabung di luar blockchain menjadi 1 pubkey &amp; 1 tanda
                tangan tunggal (lebih murah &amp; privat).
              </li>
              <li>
                <strong>Batch Verification:</strong> node bisa memeriksa ribuan tanda tangan Schnorr
                sekaligus jauh lebih cepat daripada memeriksa satu per satu.
              </li>
            </ul>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/40 px-5 py-3.5 text-xs text-red-950 dark:text-red-100">
          <ShieldAlert className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Bahaya Fatal Nonce Reuse (Memakai Angka k yang Sama Dua Kali):</strong> Baik pada
            ECDSA maupun Schnorr, jika dompet gagal menghasilkan angka <code className="font-mono">k</code>{' '}
            yang unik dan memakai <code className="font-mono">k</code> yang persis sama pada dua
            pesan berbeda, siapa pun dapat menyelesaikan dua persamaan tanda tangan itu untuk
            menghitung dan mencuri <strong>kunci privat asli</strong> dalam hitungan milidetik. Karena
            itulah Bitcoin memakai <strong>RFC 6979</strong> (ECDSA) dan{' '}
            <strong>BIP 340 deterministik + aux_rand</strong> (Schnorr). Anda bisa membuktikan
            kebocoran ini langsung di simulator di bawah.
          </span>
        </div>
      </div>
    </section>
  );
}
