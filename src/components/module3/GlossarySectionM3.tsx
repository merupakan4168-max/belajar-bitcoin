import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM3 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE3_GLOSSARY: GlossaryTermM3[] = [
  {
    id: 'alamat',
    term: 'Alamat Bitcoin & Payload',
    shortMeaning: 'Kode tujuan terproteksi yang membungkus payload (ringkasan kunci atau skrip).',
    plainExplanation:
      'Penjelasan lanjutan: Alamat bukanlah file penyimpanan koin. Ia adalah hasil encoding (pengubahan byte biner menjadi teks aman) yang membungkus payload (data inti sepanjang 20 byte HASH160 atau 32 byte output key) dengan awalan penanda serta checksum.',
    bitcoinRole:
      'Saat Anda menekan Kirim, wallet men-decode alamat tersebut kembali menjadi byte mentah lalu menyusunnya ke dalam scriptPubKey (skrip pengunci output transaksi).',
    specReference: 'src/key_io.cpp (EncodeDestination / DecodeDestination)',
    example:
      'Satu kunci publik latihan (k = 1) dapat dibungkus menjadi 1BgGZ... (Legacy) maupun bc1qw508... (SegWit).',
  },
  {
    id: 'checksum',
    term: 'Checksum (Anti-Typo)',
    shortMeaning: 'Kode penguji matematis di akhir alamat untuk menolak kesalahan ketik.',
    plainExplanation:
      'Penjelasan lanjutan: Checksum bekerja sebagai detektor kesalahan (error detection). Sebelum alamat dicetak, algoritma menghitung nilai uji dari prefix + payload lalu meletakkannya di bagian akhir alamat. Wallet pengirim selalu menghitung ulang checksum sebelum transaksi boleh dibuat.',
    bitcoinRole:
      'Mencegah dana terkirim permanen ke alamat acak tak bertuan akibat satu atau beberapa huruf yang salah salin.',
    specReference: 'src/base58.cpp (4-byte SHA-256d) · src/bech32.cpp (6-char PolyMod)',
    example:
      'Pada alamat bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4, 6 huruf terakhir (v8f3t4) adalah checksum Bech32.',
  },
  {
    id: 'base58check',
    term: 'Base58Check & Version Byte',
    shortMeaning: 'Encoding 58 karakter tanpa 0, O, I, l dengan 1 version byte + 4 byte checksum.',
    plainExplanation:
      'Penjelasan lanjutan: Base58 membuang 4 karakter yang mudah tertukar mata (angka 0, huruf O kapital, huruf I kapital, huruf l kecil) serta simbol + dan /. Version byte di posisi paling depan menentukan tipe alamat dan jaringannya, sementara sisa bagi modulo 58 berulang membentuk huruf dari kanan ke kiri.',
    bitcoinRole:
      'Digunakan pada seluruh alamat Legacy (version 0x00 → awalan "1") dan P2SH (version 0x05 → awalan "3") pada Mainnet.',
    specReference: 'src/base58.cpp (EncodeBase58Check / EncodeBase58)',
    example:
      'Version byte 0x00 di depan otomatis dikonversi menjadi karakter "1" di paling awal alamat Legacy.',
  },
  {
    id: 'bech32',
    term: 'Bech32, Bech32m & PolyMod',
    shortMeaning: 'Standar alamat huruf kecil (5-bit per huruf) dengan checksum aljabar PolyMod.',
    plainExplanation:
      'Penjelasan lanjutan: Berbeda dari Base58 yang memakai pembagian bilangan raksasa, Bech32 memotong aliran bit menjadi kelompok 5-bit (masing-masing mewakili 32 karakter) dan memakai fungsi BCH code bernama PolyMod. BIP 350 mengganti konstanta checksum dari 1 (Bech32) menjadi 0x2bc830a3 (Bech32m) untuk menutup celah mutasi panjang pada Witness v1+.',
    bitcoinRole:
      'Menghasilkan alamat yang lebih pendek di kode QR, mendukung deteksi lokasi huruf typo, dan jauh lebih hemat byte di blok.',
    specReference: 'BIP 173 (Bech32) · BIP 350 (Bech32m) · src/bech32.cpp',
    example:
      'Di mainnet SegWit v0 diawali bc1q (Bech32) dan Taproot v1 diawali bc1p (Bech32m); di testnet/signet menjadi tb1q/tb1p dan di regtest bcrt1q/bcrt1p.',
  },
  {
    id: 'hrp',
    term: 'HRP (Human-Readable Part)',
    shortMeaning: 'Awalan teks jaringan sebelum angka pemisah "1" (misal bc untuk Mainnet).',
    plainExplanation:
      'Penjelasan lanjutan: Setiap alamat Bech32/Bech32m terbagi menjadi tiga bagian: HRP, pemisah angka "1", dan data + checksum. Karena HRP turut dimasukkan ke perhitungan checksum PolyMod, mengubah "bc" menjadi "tb" tanpa menghitung ulang checksum akan langsung ditolak.',
    bitcoinRole:
      'Memisahkan alamat Bitcoin asli (Mainnet) dari jaringan uji coba agar transaksi tidak pernah tertukar antar jaringan.',
    specReference: 'BIP 173 Bagian Specification (Human-Readable Part)',
    example:
      '"bc" = Mainnet (bc1q...), "tb" = Testnet (tb1q...), dan "bcrt" = Regtest lokal.',
  },
  {
    id: 'p2pkh-p2sh',
    term: 'P2PKH vs P2SH (Redeem Script)',
    shortMeaning: 'Mengunci ke hash kunci publik (1...) vs mengunci ke hash suatu skrip aturan (3...).',
    plainExplanation:
      'Penjelasan lanjutan: Pada P2PKH (Pay-to-Public-Key-Hash), koin hanya meminta 1 tanda tangan yang cocok dengan 20 byte hash kunci publik. Pada P2SH (Pay-to-Script-Hash), pengirim mengunci ke hash dari sebuah redeem script (skrip aturan belanja yang baru dibuka penerimanya saat mencairkan dana).',
    bitcoinRole:
      'P2SH memungkinkan dompet multisig (misal 2 dari 3 kunci) serta Nested SegWit (membungkus skrip SegWit 0014 + hash160 agar terbaca wallet lama).',
    specReference: 'BIP 13 (P2SH) · BIP 16 · src/script/standard.cpp',
    example:
      'Nested SegWit membungkus 22 byte redeem script (0014...) lalu di-HASH160 dan diberi version 0x05 sehingga berawalan "3".',
  },
  {
    id: 'witness-program',
    term: 'Witness Version & Witness Program',
    shortMeaning: 'Angka versi aturan (0 = q, 1 = p) beserta payload data di alamat SegWit/Taproot.',
    plainExplanation:
      'Penjelasan lanjutan: Karakter pertama tepat setelah pemisah "1" pada alamat Bech32 selalu menyandi nilai 0 hingga 16 sebagai witness version. Sisa bit berikutnya yang sudah dikonversi balik dari 5-bit ke 8-bit membentuk witness program (20 byte untuk P2WPKH, 32 byte untuk P2WSH atau P2TR).',
    bitcoinRole:
      'Memberikan jalur peningkatan protokol masa depan secara bersih (soft-fork): cukup memperkenalkan versi witness baru tanpa merusak aturan lama.',
    specReference: 'BIP 141 (SegWit Witness Program) · BIP 173',
    example:
      'bc1q... berarti versi 0 ("q" adalah indeks 0 pada charset Bech32 qpzry9x8gf2tvdw0s3jn54khce6mua7l). bc1p... berarti versi 1 ("p" indeks 1).',
  },
  {
    id: 'taptweak',
    term: 'TapTweak (BIP 341)',
    shortMeaning: 'Pergeseran kunci publik internal memakai tagged hash sebelum jadi alamat bc1p...',
    plainExplanation:
      'Penjelasan lanjutan: Alamat Taproot tidak langsung memasukkan kunci publik internal (P). Sebagai gantinya, ia menghitung t = tagged_hash("TapTweak", P_x) lalu menggeser titik kurvanya menjadi output key Q = P + t·G. Koordinat x dari Q (32 byte) itulah yang masuk menjadi program alamat bc1p...',
    bitcoinRole:
      'Memungkinkan penyisipan jalur cadangan skrip kompleks (MAST) di dalam komitmen t tanpa membocorkan keberadaannya ke publik saat dibelanjakan secara normal.',
    specReference: 'BIP 341 (Taproot: SegWit version 1 spending rules)',
    example:
      'Pada vektor uji BIP 341, internalPubkey d6889c... digeser dengan TapTweak menjadi 53a1f6... sebelum menjadi bc1p2wsl...',
  },
];

interface GlossarySectionM3Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM3({ focusTerm }: GlossarySectionM3Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE3_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE3_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE3_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE3_GLOSSARY.length) % MODULE3_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m3-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 3</span>
            </div>
            <h2
              id="glossary-m3-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Format Alamat (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan BIP dan kode Bitcoin Core untuk setiap istilah format
              alamat yang muncul di modul ini.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE3_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULE3_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m3-modal-title"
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
                  Glosarium Modul 3 · {selectedIndex + 1} dari {MODULE3_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m3-modal-title"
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
                    (selectedIndex - 1 + MODULE3_GLOSSARY.length) % MODULE3_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE3_GLOSSARY.length)}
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
