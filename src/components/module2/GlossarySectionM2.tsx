import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM2 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE2_GLOSSARY: GlossaryTermM2[] = [
  {
    id: 'privkey',
    term: 'Kunci Privat & Skalar (k)',
    shortMeaning: 'Angka bulat rahasia 256-bit (1 s.d. n − 1) yang menentukan hak belanja koin.',
    plainExplanation:
      'Penjelasan lanjutan: Dalam matematika kurva eliptik, kunci privat disebut skalar (angka pengali tunggal) berukuran 32 byte. Tidak ada struktur rumit di dalamnya—hanya bilangan bulat antara 1 dan n − 1 yang dihasilkan dari sumber acak kriptografis.',
    bitcoinRole:
      'Siapa pun yang memiliki skalar k dapat menghitung tanda tangan digital ECDSA atau Schnorr yang valid untuk menghabiskan UTXO milik kunci publik pasangannya.',
    specReference: 'src/key.cpp (CKey) · libsecp256k1 (secp256k1_ec_seckey_verify)',
    example:
      'Kunci latihan paling sederhana adalah k = 1 (0000...0001). Kunci sungguhan harus acak merata di seluruh ruang 256-bit.',
  },
  {
    id: 'pubkey',
    term: 'Kunci Publik (Q = k × G)',
    shortMeaning: 'Titik koordinat (x, y) di atas kurva hasil perkalian kunci privat dengan titik G.',
    plainExplanation:
      'Penjelasan lanjutan: Kunci publik diperoleh lewat scalar multiplication (perkalian titik pada kurva), bukan perkalian aritmetika biasa. Karena sifatnya satu arah, menyebarkan koordinat (x, y) ke seluruh jaringan tetap aman karena nilai k tidak dapat diturunkan balik dari Q.',
    bitcoinRole:
      'Dipakai node untuk memeriksa keabsahan tanda tangan transaksi serta menjadi bahan dasar pembuatan alamat Bitcoin lewat HASH160 atau TapTweak.',
    specReference: 'libsecp256k1 (secp256k1_ec_pubkey_create) · src/pubkey.cpp',
    example:
      'Untuk k = 1, Q = 1 × G menghasilkan koordinat x = 79be667e...f81798 dan y genap = 483ada77...b10d4b8.',
  },
  {
    id: 'secp256k1',
    term: 'Kurva secp256k1 & Finite Field (mod p)',
    shortMeaning: 'Kurva y² ≡ x³ + 7 (mod p) dalam ruang sisa bagi bilangan prima raksasa p.',
    plainExplanation:
      'Penjelasan lanjutan: secp256k1 adalah parameter standar kurva Koblitz 256-bit dari spesifikasi SEC 2. Semua penjumlahan, pengurangan, perkalian, dan pembagian koordinat dihitung menggunakan modulo p (operasi sisa bagi bilangan prima p = 2²⁵⁶ − 2³² − 977) sehingga seluruh titik tetap berbentuk bilangan bulat presisi tinggi.',
    bitcoinRole:
      'Menjadi pondasi tunggal seluruh sistem kunci, alamat, ECDSA, dan Schnorr (Taproot) di Bitcoin Core.',
    specReference: 'SEC 2 (Certicom) · libsecp256k1',
    example:
      'Di grafik simulasi modul ini dipakai versi miniatur mod 17, sedangkan tombol kalkulatornya memakai nilai p asli 256-bit.',
  },
  {
    id: 'generator-g',
    term: 'Titik Generator (G) & Point Addition',
    shortMeaning: 'Titik awal baku tempat penjumlahan titik di kurva selalu dimulai.',
    plainExplanation:
      'Penjelasan lanjutan: Point addition (penjumlahan dua titik kurva) bekerja dengan menarik garis lurus yang memotong dua titik (atau garis singgung bila menjumlahkan titik dengan dirinya sendiri), mencari titik potong ketiga di kurva, lalu memantulkannya terhadap sumbu-x (y → p − y) menjadi titik hasil.',
    bitcoinRole:
      'Semua wallet Bitcoin di dunia wajib memakai koordinat titik awal G yang persis sama sehingga kunci privat yang sama selalu menghasilkan titik yang sama. Perhatikan: bentuk compressed/uncompressed menghasilkan HASH160 dan alamat berbeda, dan satu kunci dapat menghasilkan banyak format alamat (Modul 3).',
    specReference: 'SEC 2 Parameter secp256k1 (Konstanta G)',
    example:
      'Untuk k = 2, Bitcoin menghitung 2G = G + G memakai rumus garis singgung modular dan pantulan vertikal.',
  },
  {
    id: 'compressed',
    term: 'Compressed Key & Parity (02 / 03)',
    shortMeaning: 'Penghematan kunci publik dari 65 byte (04) menjadi 33 byte (02 atau 03).',
    plainExplanation:
      'Penjelasan lanjutan: Untuk setiap nilai x yang sah pada persamaan y² ≡ x³ + 7 (mod p), bila x memiliki akar, y-nya berpasangan simetris: satu bernilai genap (y) dan satu bernilai ganjil (p − y) — sebagian nilai x sama sekali tidak punya akar. Karena itu, menyimpan x ditambah 1 byte penanda parity (genap=0x02, ganjil=0x03) sudah cukup bagi node untuk menghitung ulang nilai y secara presisi.',
    bitcoinRole:
      'Memangkas hampir separuh ukuran kunci publik di dalam setiap input transaksi sehingga lebih hemat byte dan lebih murah biaya fee-nya.',
    specReference: 'libsecp256k1 (secp256k1_ec_pubkey_serialize · SECP256K1_EC_COMPRESSED)',
    example:
      'Untuk k = 3, koordinat y berakhiran angka ganjil sehingga format compressed-nya diawali byte 03.',
  },
  {
    id: 'order-n',
    term: 'Orde Kurva (n)',
    shortMeaning: 'Jumlah total titik valid yang dapat dicapai dari G (batas atas nilai kunci privat).',
    plainExplanation:
      'Penjelasan lanjutan: Karena seluruh perhitungan berada di dalam finite field terbatas, melompat sebanyak n kali dari G akan kembali ke titik tak hingga (identitas/nol). Itulah sebabnya kunci privat k wajib bernilai antara 1 hingga n − 1.',
    bitcoinRole:
      'Semua library Bitcoin menolak nilai 0 atau angka >= n sebagai kunci privat tidak valid.',
    specReference: 'SEC 2 (n = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141)',
    example:
      'Nilai n (~1,15 × 10⁷⁷) sangat besar sehingga peluang dua orang secara acak menghasilkan kunci privat yang sama secara praktis nol.',
  },
  {
    id: 'double-and-add',
    term: 'Double-and-Add & ECDLP',
    shortMeaning: 'Algoritma cepat menghitung k × G vs kesulitan komputasional membaliknya (ECDLP).',
    plainExplanation:
      'Penjelasan lanjutan: Mengubah angka k ke bentuk biner (basis 2) memungkinkan perkalian k × G diselesaikan hanya lewat langkah penggandaan (point doubling) dan penjumlahan bila bit = 1—paling banyak 256 langkah. Sebaliknya, mencari k dari Q dikenal sebagai Elliptic Curve Discrete Logarithm Problem (ECDLP) yang belum memiliki solusi cepat pada komputer klasik.',
    bitcoinRole:
      'Menjamin proses pembuatan kunci dan tanda tangan terasa instan di perangkat pengguna sementara memulihkan kunci privat dari kunci publik tetap tidak layak secara komputasi pada komputer klasik (orde ~2^128 operasi Pollard rho; catatan: algoritma Shor pada komputer kuantum secara teoretis dapat menyelesaikannya).',
    specReference: 'libsecp256k1 (ECMult · Pemecahan skalar biner)',
    example:
      'Untuk 13 × G (biner 1101), cukup lakukan: double, add, double, double, add (5 operasi, bukan 12 kali).',
  },
  {
    id: 'x-only',
    term: 'x-only Public Key (32 Byte)',
    shortMeaning: 'Format kunci publik Taproot yang membuang byte awalan 02/03 dengan aturan y genap.',
    plainExplanation:
      'Penjelasan lanjutan: Standar BIP 340 menyederhanakan representasi kunci publik menjadi hanya 32 byte koordinat x saja. Apabila nilai y dari suatu titik ternyata ganjil, kuncinya dinegasikan (k diubah menjadi n − k) sehingga koordinat y pasangannya selalu bernilai genap.',
    bitcoinRole:
      'Digunakan pada seluruh alamat Taproot (bc1p...) dan skema tanda tangan Schnorr yang jauh lebih ringkas.',
    specReference: 'BIP 340 (Schnorr Signatures for secp256k1)',
    example:
      'Untuk k = 3 (BIP 340 Test Vector 0), x-only pubkey-nya berjumlah tepat 32 byte: f9308a01...bce036f9.',
  },
];

interface GlossarySectionM2Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM2({ focusTerm }: GlossarySectionM2Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE2_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE2_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE2_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE2_GLOSSARY.length) % MODULE2_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m2-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 2</span>
            </div>
            <h2
              id="glossary-m2-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Kunci &amp; Kurva (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Pelajari cara kerja matematis lebih dalam di balik setiap istilah teknis kunci privat,
              secp256k1, dan kompresi 33 byte.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE2_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULE2_GLOSSARY.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-amber-600 hover:bg-amber-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors cursor-pointer"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-900">
                  {item.term}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.shortMeaning}
                </p>
              </div>
              <div className="mt-3 text-[11px] font-semibold text-amber-800 dark:text-amber-300 group-hover:underline">
                Penjelasan lanjutan →
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeTerm && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="glossary-m2-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            className="flex w-full max-w-xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4 sm:px-6">
              <div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Glosarium Modul 2 · {selectedIndex + 1} dari {MODULE2_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m2-modal-title"
                  className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100"
                >
                  {activeTerm.term}
                </h3>
              </div>
              <button
                type="button"
                autoFocus aria-label="Tutup popup glosarium"
                onClick={() => setSelectedIndex(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 px-5 py-4 sm:px-6 sm:py-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Penjelasan Lanjutan &amp; Mekanisme
                </div>
                <p className="mt-1">{activeTerm.plainExplanation}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Perannya di Bitcoin</div>
                <p className="mt-1">{activeTerm.bitcoinRole}</p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Acuan Teknis:</span>{' '}
                {activeTerm.specReference}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 p-4">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">Contoh Konkret</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{activeTerm.example}</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-3 py-3 sm:px-6 sm:py-3.5 bg-slate-50/70 dark:bg-slate-950/70 rounded-b-2xl">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex(
                    (selectedIndex - 1 + MODULE2_GLOSSARY.length) % MODULE2_GLOSSARY.length
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer sm:px-3"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="rounded-lg bg-slate-900 dark:bg-slate-950 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE2_GLOSSARY.length)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer sm:px-3"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
