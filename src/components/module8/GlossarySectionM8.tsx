import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM8 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE8_GLOSSARY: GlossaryTermM8[] = [
  {
    id: 'mempool',
    term: 'Mempool (Memory Pool)',
    shortMeaning: 'Ruang tunggu sementara berisi transaksi sah yang belum masuk ke dalam blok.',
    plainExplanation:
      'Penjelasan lanjutan: Setiap full node menyimpan transaksi valid yang diterimanya di RAM sambil menunggu penambang memasukkannya ke blok. Setiap node bisa memiliki isi mempool yang sedikit berbeda karena kecepatan propagasi dan kebijakan minimum fee masing-masing.',
    bitcoinRole:
      'Menjadi pasar antrean terbuka tempat transaksi menunggu konfirmasi serta tempat validasi RBF dan CPFP sebelum masuk blok.',
    specReference: 'src/txmempool.cpp · maxmempool default = 300 MB',
    example:
      'Saat jaringan sibuk dan mempool penuh 300 MB, transaksi dengan fee rate terendah mulai dikeluarkan dari RAM node (eviction).',
  },
  {
    id: 'fee-rate-sat-vb',
    term: 'Fee Rate (sat/vB & CFeeRate)',
    shortMeaning: 'Satoshi biaya yang dibayar per satuan virtual byte ukuran transaksi.',
    plainExplanation:
      'Penjelasan lanjutan: Penambang memaksimalkan pendapatan dari kapasitas blok yang tetap. Oleh karena itu yang dibandingkan bukan fee total melainkan fee dibagi vByte (atau di Bitcoin Core disimpan sebagai satuan integer sat/kvB lewat kelas CFeeRate).',
    bitcoinRole:
      'Menentukan peringkat prioritas transaksi di mempool untuk masuk ke blok berikutnya.',
    specReference: 'src/policy/feerate.cpp (CFeeRate::GetFee)',
    example:
      'Transaksi 200 vB membayar 3.000 sat (15 sat/vB) mengalahkan transaksi 500 vB yang membayar 5.000 sat (10 sat/vB).',
  },
  {
    id: 'max-block-weight',
    term: 'Max Block Weight (4.000.000 WU)',
    shortMeaning: 'Batas maksimum berat satu blok Bitcoin menurut konsensus SegWit.',
    plainExplanation:
      'Penjelasan lanjutan: Sejak aktivasi BIP 141, batas 1 MB diganti 4.000.000 Weight Unit (setara 1.000.000 vByte). Byte non-witness dihitung 4 WU dan byte witness dihitung 1 WU.',
    bitcoinRole:
      'Membatasi ukuran blok agar tetap dapat diunduh dan divalidasi node rumahan secara desentralisasi sekaligus menciptakan pasar biaya.',
    specReference: 'BIP 141 · src/consensus/consensus.h (MAX_BLOCK_WEIGHT)',
    example:
      'Jika rata-rata transaksi berukuran 150 vB, satu blok penuh hanya sanggup menampung sekitar 6.600 transaksi.',
  },
  {
    id: 'opt-in-rbf',
    term: 'Opt-in RBF (BIP 125)',
    shortMeaning: 'Mekanisme mengganti transaksi unconfirmed dengan transaksi baru ber-fee lebih tinggi.',
    plainExplanation:
      'Penjelasan lanjutan: BIP 125 menetapkan 5 aturan ketat agar penggantian transaksi di mempool tidak menyalahgunakan bandwidth jaringan. Pengirim menandai transaksi awal agar bisa diganti, lalu mengirim transaksi pengganti yang memakai minimal satu input yang sama dengan biaya lebih besar.',
    bitcoinRole:
      'Memungkinkan dompet menaikkan biaya transaksi yang macet tanpa perlu membuat transaksi terpisah yang menambah vByte on-chain.',
    specReference: 'BIP 125 · src/policy/rbf.cpp (IsRBFOptIn / PaysForRBF)',
    example:
      'Dompet mengganti transaksi 4 sat/vB yang tersangkut menjadi 18 sat/vB dengan menaikkan biaya dan membuang transaksi lamanya.',
  },
  {
    id: 'nsequence-signaling',
    term: 'nSequence Signaling (0xfffffffd)',
    shortMeaning: 'Penanda 32-bit pada input transaksi yang mengaktifkan izin penggantian BIP 125.',
    plainExplanation:
      'Penjelasan lanjutan: Menurut aturan BIP 125 Rule 1, sebuah transaksi dianggap replaceable jika minimal satu inputnya memiliki nSequence < 0xfffffffe (umumnya disetel 0xfffffffd). Nilai 0xffffffff menandakan final, sementara 0xfffffffe dipakai untuk locktime.',
    bitcoinRole:
      'Memberi tahu node dan penerima apakah suatu transaksi belum final dan masih bisa diganti sebelum dikonfirmasi.',
    specReference: 'BIP 125 Rule 1 · MAX_BIP125_RBF_SEQUENCE = 0xfffffffd',
    example:
      'Dompet modern menyetel nSequence = 0xfffffffd secara default agar pengguna selalu bisa melakukan bump fee bila mempool mendadak penuh.',
  },
  {
    id: 'incremental-relay-fee',
    term: 'Incremental Relay Fee',
    shortMeaning: 'Tambahan biaya minimal yang wajib dibayar saat mengganti transaksi (BIP 125 Rule 4).',
    plainExplanation:
      'Penjelasan lanjutan: Jika pengguna boleh mengganti transaksi hanya dengan menambah 1 satoshi berulang kali, spam node akan sangat murah. Rule 4 mewajibkan selisih biaya minimal sebesar incrementalRelayFee (default 1 sat/vB) dikalikan ukuran transaksi pengganti.',
    bitcoinRole:
      'Melindungi jaringan P2P dari serangan banjir bandwidth akibat penggantian transaksi berulang tanpa biaya berarti.',
    specReference: 'BIP 125 Rule 4 · DEFAULT_INCREMENTAL_RELAY_FEE = 1000 sat/kvB',
    example:
      'Untuk mengganti transaksi berukuran baru 150 vB, biaya baru minimal harus lebih tinggi +150 sat di atas total biaya transaksi yang digusur.',
  },
  {
    id: 'cpfp',
    term: 'CPFP (Child-Pays-For-Parent)',
    shortMeaning: 'Mempercepat transaksi induk ber-fee kecil lewat transaksi anak ber-fee tinggi.',
    plainExplanation:
      'Penjelasan lanjutan: Karena transaksi anak bergantung pada UTXO hasil transaksi induk yang belum terkonfirmasi, penambang tidak bisa menambang anak tanpa ikut menambang induknya. Dengan memberi fee besar pada anak, rata-rata skor keduanya naik menembus ambang blok.',
    bitcoinRole:
      'Satu-satunya jalan percepatan di sisi penerima jika pengirim tidak mengaktifkan RBF atau tidak bisa dihubungi.',
    specReference: 'src/node/miner.cpp (BlockAssembler::addPackageTxs)',
    example:
      'Induk 2 sat/vB (141 vB, 282 sat) dipasangkan dengan anak 40 sat/vB (110 vB, 4.400 sat) menghasilkan skor efektif 18,65 sat/vB.',
  },
  {
    id: 'ancestor-score',
    term: 'Ancestor Package Score',
    shortMeaning: 'Rasio total fee terhadap total vByte gabungan transaksi beserta semua induk unconfirmed-nya.',
    plainExplanation:
      'Penjelasan lanjutan: Setiap entri mempool di Bitcoin Core melacak nModFeesWithAncestors dan nSizeWithAncestors. Algoritma perakitan blok memilih paket dengan skor ancestor tertinggi terlebih dahulu agar pendapatan penambang optimal.',
    bitcoinRole:
      'Menjadi dasar matematis bagi fitur CPFP dan penyusunan blok penambang modern di Bitcoin Core.',
    specReference: 'src/txmempool.cpp (CTxMemPoolEntry::GetModFeesWithAncestors)',
    example:
      'Jika parent punya fee 500 sat (200 vB) dan child punya fee 5.500 sat (100 vB), ancestor score = 6.000 / 300 = 20 sat/vB.',
  },
  {
    id: 'transaction-pinning',
    term: 'Transaction Pinning',
    shortMeaning: 'Serangan penahanan kontrak dengan menempelkan transaksi anak besar ber-fee kecil untuk menghalangi RBF.',
    plainExplanation:
      'Penjelasan lanjutan: Karena BIP 125 Rule 3 mewajibkan pengganti membayar seluruh biaya transaksi turunan yang tergusur, pihak lawan bisa membuat transaksi turunan raksasa dengan fee rate rendah namun biaya absolut besar sehingga pemilik dana lain kesulitan melakukan RBF.',
    bitcoinRole:
      'Mendorong pengembangan kebijakan mempool modern di Bitcoin Core seperti v3 transactions (TRUC) dan ephemeral anchors.',
    specReference: 'BIP 125 Rule 3 & Rule 5 · Kebijakan Package Relay / TRUC',
    example:
      'Menempelkan child 90.000 vB pada output bersama membuat penggantian via RBF harus membayar puluhan ribu satoshi ekstra.',
  },
  {
    id: 'min-relay-dust',
    term: 'Min Relay Fee & Dust Limit',
    shortMeaning: 'Ambang minimum agar transaksi diterima mempool dan output tidak dianggap debu tak bernilai ekonomis.',
    plainExplanation:
      'Penjelasan lanjutan: Node menolak transaksi dengan fee rate di bawah minRelayTxFee (default 1 sat/vB). Sementara itu, output yang biaya untuk membelanjakannya nanti lebih mahal dari nilainya sendiri disebut dust (misalnya 546 sat untuk P2PKH atau 300 sat untuk P2TR (pada relay fee 1 sat/vB)).',
    bitcoinRole:
      'Menjaga basis data UTXO (chainstate) tetap bersih dari jutaan output kecil yang selamanya tidak layak dibelanjakan.',
    specReference: 'src/policy/policy.cpp (GetDustThreshold / DEFAULT_MIN_RELAY_TX_FEE)',
    example:
      'Membuat output P2WPKH bernilai 100 satoshi umumnya tidak direlay node standar karena nilainya di bawah ambang dust P2WPKH pada 1 sat/vB (294 sat) — ambang dust adalah kebijakan relay, bukan konsensus.',
  },
];

interface GlossarySectionM8Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM8({ focusTerm }: GlossarySectionM8Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE8_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE8_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE8_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE8_GLOSSARY.length) % MODULE8_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m8-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 8</span>
            </div>
            <h2
              id="glossary-m8-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Mempool, Fee, RBF &amp; CPFP (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi BIP 125,{' '}
              <code className="font-mono">src/txmempool.cpp</code>, dan{' '}
              <code className="font-mono">src/policy/rbf.cpp</code> untuk seluruh istilah teknis.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE8_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE8_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m8-modal-title"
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
                  Glosarium Modul 8 · {selectedIndex + 1} dari {MODULE8_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m8-modal-title"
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
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{activeTerm.example}</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-3 py-3 sm:px-6 sm:py-3.5 bg-slate-50/70 dark:bg-slate-950/70 rounded-b-2xl">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex(
                    (selectedIndex - 1 + MODULE8_GLOSSARY.length) % MODULE8_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE8_GLOSSARY.length)}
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
