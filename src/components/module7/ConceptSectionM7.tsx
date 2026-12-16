import { GitBranch, Layers3, LockKeyhole, Sparkles } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM7() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: SegWit dan malleability */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. SegWit (BIP 141): Memindahkan Saksi Keluar dari TXID
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Mengapa Tanda Tangan Bisa Diubah Tanpa Mengubah Arti Transaksi, dan Bagaimana SegWit
          Menutup Celah Itu
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Sebelum tahun 2017, bukti kepemilikan koin ditaruh di{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                scriptSig (skrip pembuka di dalam setiap input)
              </strong>{' '}
              yang ikut di-hash saat menghitung TXID. Tanda tangan ECDSA dibungkus format DER
              (ASN.1) yang memiliki lebih dari satu cara penulisan yang masih sah.
            </p>
            <p>
              Pihak ketiga bisa mengambil transaksi dari mempool, mengubah byte padding DER tanpa
              mengubah makna matematisnya, lalu menyebarkan versi dengan TXID berbeda. Transaksi
              turunan yang mengacu ke TXID lama menjadi gagal. Inilah{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                transaction malleability (kebolehubahan ID transaksi)
              </strong>
              , yang pernah membuat pertukaran koin dan protokol Lightning sulit diandalkan.
            </p>
            <p>
              BIP 141 memindahkan tanda tangan dan kunci publik ke struktur{' '}
              <TermTip moduleId={7} termId="segwit-witness"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                witness (saksi)
              </strong></TermTip>{' '}
              yang ditempatkan setelah semua output, dengan penanda{' '}
              <code className="font-mono">0x00 0x01</code>. TXID sekarang dihitung dari versi
              transaksi tanpa witness, sedangkan{' '}
              <TermTip moduleId={7} termId="txid-wtxid"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                WTXID (witness TXID)
              </strong></TermTip>{' '}
              menghitung seluruh byte termasuk witness.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  TXID (tanpa witness)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Dipakai sebagai penunjuk UTXO (outpoint). Karena witness tidak ikut, mengubah
                  tanda tangan tidak pernah mengubah ID yang dipakai transaksi berikutnya.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                  WTXID (dengan witness)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Berubah jika ada satu bit witness diubah. Dipakai untuk komitmen witness di blok
                  dan identitas penuh transaksi di jaringan.
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers3 className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Weight Unit: byte witness harga 1 WU, byte lain 4 WU</span>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <p>
                BIP 141 mengganti batas blok 1 MB dengan{' '}
                <TermTip moduleId={7} termId="weight-vbyte">
                  <strong>4.000.000 Weight Unit (WU)</strong>
                </TermTip>. Rumusnya:
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3 py-3 font-mono text-[11px] leading-relaxed text-slate-100 [overflow-wrap:anywhere]">
                weight = baseBytes × 3 + totalBytes
                <br />
                vByte = ceil(weight / 4)
              </div>
              <p>
                Artinya data yang dipindah ke witness mendapat{' '}
                <strong>diskon 75%</strong>. Transaksi dengan banyak input jauh lebih murah dalam
                vByte dibanding versi Legacy yang memasukkan semua tanda tangan ke base transaction.
              </p>
              <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 p-3">
                <div className="font-semibold text-sky-900 dark:text-sky-200">Contoh angka</div>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  100 byte base + 100 byte witness = 100×4 + 100×1 = 500 WU = 125 vByte. Versi
                  Legacy dengan 200 byte base akan mencapai 800 WU = 200 vByte.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Taproot key-path vs script-path */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Taproot (BIP 341): Satu Alamat, Banyak Jalan Keluar</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Kunci Tunggal di Depan, Pohon MAST di Belakang
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Taproot memakai kunci x-only 32 byte (BIP 340) dan Bech32m (<code className="font-mono">bc1p</code>).
            Kunci yang terlihat di blockchain bukan kunci internal murni, melainkan kunci hasil
            tweak.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">Jalur Kunci (Key-Path)</h3>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">1 item · 64 byte</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Semua pihak setuju, maka kunci agregat hasil tweak{' '}
              <code className="font-mono">Q = P + t·G</code> ditandatangani langsung dengan Schnorr.
              Di rantai hanya terlihat satu tanda tangan 64 byte.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              t = taggedHash(&quot;TapTweak&quot;, P || merkleRoot)
              <br />
              Q = P + t·G
              <br />
              witness = [sig64]
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Paling murah dan paling privat.</li>
              <li>• Multisig MuSig2 tampak seperti transaksi satu orang.</li>
              <li>• Cocok untuk pembayaran normal dan kerja sama yang mulus.</li>
            </ul>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">Jalur Script (Script-Path / MAST)</h3>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">3 item witness</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Jika salah satu kondisi gagal, pemilik memilih satu{' '}
              <TermTip moduleId={7} termId="tapleaf">
                <strong>TapLeaf</strong>
              </TermTip>{' '}
              dari pohon Merkle. Script yang dipilih diungkap bersama{' '}
              <strong>control block</strong> berisi paritas kunci output, kunci internal, dan jalur
              saudara Merkle.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              TapLeaf = taggedHash(&quot;TapLeaf&quot;, 0xc0 || compactSize(len(script)) || script)
              <br />
              TapBranch = taggedHash(&quot;TapBranch&quot;, sorted(A,B))
              <br />
              witness = [sig64, script, controlBlock]
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <li>• Hanya daun yang dipakai yang terlihat; kondisi lain tetap tersembunyi.</li>
              <li>• Biaya naik, tapi tetap lebih hemat dari multisig Legacy.</li>
              <li>• Dieksekusi dengan aturan Tapscript BIP 342 dan TapSighash BIP 341.</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/35 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            <span>Kesimpulan: alamat yang sama untuk kedua jalur</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Baik key-path maupun script-path membuktikan kepemilikan terhadap scriptPubKey{' '}
            <code className="font-mono">0x51 0x20 &lt;Q&gt;</code> yang sama. Pengamat blockchain tidak
            bisa membedakan apakah alamat itu milik satu orang, multisig, atau sepuluh kondisi
            warisan—sampai jalur script benar-benar dipakai.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <GitBranch className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Simulator di bawah merakit struktur dan ukuran transaksi dari byte yang diserialisasi nyata untuk keempat format: Legacy, P2WPKH,
              P2TR key-path, dan P2TR script-path. Byte tanda tangannya adalah contoh/demo (dilabeli di simulator), bukan tanda tangan kriptografis yang valid.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
