import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM9 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE9_GLOSSARY: GlossaryTermM9[] = [
  {
    id: 'proof-of-work',
    term: 'Proof-of-Work (PoW)',
    shortMeaning: 'Mekanisme konsensus yang membuktikan pemakaian energi komputasi nyata lewat pencarian hash di bawah target.',
    plainExplanation:
      'Penjelasan lanjutan: Penambang berulang kali meng-hash Block Header 80-byte dengan SHA-256d sambil mengubah nonce hingga nilai angkanya <= target 256-bit. Karena hasil hash tak dapat diprediksi, menemukan hash yang sah membuktikan kerja komputasi rata-rata sebanding dengan tingkat kesulitan.',
    bitcoinRole:
      'Menjadikan penulisan ulang sejarah blockchain sangat mahal secara fisik sekaligus mudah diverifikasi oleh siapa saja.',
    specReference: 'src/pow.cpp (CheckProofOfWork) · Bitcoin Whitepaper §4',
    example:
      'Menemukan satu blok mainnet memerlukan sekitar 10^23 percobaan hash, tetapi node memverifikasinya dalam 1 kali hash (< 1 mikrodetik).',
  },
  {
    id: 'block-header-80',
    term: 'CBlockHeader (80 Byte)',
    shortMeaning: 'Kepala blok berukuran tetap 80 byte yang di-hash dua kali oleh penambang.',
    plainExplanation:
      'Penjelasan lanjutan: Terdiri dari 6 field berurutan: nVersion (4 B), hashPrevBlock (32 B), hashMerkleRoot (32 B), nTime (4 B), nBits (4 B), dan nNonce (4 B). Seluruh ribuan transaksi di dalam blok cukup diwakili oleh hashMerkleRoot 32 byte.',
    bitcoinRole:
      'Membuat kecepatan hashing ASIC independen dari jumlah transaksi di dalam blok dan memungkinkan validasi header ringan.',
    specReference: 'src/primitives/block.h (CBlockHeader)',
    example:
      'Blok Genesis #0 berukuran total 285 byte dengan transaksi coinbase, tetapi yang di-hash untuk PoW tetap hanya 80 byte pertamanya.',
  },
  {
    id: 'nbits-compact',
    term: 'nBits (Compact Target Format)',
    shortMeaning: 'Representasi 32-bit (4 byte) dari angka batas target 256-bit di dalam Block Header.',
    plainExplanation:
      'Penjelasan lanjutan: Byte tertinggi menyimpan eksponen panjang byte target, sedangkan 3 byte berikutnya adalah mantissa. Jika bit ke-23 mantissa bernilai 1, Bitcoin Core menggeser mantissa agar tidak terbaca sebagai bilangan negatif.',
    bitcoinRole:
      'Menyimpan target kesulitan 256-bit dalam 4 byte saja dan memastikan semua node memperoleh nilai target yang identik.',
    specReference: 'src/arith_uint256.cpp (SetCompact / GetCompact)',
    example:
      'nBits = 0x1d00ffff berarti eksponen 0x1d (29 byte) dan mantissa 0x00ffff -> target 0x00000000ffff0000...0000.',
  },
  {
    id: 'target-difficulty',
    term: 'Target & Difficulty',
    shortMeaning: 'Target adalah angka batas atas hash; difficulty adalah rasio perbandingan terhadap target Genesis.',
    plainExplanation:
      'Penjelasan lanjutan: Hubungan keduanya berbanding terbalik: semakin kecil target 256-bit, semakin sempit ruang angka hash yang diterima, sehingga nilai difficulty semakin besar. Difficulty Blok Genesis #0 ditetapkan bernilai tepat 1.',
    bitcoinRole:
      'Menjaga laju penerbitan blok stabil di kisaran 10 menit meski teknologi penambangan berkembang jutaan kali lebih cepat.',
    specReference: 'src/pow.cpp · src/rpc/blockchain.cpp (GetDifficulty)',
    example:
      'Jika target diperkecil separuh dari target Genesis, maka difficulty naik menjadi 2 dan peluang lolos per hash turun menjadi setengahnya.',
  },
  {
    id: 'nonce-extranonce',
    term: 'nNonce & ExtraNonce',
    shortMeaning: 'Angka ubahan 32-bit di header (nNonce) dan ruang cadangan di scriptSig coinbase (extraNonce).',
    plainExplanation:
      'Penjelasan lanjutan: Nilai nNonce 32-bit hanya menampung ~4,29 miliar kombinasi, yang habis dalam sepersekian milidetik oleh satu mesin ASIC modern. Penambang mengubah extraNonce di transaksi coinbase sehingga hashMerkleRoot ikut berubah dan pencarian 4,29 miliar nonce dimulai lagi.',
    bitcoinRole:
      'Memberi ruang pencarian hash yang nyaris tak terbatas bagi perangkat keras penambangan berkecepatan terahash/detik.',
    specReference: 'src/primitives/block.h · BIP 34 (coinbase height)',
    example:
      'ASIC 200 TH/s menghabiskan seluruh rentang uint32 nonce sekitar 46.500 kali setiap detik.',
  },
  {
    id: 'retarget-2016',
    term: 'Retarget 2.016 Blok & Batas 4×',
    shortMeaning: 'Penyesuaian otomatis target PoW setiap 2.016 blok dengan batas perubahan maksimal 4× lipat.',
    plainExplanation:
      'Penjelasan lanjutan: Bitcoin Core mengukur selisih timestamp blok pertama dan terakhir dari 2.016 blok — hanya 2.015 interval (off-by-one historis yang dipertahankan demi konsensus) — lalu membandingkannya dengan target 2 minggu (1.209.600 detik). Untuk mencegah lonjakan ekstrem atau manipulasi waktu, rasio perubahan dijepit antara 1/4× sampai 4×.',
    bitcoinRole:
      'Bertindak sebagai termostat otomatis suplai blok terhadap naik-turunnya total hashrate penambang di seluruh dunia.',
    specReference: 'src/pow.cpp (CalculateNextWorkRequired)',
    example:
      'Jika rata-rata blok hanya butuh 8 menit (bukan 10 menit), difficulty otomatis naik +25% pada blok kelipatan 2.016 berikutnya.',
  },
  {
    id: 'halving-subsidy',
    term: 'Halving & Block Subsidy',
    shortMeaning: 'Pemotongan separuh hadiah BTC baru setiap 210.000 blok melalui bit-shift integer.',
    plainExplanation:
      'Penjelasan lanjutan: Dimulai dari 50 BTC per blok pada 2009, subsidi bergeser ke kanan 1 bit tiap 210.000 blok (~4 tahun). Setelah 33 kali halving, subsidi turun ke 0 satoshi dan total penerbitan koin berhenti tepat di bawah 21 juta BTC.',
    bitcoinRole:
      'Menjamin kelangkaan terprogram yang transparan dan dapat diaudit oleh seluruh node tanpa otoritas moneter pusat.',
    specReference: 'src/validation.cpp (GetBlockSubsidy)',
    example:
      'Pada blok #840.000 (halving ke-4, April 2024), subsidi turun dari 6,25 BTC menjadi 3,125 BTC per blok.',
  },
  {
    id: 'coinbase-tx',
    term: 'Transaksi Coinbase & Maturity',
    shortMeaning: 'Transaksi pertama di setiap blok yang mencetak subsidi baru plus fee, terkunci selama 100 blok.',
    plainExplanation:
      'Penjelasan lanjutan: Berbeda dari transaksi biasa, input coinbase menunjuk TXID nol (00..00) dan wajib diawali tinggi blok saat ini (BIP 34). Output coinbase baru boleh dibelanjakan setelah 100 blok berikutnya tertambang agar aman dari reorganisasi rantai pendek.',
    bitcoinRole:
      'Menjadi satu-satunya pintu masuk BTC baru ke dalam sirkulasi sekaligus insentif utama bagi penambang.',
    specReference: 'BIP 34 · COINBASE_MATURITY = 100',
    example:
      'Jika penambang menambang blok #850.000, hadiah coinbase-nya baru bisa dikirim mulai blok #850.100.',
  },
  {
    id: 'ntime-median',
    term: 'nTime & Median-Time-Past (MTP)',
    shortMeaning: 'Aturan konsensus timestamp header: harus lebih besar dari median 11 blok sebelumnya.',
    plainExplanation:
      'Penjelasan lanjutan: Karena tidak ada jam pusat global, Bitcoin Core menetapkan aturan bahwa timestamp blok baru harus lebih besar dari nilai median 11 blok sebelumnya (MTP) dan tidak lebih dari 2 jam di depan waktu jaringan.',
    bitcoinRole:
      'Mencegah penambang memundurkan timestamp jauh ke masa lalu untuk memalsukan perhitungan retarget atau memicu timelock.',
    specReference: 'BIP 113 · src/chain.h (GetMedianTimePast)',
    example:
      'Bila median 11 blok terakhir pukul 12:00, blok dengan nTime 11:55 akan langsung ditolak oleh seluruh full node.',
  },
  {
    id: 'pow-limit',
    term: 'powLimit (Kesulitan Minimum)',
    shortMeaning: 'Batas atas target 256-bit tertinggi yang diizinkan aturan jaringan.',
    plainExplanation:
      'Penjelasan lanjutan: Di Mainnet Bitcoin, powLimit bernilai 0x00000000ffffffff...ffff (setara nBits 0x1d00ffff / difficulty 1). Tidak ada blok mainnet yang sah dengan target lebih mudah dari batas ini.',
    bitcoinRole:
      'Mencegah target membesar tak terkendali sehingga PoW tetap memiliki batas ambang komputasi dasar.',
    specReference: 'src/kernel/chainparams.cpp (consensus.powLimit)',
    example:
      'Jaringan pengujian lokal (Regtest) sengaja memakai powLimit jauh lebih besar (0x7fffff...) agar blok bisa ditambang instan di laptop.',
  },
];

interface GlossarySectionM9Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM9({ focusTerm }: GlossarySectionM9Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE9_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE9_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE9_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE9_GLOSSARY.length) % MODULE9_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m9-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 9</span>
            </div>
            <h2
              id="glossary-m9-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah PoW, nBits, Retarget &amp; Halving (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi <code className="font-mono">src/pow.cpp</code>,{' '}
              <code className="font-mono">src/arith_uint256.cpp</code>, dan{' '}
              <code className="font-mono">src/validation.cpp</code>.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE9_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE9_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m9-modal-title"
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
                  Glosarium Modul 9 · {selectedIndex + 1} dari {MODULE9_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m9-modal-title"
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
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Acuan Teknis:</span>{' '}
                {activeTerm.specReference}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 p-4">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">Contoh Konkret</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                  {activeTerm.example}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-3 py-3 sm:px-6 sm:py-3.5 bg-slate-50/70 dark:bg-slate-950/70 rounded-b-2xl">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex(
                    (selectedIndex - 1 + MODULE9_GLOSSARY.length) % MODULE9_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE9_GLOSSARY.length)}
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
