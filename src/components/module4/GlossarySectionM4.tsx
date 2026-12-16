import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM4 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE4_GLOSSARY: GlossaryTermM4[] = [
  {
    id: 'utxo',
    term: 'UTXO & UTXO Set (Chainstate)',
    shortMeaning: 'Keluaran transaksi lama yang belum dibelanjakan beserta database aktifnya di node.',
    plainExplanation:
      'Penjelasan lanjutan: Bitcoin tidak menyimpan buku saldo per akun. Sebaliknya, setiap output transaksi yang sah dimasukkan ke dalam database bernama UTXO Set (di Bitcoin Core disimpan dalam LevelDB bernama chainstate). Saat output itu kelak dipakai oleh input transaksi baru, entri UTXO-nya langsung dihapus secara atomik (tuntas sekaligus).',
    bitcoinRole:
      'Membuat node dapat memvalidasi koin ganda (double-spend) dalam hitungan mikrodetik tanpa perlu memindai ulang seluruh blok sejarah sejak 2009.',
    specReference: 'src/coins.h (class Coin & CCoinsViewCache)',
    example:
      'Jika Anda menerima 0,5 BTC lalu 0,25 BTC di alamat berbeda, Chainstate menyimpan 2 objek Coin terpisah.',
  },
  {
    id: 'outpoint',
    term: 'Outpoint (Prev TXID + vout)',
    shortMeaning: 'Rujukan unik 36 byte untuk menunjuk UTXO mana yang mau dibelanjakan.',
    plainExplanation:
      'Penjelasan lanjutan: Karena satu transaksi dapat mencetak banyak output sekaligus (indeks 0, 1, 2, ...), input wajib menyebutkan pasangan pengenal spesifik: 32 byte TXID transaksi sebelumnya (ditulis little-endian) + 4 byte indeks output-nya (n). Di Bitcoin Core, pasangan ini disebut COutPoint.',
    bitcoinRole:
      'Menjadi kunci pencarian langsung di dalam database UTXO Set saat node memverifikasi apakah input masih tersedia.',
    specReference: 'src/primitives/transaction.h (class COutPoint)',
    example:
      'Outpoint f4184f...9e16 : 1 merujuk tepat pada output kedua (indeks 1) dari transaksi Satoshi-Hal Finney di Blok 170.',
  },
  {
    id: 'satoshi',
    term: 'Satoshi & nValue (8 Byte uint64)',
    shortMeaning: 'Unit terkecil Bitcoin (1 BTC = 10⁸ satoshi) disimpan sebagai integer 64-bit.',
    plainExplanation:
      'Penjelasan lanjutan: Menyimpan nilai desimal (floating-point seperti 0.1 + 0.2 = 0.30000000000000004) di komputer dapat menimbulkan galat pembulatan. Oleh karena itu protokol Bitcoin selalu menghitung dan menyimpan nilai dalam bilangan bulat satoshi berkapasitas 8 byte unsigned integer (uint64_t little-endian).',
    bitcoinRole:
      'Menjamin perhitungan input, output, kembalian, dan suplai maksimal 21 juta BTC tetap tepat hingga satuan terkecil tanpa cacat pembulatan.',
    specReference: 'src/consensus/amount.h (CAmount · COIN = 100_000_000)',
    example:
      '50 BTC = 5.000.000.000 satoshi = 0x000000012a05f200 = 00 f2 05 2a 01 00 00 00 (Little-Endian).',
  },
  {
    id: 'little-endian',
    term: 'Little-Endian (Wire Byte Order)',
    shortMeaning: 'Aturan penulisan byte terbalik dengan byte paling kecil diletakkan paling kiri.',
    plainExplanation:
      'Penjelasan lanjutan: Dalam arsitektur prosesor x86/ARM dan format serialisasi jaringan Bitcoin, angka multibyte (seperti 4 byte nVersion, 4 byte vout, 8 byte nValue, dan 32 byte prevTXID) ditulis mulai dari byte terbawah (least significant byte) di posisi indeks awal.',
    bitcoinRole:
      'Memungkinkan node membaca angka langsung dari buffer byte jaringan ke memori prosesor tanpa konversi tambahan.',
    specReference: 'src/crypto/common.h (WriteLE32 / WriteLE64 / ReadLE32)',
    example:
      'nLockTime bernilai 17 (0x00000011) di vektor BIP 143 ditulis sebagai 11 00 00 00.',
  },
  {
    id: 'compactsize',
    term: 'CompactSize (VarInt)',
    shortMeaning: 'Format angka panjang variabel (1, 3, 5, atau 9 byte) untuk menghemat byte.',
    plainExplanation:
      'Penjelasan lanjutan: Sebelum menulis daftar item atau panjang skrip, Bitcoin Core memanggil WriteCompactSize: nilai 0–252 langsung ditulis 1 byte; 253–65.535 diawali byte penanda 0xfd diikuti 2 byte uint16 LE; hingga 4 miliar memakai 0xfe + 4 byte; dan di atasnya memakai 0xff + 8 byte.',
    bitcoinRole:
      'Menghemat jutaan byte ruang blok karena sebagian besar transaksi hanya memiliki beberapa input/output dan skrip di bawah 252 byte.',
    specReference: 'src/serialize.h (WriteCompactSize / ReadCompactSize)',
    example:
      'scriptPubKey P2WPKH sepanjang 22 byte cukup diberi awalan 1 byte "16" (22 dalam hex).',
  },
  {
    id: 'change-dust',
    term: 'Change Output & Dust Limit',
    shortMeaning: 'Output kembalian ke pengirim dan batas nilai terkecil yang ekonomis (546 satoshi).',
    plainExplanation:
      'Penjelasan lanjutan: Karena setiap UTXO dihabiskan penuh, sisa dana dikembalikan lewat output tambahan (change output) ke alamat baru milik pengirim. Namun jika sisa kembaliannya sangat kecil (lebih murah biaya fee untuk membelanjakannya kelak dibanding nilainya sendiri—disebut dust), wallet memilih menggabungkannya ke fee penambang.',
    bitcoinRole:
      'Mengurangi pembengkakan UTXO set dari output receh. Ambang dust adalah kebijakan relay mempool (bergantung jenis script dan fee rate; ~546 sat adalah contoh P2PKH pada 1 sat/vB) — bukan larangan konsensus, dan output dust tetap dapat dibelanjakan bila pemiliknya mau membayar biaya fee-nya.',
    specReference: 'src/policy/policy.cpp (GetDustThreshold · batas umum ~546 satoshi P2PKH)',
    example:
      'Jika sisa kembalian setelah dikurangi kirim & fee cuma 300 satoshi, output kembalian ditiadakan agar tidak menjadi UTXO sampah (dust).',
  },
  {
    id: 'script-pair',
    term: 'scriptPubKey vs scriptSig / Witness',
    shortMeaning: 'Syarat pengunci koin di Output (scriptPubKey) vs pembukanya di Input (scriptSig/Witness).',
    plainExplanation:
      'Penjelasan lanjutan: Output hanya menulis syarat pembelanjaan (locking script / scriptPubKey)—misalnya "koin ini hanya cair jika ditandatangani pemilik hash kunci publik X". Saat koin itu dibelanjakan nanti, input menyediakan kunci pembukanya (tanda tangan + pubkey). Pada Legacy diletakkan di scriptSig; pada SegWit scriptSig diisi 0x00 dan pembukanya dipindah ke Witness.',
    bitcoinRole:
      'Memisahkan aturan penguncian dari bukti kepemilikan sehingga transaksi bersifat modular (dibahas tuntas di Modul 5).',
    specReference: 'src/primitives/transaction.h (CTxIn & CTxOut)',
    example:
      'scriptPubKey P2TR (Taproot) panjangnya selalu 34 byte: OP_1 (0x51) + push 0x20 (32 byte) + output key 32 byte.',
  },
  {
    id: 'txid-wtxid',
    term: 'TXID vs WTXID',
    shortMeaning: 'Hash tanpa data saksi (TXID) dibanding hash utuh dengan saksi (WTXID).',
    plainExplanation:
      'Penjelasan lanjutan: Sebelum SegWit (BIP 141), seluruh isi scriptSig ikut di-hash ke dalam TXID sehingga pihak ketiga dapat sedikit mengubah format tanda tangan (transaction malleability) untuk mengganti TXID transaksi yang belum dikonfirmasi. SegWit meng-hash format dasar tanpa marker/flag/witness sebagai TXID, dan meng-hash format lengkap sebagai WTXID.',
    bitcoinRole:
      'Menstabilkan TXID sehingga protokol lapis kedua seperti Lightning Network dapat merangkai transaksi berantai dengan aman.',
    specReference: 'BIP 141 · src/primitives/transaction.cpp (ComputeHash & ComputeWitnessHash)',
    example:
      'Pada transaksi SegWit di tab Bedah Byte, perhatikan bahwa nilai TXID dan WTXID berbeda.',
  },
  {
    id: 'nsequence-nlocktime',
    term: 'nSequence (RBF) & nLockTime',
    shortMeaning: 'Pengatur antrean penggantian fee (RBF) dan batas waktu/blok paling awal sah.',
    plainExplanation:
      'Penjelasan lanjutan: nSequence (4 byte per input) awalnya dirancang untuk fitur penggantian transaksi, kini mengatur Opt-in Replace-By-Fee / RBF (nilai <= 0xfffffffd mengizinkan pengirim menaikkan fee saat macet di mempool) serta relative timelock (BIP 68). nLockTime (4 byte di akhir transaksi) mengunci agar transaksi baru boleh masuk blok setelah tinggi blok (< 500 juta) atau waktu Unix (>= 500 juta) tertentu.',
    bitcoinRole:
      'Memberikan kendali waktu serta pemulihan transaksi macet (RBF) langsung di level protokol transaksi.',
    specReference: 'BIP 68 & BIP 125 · src/primitives/transaction.h',
    example:
      'Pada vektor BIP 143, nLockTime = 0x11000000 berarti transaksi baru sah masuk ke blok ke-17 ke atas.',
  },
  {
    id: 'weight-vbytes',
    term: 'Weight Units (WU) & Virtual Bytes (vBytes)',
    shortMeaning: 'Satuan ukuran blok SegWit yang memberi diskon 75% pada data saksi (Witness).',
    plainExplanation:
      'Penjelasan lanjutan: Alih-alih batas kaku 1 MB seperti dulu, SegWit memperkenalkan batas 4.000.000 Weight Units (WU). Setiap byte non-witness (base data) dihitung berbobot 4 WU, sedangkan setiap byte marker/flag/witness hanya berbobot 1 WU. Rumusnya: Weight = (Base Bytes × 3) + Total Bytes, dan vBytes = pembulatan ke atas(Weight / 4).',
    bitcoinRole:
      'Penambang memprioritaskan transaksi berdasarkan satuan sat/vB (satoshi per virtual byte). Semakin kecil vBytes, semakin murah biaya transaksi.',
    specReference: 'BIP 141 (Transaction Weight) · src/consensus/validation.h',
    example:
      'Transaksi dengan 110 base bytes dan 110 witness bytes (total 220 B) memiliki Weight 550 WU = 138 vBytes (lebih murah ~37% dari Legacy).',
  },
];

interface GlossarySectionM4Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM4({ focusTerm }: GlossarySectionM4Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE4_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE4_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE4_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE4_GLOSSARY.length) % MODULE4_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m4-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 4</span>
            </div>
            <h2
              id="glossary-m4-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Transaksi &amp; UTXO (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta referensi Bitcoin Core dan BIP untuk seluruh istilah teknis
              wire format transaksi dan manajemen UTXO.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE4_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE4_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m4-modal-title"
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
                  Glosarium Modul 4 · {selectedIndex + 1} dari {MODULE4_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m4-modal-title"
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
                    (selectedIndex - 1 + MODULE4_GLOSSARY.length) % MODULE4_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE4_GLOSSARY.length)}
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
