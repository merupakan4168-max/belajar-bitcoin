import { ArrowRight, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';
import { bytesToHex, sha256, utf8ToBytes } from '../../crypto/hash';

const SAMPLE_HASH_A = bytesToHex(sha256(utf8ToBytes('Kirim 1 BTC')));
const SAMPLE_HASH_B = bytesToHex(sha256(utf8ToBytes('Kirim 2 BTC')));

export function ConceptSection() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Ide Inti (Bahasa Sederhana + Arti Istilah Teknis di Dalam Kurung) */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-5 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">01. Konsep Dasar</div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Apa Sebenarnya Fungsi Hash Itu?
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Saat komputer memverifikasi keaslian file unduhan, sistem menghitung sebuah{' '}
              <em>checksum</em> (kode penguji kecocokan data).{' '}
              <TermTip moduleId={1} termId="hash"><strong className="font-semibold text-slate-900 dark:text-slate-100">
                Fungsi hash (rumus satu arah yang mengubah data ukuran apa pun menjadi ringkasan
                berukuran tetap)
              </strong></TermTip>{' '}
              bekerja dengan prinsip yang sama: ia menghasilkan sidik jari matematis dari suatu
              data—baik itu kalimat pendek, satu transaksi, maupun seluruh isi blok Bitcoin.
            </p>
            <p>
              Di dalam protokol Bitcoin, fungsi hash kriptografis (fungsi pengacakan data untuk
              keamanan) wajib memenuhi empat sifat ketat berikut:
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Deterministik (Selalu Konsisten)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Data masukan yang sama persis selalu menghasilkan keluaran hash yang sama, kapan
                  pun dan di komputer mana pun ia dihitung.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Preimage Resistant (Satu Arah / Tidak Bisa Dibalik)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Komputer dapat menghitung hash dalam hitungan mikrodetik, tetapi secara komputasi tidak layak menebak
                  isi data aslinya hanya dengan melihat kode hash-nya — kecuali bila ruang tebakannya memang kecil (mis. PIN pendek), yang tetap dapat ditemukan lewat pencarian kamus.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <TermTip moduleId={1} termId="avalanche">3. Efek Avalanche (Perubahan Kecil Mengacak Total)</TermTip>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Ubah satu karakter atau satu <em>bit</em> (unit terkecil bernilai 0 atau 1) saja,
                  maka secara statistik sekitar separuh bit hasil hash berubah acak tanpa pola.
                  Jumlah pastinya berbeda-beda pada setiap percobaan, bukan selalu tepat 50%.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  4. Fixed-Length Output (Panjang Tetap)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Baik masukannya kosong (0 <em>byte</em> / satuan data 8 bit) maupun dokumen besar,
                  ukuran kode keluaran SHA-256 selalu tepat 32 byte.
                </p>
              </div>
            </div>
          </div>

          {/* Contoh Konkret di Sisi Kanan */}
          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Contoh Nyata: Efek Avalanche pada SHA-256
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Perhatikan perubahan satu angka berikut ini pada hasil SHA-256 asli:
              </p>

              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Input A: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">Kirim 1 BTC</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs break-all text-sky-900 dark:text-sky-200 leading-relaxed">
                    {SAMPLE_HASH_A}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Input B: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">Kirim 2 BTC</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs break-all text-amber-900 dark:text-amber-200 leading-relaxed">
                    {SAMPLE_HASH_B}
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              Sifat ini membuat setiap transaksi dan blok di Bitcoin bersifat{' '}
              <em>tamper-evident</em> (perubahan sekecil apa pun langsung merusak seluruh kode
              pengenalnya sehingga langsung ditolak node).
            </p>
          </div>
        </div>
      </div>

      {/* Bagian 2: Tiga Varian Hash di Bitcoin */}
      <div className="space-y-4">
        <div>
          <div className="text-xs font-medium text-sky-800 dark:text-sky-300">02. Penerapan di Bitcoin</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Tiga Jenis Hash yang Dipakai Bitcoin
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Bitcoin memadukan tiga fungsi hash berikut untuk kebutuhan yang berbeda:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1: SHA-256 */}
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono font-semibold text-sky-800 dark:text-sky-300">
                Panjang output: 32 byte (64 huruf hex)
              </div>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">1. SHA-256</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Algoritma pengacak utama. Data masuk terlebih dahulu melewati proses{' '}
                <TermTip moduleId={1} termId="padding">
                  <em>padding</em>
                </TermTip>{' '}
                (penambahan byte penutup agar pas kelipatan 64 byte), lalu diolah
                selama 64 putaran kompresi hingga keluar 32 byte <em>digest</em> (hasil ringkas hash).
              </p>
            </div>
            <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-slate-100">Dipakai untuk:</strong> Fondasi dua varian hash
              lainnya, <em>P2WSH</em> (pembayaran berbasis hash skrip SegWit), dan{' '}
              <em>tagged hash</em> (hash berlabel khusus) pada Taproot.
            </div>
          </div>

          {/* Card 2: SHA-256d */}
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300">
                Panjang output: 32 byte (64 huruf hex)
              </div>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                2. SHA-256d (Double SHA-256)
              </h3>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                <span>Data</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>SHA-256</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>SHA-256</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Data di-hash dengan SHA-256, lalu hasilnya langsung di-hash lagi dengan SHA-256
                sesuai konvensi Bitcoin Core (CHash256). Karena data yang di-hash di sini bersifat publik (TXID/hash blok) — bukan MAC dengan kunci rahasia — pertimbangan utamanya bukan length-extension attack.
              </p>
            </div>
            <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-slate-100">Dipakai untuk:</strong> Menghitung{' '}
              <strong>TXID</strong> (ID Transaksi) dan <strong>Hash Blok</strong> pada{' '}
              <em>Proof-of-Work</em> (pembuktian kerja komputasi saat menambang blok). TXID dihitung
              dari transaksi tanpa data <em>witness</em>, sedangkan WTXID memasukkan witness; pada
              transaksi legacy tanpa witness, TXID dan WTXID bernilai sama.
            </div>
          </div>

          {/* Card 3: HASH160 */}
          <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300">
                Panjang output: 20 byte (40 huruf hex)
              </div>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">3. HASH160 (20 Byte)</h3>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                <span>Data</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>SHA-256</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                <span>RIPEMD-160</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Data di-hash dengan SHA-256 (32 byte), lalu diringkas dengan{' '}
                <strong>RIPEMD-160</strong> (algoritma hash 160-bit) agar ukurannya menyusut menjadi
                20 byte saja.
              </p>
            </div>
            <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-slate-100">Dipakai untuk:</strong> Membuat{' '}
              <strong>Alamat Bitcoin</strong> agar lebih ringkas disalin dan hemat ruang penyimpanan
              di blok.
            </div>
          </div>
        </div>

        {/* Catatan Singkat Istilah Hex & Byte */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/70 px-5 py-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong className="text-slate-900 dark:text-slate-100">Catatan singkat format:</strong> Data mentah komputer
            tersusun dari <TermTip moduleId={1} termId="bit-byte"><strong>byte</strong></TermTip> (1 byte = 8 bit angka biner). Agar ringkas dibaca di
            layar, tiap 1 byte ditulis memakai 2 karakter <strong>hex</strong> (heksadesimal: angka{' '}
            <code className="font-mono">0–9</code> dan huruf{' '}
            <code className="font-mono">a–f</code>). Jadi 32 byte tampil sebagai 64 karakter hex,
            sedangkan 20 byte tampil sebagai 40 karakter hex. Penjelasan lanjutan setiap istilah
            tersedia di Glosarium di bawah.
          </div>
          <div className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium shrink-0">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Semua kunci uji hanya untuk latihan</span>
          </div>
        </div>
      </div>
    </section>
  );
}
