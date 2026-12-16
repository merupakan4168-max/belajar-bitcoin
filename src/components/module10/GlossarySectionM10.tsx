import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM10 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE10_GLOSSARY: GlossaryTermM10[] = [
  {
    id: 'check-block',
    term: 'CheckBlock (Context-Free)',
    shortMeaning: 'Validasi bebas konteks yang memeriksa struktur dasar blok tanpa riwayat rantai maupun database UTXO.',
    plainExplanation:
      'Penjelasan lanjutan: Di Bitcoin Core v28.0, CheckBlock memeriksa header PoW (bila diminta), kecocokan Merkle root + anti-mutasi CVE-2012-2459, batas ukuran pra-witness (TX_NO_WITNESS * 4 <= 4.000.000 WU dengan kode bad-blk-length), tepat satu coinbase di vtx[0], validitas dasar tiap transaksi (CheckTransaction), serta legacy SigOps (GetLegacySigOpCount * 4 <= 80.000). Bobot penuh GetBlockWeight diperiksa di ContextualCheckBlock setelah witness commitment diverifikasi.',
    bitcoinRole:
      'Menyaring blok rusak atau serangan spam murah sedini mungkin sebelum node mengalokasikan beban validasi kontekstual dan UTXO.',
    specReference: 'src/validation.cpp (CheckBlock)',
    example:
      'Jika penambang menaruh 2 transaksi coinbase di dalam blok, CheckBlock langsung menolak dengan kode "bad-cb-multiple".',
  },
  {
    id: 'contextual-check-block',
    term: 'ContextualCheckBlock',
    shortMeaning: 'Validasi yang menguji blok terhadap konteks header induk (pindexPrev) tanpa menyentuh UTXO set.',
    plainExplanation:
      'Penjelasan lanjutan: Di Bitcoin Core v28.0, ContextualCheckBlock memeriksa finalitas nLockTime via IsFinalTx() dengan acuan Median-Time-Past 11 blok (BIP 113), tinggi blok di scriptSig coinbase sesuai (BIP 34), witness commitment SegWit (BIP 141), serta bobot blok penuh GetBlockWeight <= 4.000.000 WU (bad-blk-weight). Sementara itu, pengecekan nTime > MTP (time-too-old), batas +2 jam, dan nBits terjadi lebih awal di ContextualCheckBlockHeader; sedangkan BIP 68 SequenceLocks dijalankan di ConnectBlock karena membutuhkan data UTXO.',
    bitcoinRole:
      'Mengikat blok ke posisi ketinggian serta aturan soft-fork rantai induknya sebelum blok dianggap siap menjadi kandidat tip terbaik.',
    specReference: 'src/validation.cpp (ContextualCheckBlock & ContextualCheckBlockHeader)',
    example:
      'Pada tinggi 840.000, scriptSig coinbase harus diawali pengodean little-endian angka 840.000 atau blok ditolak "bad-cb-height".',
  },
  {
    id: 'connect-block',
    term: 'ConnectBlock & UTXO Set',
    shortMeaning: 'Tahap koneksi blok ke tip aktif yang mengaudit seluruh transaksi terhadap CCoinsViewCache UTXO.',
    plainExplanation:
      'Penjelasan lanjutan: Di dalam loop tiap transaksi (mulai coinbase i=0), ConnectBlock menjalankan CheckTxInputs() (keberadaan UTXO, COINBASE_MATURITY 100 blok, konservasi nilai), BIP 68 SequenceLocks(), akumulasi SigOps Cost penuh GetTransactionSigOpCost (<= 80.000), CheckInputScripts() (eksekusi sinkron langsung bila CCheckQueue::HasThreads() false / worker_threads_num == 0 sehingga pvChecks == nullptr, atau masukkan ke vChecks untuk CCheckQueue lewat control.Add bila HasThreads() true), lalu UpdateCoins() di CCoinsViewCache sementara (termasuk output coinbase i=0 dan penyiapan CTxUndo untuk i > 0). Setelah loop selesai, Core memeriksa batas coinbase (bad-cb-amount) lalu memanggil control.Wait() untuk memastikan seluruh skrip paralel lolos. Baru setelah keduanya lolos, WriteUndoDataForBlock() menulis undo data ke disk (untuk DisconnectBlock saat reorg) dan ConnectTip() me-flush cache. Bila gagal di tengah atau di bad-cb-amount / control.Wait(), perubahan sementara cache dibuang tanpa flush maupun mekanisme undo.',
    bitcoinRole:
      'Menjadi benteng pamungkas pencegah double-spend dan pencetakan BTC ilegal melebihi batas 21 juta koin, sekaligus menjaga konsistensi state UTXO.',
    specReference: 'src/validation.cpp (Chainstate::ConnectBlock)',
    example:
      'Jika klaim coinbase lebih besar 1 satoshi dari subsidi + fee, ConnectBlock menolak "bad-cb-amount" dan membuang perubahan sementara cache tanpa flush.',
  },
  {
    id: 'chainwork',
    term: 'nChainWork & GetBlockProof',
    shortMeaning: 'Total akumulasi perkiraan kerja hash PoW dari Genesis hingga puncak blok tertentu.',
    plainExplanation:
      'Penjelasan lanjutan: Setiap blok menyumbang kerja sebesar (~target / (target + 1)) + 1. Node menjumlahkan nilai kerja setiap blok di sepanjang cabang untuk menentukan cabang terberat.',
    bitcoinRole:
      'Membuat pemalsuan riwayat blockchain menjadi sangat tidak layak secara ekonomi: penyerang harus mengulangi total energi komputasi seluruh rantai tersebut — dan tetap tidak dapat memalsukan tanda tangan pihak lain karenanya.',
    specReference: 'src/chain.cpp (GetBlockProof)',
    example:
      '2 blok pada difficulty 2 menghasilkan total kerja lebih besar dari 3 blok pada difficulty 1.',
  },
  {
    id: 'reorg',
    term: 'Reorganisasi Rantai (Reorg)',
    shortMeaning: 'Proses pemindahan rantai aktif node ke cabang fork baru yang memiliki nChainWork lebih besar.',
    plainExplanation:
      'Penjelasan lanjutan: Node memutar balik blok cabang lama lewat DisconnectBlock() (memakai file undo yang dulu ditulis WriteUndoDataForBlock saat blok terhubung) dan mengembalikan UTXO-nya, lalu menjalankan ConnectBlock() untuk semua blok cabang pemenang lewat ActivateBestChain().',
    bitcoinRole:
      'Menyelesaikan fork sementara akibat latensi jaringan P2P sehingga semua node dunia akhirnya sepakat pada satu sejarah tunggal.',
    specReference: 'src/validation.cpp (ActivateBestChain)',
    example:
      'Reorg sedalam 1 blok terjadi beberapa kali dalam setahun ketika dua penambang menemukan blok sah hampir bersamaan.',
  },
  {
    id: 'median-time-past',
    term: 'Median-Time-Past (MTP · BIP 113)',
    shortMeaning: 'Nilai tengah (median) dari timestamp 11 blok terakhir yang menjadi batas minimum waktu blok berikutnya.',
    plainExplanation:
      'Penjelasan lanjutan: Alih-alih mengandalkan jam dinding lokal yang bisa berbeda antar komputer, Bitcoin Core mengurutkan 11 timestamp blok sebelumnya dan mengambil urutan ke-6 sebagai acuan waktu konsensus monoton.',
    bitcoinRole:
      'Melindungi timelock transaksi (CLTV/CSV) dan perhitungan retarget dari manipulasi jam penambang.',
    specReference: 'BIP 113 · src/chain.h (GetMedianTimePast)',
    example:
      'Jika 11 blok terakhir memiliki median timestamp 1713598200, blok baru dengan nTime <= 1713598200 ditolak ("time-too-old").',
  },
  {
    id: 'bip34-coinbase-height',
    term: 'BIP 34 (Tinggi Blok di Coinbase)',
    shortMeaning: 'Kewajiban mencantumkan tinggi blok di awal scriptSig transaksi coinbase.',
    plainExplanation:
      'Penjelasan lanjutan: Sebelum BIP 34 (2013), dua blok di ketinggian berbeda pernah memiliki transaksi coinbase identik sehingga TXID-nya kembar (BIP 30). Mencantumkan tinggi blok memastikan setiap transaksi coinbase memiliki TXID unik.',
    bitcoinRole:
      'Menghapus risiko bentrokan TXID coinbase historis di seluruh sejarah rantai Bitcoin.',
    specReference: 'BIP 34 · src/validation.cpp',
    example:
      'Untuk blok 840.000 (0x0cd140), awal scriptSig wajib berisi 3 byte 0x03 0x40 0xd1 0x0c.',
  },
  {
    id: 'coinbase-maturity',
    term: 'COINBASE_MATURITY (100 Blok)',
    shortMeaning: 'Aturan konsensus yang melarang pembelanjaan output transaksi coinbase sebelum melewati 100 konfirmasi blok.',
    plainExplanation:
      'Penjelasan lanjutan: Bila sebuah blok baru mengalami reorg dan terbuang, transaksi coinbase di blok itu ikut lenyap beserta semua transaksi turunannya. Jeda 100 blok (~16,7 jam) melindungi pengguna lain agar tidak menerima koin yang terancam hilang saat reorg.',
    bitcoinRole:
      'Menjaga stabilitas ekonomi dan mencegah efek berantai pembatalan transaksi saat terjadi fork.',
    specReference: 'src/consensus/consensus.h (COINBASE_MATURITY = 100)',
    example:
      'Hadiah penambangan di blok #840.000 baru diizinkan menjadi input transaksi mulai blok #840.100.',
  },
  {
    id: 'sigops-cost',
    term: 'MAX_BLOCK_SIGOPS_COST (80.000)',
    shortMeaning: 'Batas maksimal total biaya operasi verifikasi tanda tangan berbobot di dalam satu blok.',
    plainExplanation:
      'Penjelasan lanjutan: CheckBlock hanya menghitung batas awal legacy SigOps (GetLegacySigOpCount * 4 <= 80.000) tanpa membuka UTXO set. Pemeriksaan penuh SigOps Cost (GetTransactionSigOpCost <= 80.000) berjalan di ConnectBlock karena evaluasi P2SH dan witness SigOps membutuhkan scriptPubKey input dari UTXO set (1 legacy/P2SH berbobot 4, witness P2WPKH/P2WSH berbobot 1).',
    bitcoinRole:
      'Mencegah penambang membuat blok penuh opcode tanda tangan mahal yang melumpuhkan CPU full node.',
    specReference: 'BIP 141 · src/validation.cpp (CheckBlock & ConnectBlock)',
    example:
      'Dalam Taproot (BIP 342), batas SigOps diganti menjadi anggaran berbasis ukuran witness (50 byte per validasi).',
  },
  {
    id: 'consensus-vs-policy',
    term: 'Consensus Rules vs Policy Rules',
    shortMeaning: 'Perbedaan antara aturan wajib seluruh jaringan (Consensus) dan filter anti-spam mempool lokal (Policy).',
    plainExplanation:
      'Penjelasan lanjutan: Aturan konsensus wajib identik di seluruh full node agar tidak terjadi hard/soft fork. Sebaliknya, aturan kebijakan mempool (seperti minRelayTxFee, batas dust 546 sat, atau IsStandard) boleh disesuaikan tiap operator node.',
    bitcoinRole:
      'Melindungi node dari banjir transaksi sampah di jaringan P2P tanpa membatasi keabsahan transaksi yang langsung ditambang penambang.',
    specReference: 'src/policy/policy.h · src/validation.cpp',
    example:
      'Transaksi 0 sat/vB ditolak oleh mempool standar, namun tetap sah secara konsensus bila dimasukkan ke dalam blok oleh penambang.',
  },
];

interface GlossarySectionM10Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM10({ focusTerm }: GlossarySectionM10Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE10_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE10_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE10_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE10_GLOSSARY.length) % MODULE10_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section
      id="glosarium"
      aria-labelledby="glossary-m10-heading"
      className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 10</span>
            </div>
            <h2
              id="glossary-m10-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Validasi Blok, Chainwork &amp; Konsensus (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi <code className="font-mono">src/validation.cpp</code>,{' '}
              <code className="font-mono">src/chain.cpp</code>, dan{' '}
              <code className="font-mono">src/consensus/merkle.cpp</code>.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE10_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE10_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m10-modal-title"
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
                  Glosarium Modul 10 · {selectedIndex + 1} dari {MODULE10_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m10-modal-title"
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
                    (selectedIndex - 1 + MODULE10_GLOSSARY.length) % MODULE10_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE10_GLOSSARY.length)}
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
