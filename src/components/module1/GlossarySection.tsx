import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface GlossaryTerm {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE1_GLOSSARY: GlossaryTerm[] = [
  {
    id: 'hash',
    term: 'Fungsi Hash (Digest)',
    shortMeaning: 'Rumus satu arah yang mengubah data ukuran bebas menjadi kode tetap 32/20 byte.',
    plainExplanation:
      'Penjelasan lanjutan: Secara matematis, fungsi hash memetakan masukan dengan panjang sembarang (0 byte sampai gigabyte) ke keluaran berpanjang tetap yang disebut digest (ringkasan hash). Sifat deterministik (selalu konsisten) menjamin komputer mana pun di dunia akan menghitung nilai digest yang sama persis untuk masukan yang sama.',
    bitcoinRole:
      'Dipakai sebagai pengenal transaksi (TXID) — “unik” secara praktis/probabilistik, tabrakan teoretis tetap mungkin tetapi sangat tidak layak ditemukan — penyambung rantai blok (Prev Block Hash), struktur Merkle Tree (pohon ringkasan transaksi), hingga bahan alamat Bitcoin.',
    specReference: 'src/hash.h · FIPS 180-4',
    example:
      'Kalimat "Kirim 1 BTC" selalu menghasilkan SHA-256 yang sama persis, tetapi mengubah angka 1 menjadi 2 langsung mengubah seluruh digest-nya.',
  },
  {
    id: 'deterministik-preimage',
    term: 'Deterministik & Preimage Resistant',
    shortMeaning: 'Konsisten hasilnya (deterministik) namun secara komputasi tidak layak dibalik ke data asal (satu arah secara praktis).',
    plainExplanation:
      'Penjelasan lanjutan: Deterministik berarti tidak ada unsur acak di dalam fungsi hash—masukan identik pasti menghasilkan keluaran identik. Preimage resistant (tahan pencarian balik) berarti jika seseorang hanya diberi kode hash-nya, tidak ada cara yang diketahui selain mencoba satu per satu (brute-force); untuk pesan berentropi rendah seperti PIN atau kata sandi pendek, pencarian kamus justru bisa berhasil karena setiap kandidat dapat diverifikasi dengan hashing.',
    bitcoinRole:
      'Memungkinkan penambang membuktikan kerja Proof-of-Work secara sah dan memungkinkan alamat Bitcoin dibagikan tanpa membocorkan kunci publik mentahnya.',
    specReference: 'FIPS 180-4 (Sifat Keamanan Kriptografis SHA-256)',
    example:
      'Anda dapat langsung menghitung SHA-256("satoshi") dalam mikrodetik, tetapi tidak bisa membalik hash a0e7... untuk mengetahui kata aslinya.',
  },
  {
    id: 'avalanche',
    term: 'Efek Avalanche (Efek Longsor) & Tamper-Evident',
    shortMeaning: 'Secara statistik, mengubah 1 bit masukan merombak sekitar separuh bit keluaran; jumlah pastinya berbeda tiap percobaan.',
    plainExplanation:
      'Penjelasan lanjutan: Di dalam 64 putaran kompresi SHA-256, tiap bit masukan dicampur melalui operasi bitwise (pergeseran dan penggabungan bit logika AND, XOR, ROTR). Akibatnya perubahan sekecil 1 bit (dari 0 ke 1) menyebar ke seluruh 256 bit keluaran sehingga sifat datanya tamper-evident (langsung ketahuan jika dimanipulasi).',
    bitcoinRole:
      'Menjadikan penambangan Bitcoin murni berbasis probabilitas (tidak bisa dicari polanya) serta mencegah pengubahan nilai transaksi di jaringan.',
    specReference: 'src/crypto/sha256.cpp (Transform · 64 Putaran)',
    example:
      'Simulator Input A vs Input B adalah satu percobaan: rasio bit yang berubah bisa di atas atau di bawah ~50%, dengan rata-rata mendekati separuh dari 256 bit.',
  },
  {
    id: 'bit-byte',
    term: 'Bit dan Byte',
    shortMeaning: 'Satuan dasar memori komputer (1 byte = 8 bit biner 0 atau 1).',
    plainExplanation:
      'Penjelasan lanjutan: Bit (binary digit) hanya menyimpan dua kemungkinan nilai: 0 atau 1. Delapan bit dikelompokkan menjadi 1 byte yang dapat mewakili 256 nilai (0 sampai 255). Seluruh struktur protokol Bitcoin—dari header blok 80 byte hingga kunci publik 33 byte—diukur secara presisi dalam satuan byte.',
    bitcoinRole:
      'Header blok Bitcoin selalu tepat 80 byte, hasil SHA-256 selalu tepat 32 byte (256 bit), dan HASH160 selalu tepat 20 byte (160 bit).',
    specReference: 'Standar Representasi Biner · src/serialize.h',
    example:
      'Huruf ASCII "A" disimpan oleh komputer sebagai 1 byte: desimal 65, biner 01000001, atau hex 41.',
  },
  {
    id: 'hex',
    term: 'Hex (Heksadesimal)',
    shortMeaning: 'Sistem bilangan basis-16 (0–9 dan a–f) untuk menampilkan 1 byte sebagai 2 huruf.',
    plainExplanation:
      'Penjelasan lanjutan: Membaca angka biner 256 bit (deretan 256 angka nol dan satu) sangat rentan salah baca. Sistem heksadesimal memakai 16 simbol (0–9 untuk nilai 0–9, dan a–f untuk nilai 10–15) sehingga 4 bit pas menjadi 1 simbol hex, dan 1 byte (8 bit) pas tampil sebagai 2 simbol hex.',
    bitcoinRole:
      'Seluruh TXID, hash blok, kunci publik mentah, dan raw transaction (transaksi mentah) ditampilkan dalam format hex di alat pengembang maupun block explorer.',
    specReference: 'src/util/strencodings.cpp (HexStr / ParseHex)',
    example:
      'Output SHA-256 sepanjang 32 byte selalu ditampilkan sebagai 64 karakter hex (32 × 2 karakter).',
  },
  {
    id: 'sha256',
    term: 'SHA-256 (Secure Hash Algorithm 256-bit)',
    shortMeaning: 'Algoritma hash utama Bitcoin dengan keluaran 32 byte (256 bit).',
    plainExplanation:
      'Penjelasan lanjutan: SHA-256 bekerja menggunakan konstruksi Merkle-Damgård: data masukan dipotong menjadi blok-blok 64 byte, lalu masing-masing blok membarui 8 buah register (variabel penampung 32-bit H0–H7) melalui 64 putaran pencampuran dengan konstanta K0–K63.',
    bitcoinRole:
      'Menjadi pondasi utama untuk skrip SegWit (P2WSH), Taproot (tagged hash), serta tahap awal SHA-256d dan HASH160.',
    specReference: 'FIPS 180-4 · src/crypto/sha256.cpp (CSHA256)',
    example:
      'Bahkan pesan kosong 0 byte memiliki keluaran tetap: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855.',
  },
  {
    id: 'sha256d',
    term: 'SHA-256d (Double SHA-256)',
    shortMeaning: 'Menjalankan SHA-256 dua kali: SHA256(SHA256(data)) untuk keamanan ekstra.',
    plainExplanation:
      'Penjelasan lanjutan: SHA-256 memang memiliki sifat length-extension (dari digest suatu pesan dapat disambung tanpa tahu isinya), tetapi itu hanya berbahaya untuk konstruksi MAC secret-prefix. Data yang di-hash Bitcoin bersifat publik, jadi Bitcoin Core memakai SHA-256 dua kali (CHash256) sebagai konvensi protokol untuk TXID, hash blok, Merkle tree, dan checksum Base58Check.',
    bitcoinRole:
      'Wajib digunakan pada perhitungan TXID, hash header blok Proof-of-Work, Merkle Tree, dan checksum alamat Base58Check. TXID tidak memasukkan witness, sedangkan WTXID memasukkan witness (BIP 141).',
    specReference: 'src/hash.h (CHash256 & Hash())',
    example:
      'Header Blok Genesis #0 (80 byte) setelah melewati SHA-256d menghasilkan hash berawalan 10 angka nol: 000000000019d668...',
  },
  {
    id: 'hash160',
    term: 'HASH160 & RIPEMD-160',
    shortMeaning: 'Kombinasi RIPEMD160(SHA256(data)) untuk meringkas data menjadi 20 byte.',
    plainExplanation:
      'Penjelasan lanjutan: RIPEMD-160 adalah fungsi hash 160-bit (20 byte) independen yang rancangannya berbeda dari keluarga SHA. Menjalankan SHA-256 lalu RIPEMD-160 memperkecil ukuran hash sebesar 37,5% (dari 32 byte menjadi 20 byte); trade-off-nya batas generik collision resistance turun ke orde ~80 bit — tetap sangat kuat untuk pemakaian Bitcoin, tetapi bukan tanpa pengorbanan teoretis.',
    bitcoinRole:
      'Memampatkan data menjadi 20 byte: HASH160(pubkey) untuk P2PKH (Legacy 1...) dan P2WPKH (SegWit v0 bc1q...); HASH160(redeemScript) untuk P2SH (3...) — pada nested P2SH-P2WPKH pola itu diterapkan dua kali: HASH160(0014+HASH160(pubkey)).',
    specReference: 'src/hash.h (CHash160) · src/crypto/ripemd160.cpp',
    example:
      'Kunci publik k=1 (33 byte) diringkas lewat HASH160 menjadi 751e76e8199196d454941c45d1b3a323f1433bd6 (20 byte).',
  },
  {
    id: 'endianness',
    term: 'Little-Endian vs Big-Endian',
    shortMeaning: 'Perbedaan arah urutan penulisan byte (dari kanan vs dari kiri).',
    plainExplanation:
      'Penjelasan lanjutan: Prosesor modern menyimpan angka di memori mulai dari byte bernilai paling kecil (Little-Endian). Saat angka 256-bit hasil SHA-256d ditampilkan ke manusia sebagai teks hex di block explorer, Bitcoin Core membalik susunan 32 byte-nya menjadi Big-Endian sehingga angka nol penentu tingkat kesulitan mining tampil di depan.',
    bitcoinRole:
      'Sangat penting dipahami saat membedah data mentah: TXID dan Block Hash di dalam struktur byte transaksi/blok selalu ditulis terbalik per byte dibanding tampilan explorer.',
    specReference: 'src/uint256.h (GetHex membalik urutan byte uint256)',
    example:
      'Hasil memori mentah Blok Genesis diakhiri "00 00 00 00 00", tetapi di explorer tampil di awal sebagai "000000000019d668...".',
  },
  {
    id: 'padding',
    term: 'Padding (Penggenapan Blok 64 Byte)',
    shortMeaning: 'Penambahan byte penanda 0x80, angka nol, dan panjang bit agar pas kelipatan 64 byte.',
    plainExplanation:
      'Penjelasan lanjutan: Mesin kompresi SHA-256 hanya menerima blok berkapasitas tepat 64 byte (512 bit). Oleh karena itu aturan FIPS 180-4 mewajibkan penempelan 1 byte 0x80 (bit 10000000), disusul byte 0x00 secukupnya, lalu diakhiri 8 byte catatan panjang pesan asli dalam satuan bit (64-bit big-endian).',
    bitcoinRole:
      'Header blok Bitcoin yang berukuran 80 byte otomatis diperluas melalui padding menjadi 128 byte (2 blok penuh 64 byte) sebelum dikompresi oleh ASIC penambang.',
    specReference: 'FIPS 180-4 Bagian 5.1.1 · src/crypto/sha256.cpp',
    example:
      'Input 7 byte ("Satoshi") + 1 byte 0x80 + 48 byte 0x00 + 8 byte panjang (56 bit) = pas 64 byte (1 blok).',
  },
];

interface GlossarySectionProps {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySection({ focusTerm }: GlossarySectionProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE1_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE1_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE1_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE1_GLOSSARY.length) % MODULE1_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 1</span>
            </div>
            <h2 id="glossary-heading" className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Pendalaman Istilah Teknis (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Di bagian materi, setiap istilah teknis sudah diberi arti singkat dalam tanda kurung.
              Buka kartu glosarium ini untuk pendalaman konsep dan referensi Bitcoin Core-nya.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE1_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        {/* Kartu Kamus Istilah */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE1_GLOSSARY.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="group flex flex-col justify-between rounded-xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-amber-600 hover:bg-amber-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors cursor-pointer"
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

      {/* Popup Modal Kamus Istilah */}
      {activeTerm && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="glossary-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            className="flex w-full max-w-xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4 sm:px-6">
              <div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Glosarium Modul 1 · {selectedIndex + 1} dari {MODULE1_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-modal-title"
                  className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100"
                >
                  {activeTerm.term}
                </h3>
              </div>
              <button
                type="button"
                autoFocus aria-label="Tutup popup glosarium"
                onClick={() => setSelectedIndex(null)}
                className="rounded-lg border border-line dark:border-slate-800 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Isi Modal */}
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

              <div className="rounded-lg border border-line dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Acuan Teknis:</span>{' '}
                {activeTerm.specReference}
              </div>

              <div className="rounded-xl border border-line dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 p-4">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">Contoh Konkret</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeTerm.example}
                </p>
              </div>
            </div>

            {/* Footer Navigasi Antar Istilah */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-3 py-3 sm:px-6 sm:py-3.5 bg-slate-50/70 dark:bg-slate-950/70 rounded-b-2xl">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex(
                    (selectedIndex - 1 + MODULE1_GLOSSARY.length) % MODULE1_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE1_GLOSSARY.length)}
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
