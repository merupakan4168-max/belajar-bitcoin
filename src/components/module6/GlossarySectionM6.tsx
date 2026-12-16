import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM6 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE6_GLOSSARY: GlossaryTermM6[] = [
  {
    id: 'sighash',
    term: 'Sighash (Signature Hash)',
    shortMeaning: 'Digest hash 32-byte dari transaksi yang menjadi target penandatanganan.',
    plainExplanation:
      'Penjelasan lanjutan: Node tidak menandatangani teks transaksi secara sembarangan. Untuk setiap input yang dibelanjakan, interpreter menyusun daftar komponen (versi, input, jumlah satoshi, output, locktime, serta jenis flag sighash) sesuai format BIP 143 (SegWit v0) atau BIP 341 (Taproot) lalu menghitung hash 32-byte-nya.',
    bitcoinRole:
      'Memastikan transaksi tidak dapat diubah isinya (misalnya alamat penerima atau jumlah satoshi diganti di mempool) setelah ditandatangani pemilik koin.',
    specReference: 'src/script/interpreter.cpp (SignatureHash & SignatureHashSchnorr)',
    example:
      'Mengubah nilai output meski cuma 1 satoshi saja mengubah digest sighash (umumnya banyak byte berubah — efek avalanche bersifat probabilistik, bukan jaminan setiap byte berubah) sehingga tanda tangan lama gagal verifikasi.',
  },
  {
    id: 'sighash-flags',
    term: 'SIGHASH_ALL / NONE / SINGLE & ANYONECANPAY',
    shortMeaning: 'Byte penanda (0x00, 0x01, 0x02, 0x03, +0x80) yang mengatur bagian transaksi mana yang terkunci.',
    plainExplanation:
      'Penjelasan lanjutan: Byte sighash terdiri atas 2 bagian: tipe dasar untuk Output (ALL=0x01 mengunci semua output, NONE=0x02 tidak mengunci output mana pun, SINGLE=0x03 mengunci satu output berindeks sama) serta pengubah ANYONECANPAY (0x80) yang membuat penandatangan hanya mengunci input miliknya sendiri.',
    bitcoinRole:
      'Memungkinkan kontrak kolaboratif seperti transaksi patungan (crowdfunding ALL|ANYONECANPAY), CoinJoin, atau transaksi bertahap tanpa server perantara.',
    specReference: 'BIP 143 & BIP 341 (SIGHASH_DEFAULT = 0x00 khusus Taproot)',
    example:
      'Pada Taproot, flag default 0x00 (SIGHASH_DEFAULT) berperilaku identik dengan SIGHASH_ALL namun menghemat 1 byte karena tidak perlu ditulis di akhir tanda tangan.',
  },
  {
    id: 'nonce-k',
    term: 'Nonce k & Bahaya Nonce Reuse',
    shortMeaning: 'Skalar rahasia sekali pakai untuk menghasilkan titik R = k·G saat menandatangani.',
    plainExplanation:
      'Penjelasan lanjutan: Dalam ECDSA (s = k⁻¹(z + r·d)) maupun Schnorr (s = k + e·d), kunci privat d disembunyikan di balik angka rahasia k. Jika k dipakai ulang untuk dua pesan berbeda, pada ECDSA nilai r menjadi identik dan penyerang memperoleh k = (z1 − z2)/(s1 − s2) mod n lalu d = (s1·k − z1)/r mod n. Pada Schnorr BIP 340 rumusnya berbeda (challenge e ikut terlibat), tetapi akibatnya sama fatal: dua persamaan linear terhadap k dan d dapat diselesaikan untuk membongkar kunci privat.',
    bitcoinRole:
      'Menjadi alasan historis mengapa dompet Bitcoin pernah kebobolan (insiden Android SecureRandom 2013) sebelum beralih ke pembangkitan deterministik RFC 6979 dan BIP 340.',
    specReference: 'RFC 6979 & BIP 340 (Nonce Generation)',
    example:
      'Pada PlayStation 3 (2010), Sony lupa mengacak k dan memakai konstanta tetap, sehingga kunci privat root PS3 langsung dihitung orang dalam hitungan detik.',
  },
  {
    id: 'rfc6979',
    term: 'RFC 6979 (Deterministic Nonce)',
    shortMeaning: 'Standar pembangkitan angka k memakai HMAC-SHA256 atas kunci privat dan pesan.',
    plainExplanation:
      'Penjelasan lanjutan: Alih-alih mengandalkan generator acak sistem operasi (RNG) yang bisa rusak atau mengulang angka yang sama, RFC 6979 menghitung nilai k secara deterministik dari kunci privat + sighash memakai algoritma HMAC-SHA256 berulang. Pesan berbeda selalu menghasilkan k yang berbeda secara kriptografis.',
    bitcoinRole:
      'Menjadikan penandatanganan ECDSA di libsecp256k1 tetap aman bahkan di perangkat tertanam (hardware wallet) dengan sumber entropi terbatas.',
    specReference: 'IETF RFC 6979 · secp256k1_nonce_function_rfc6979',
    example:
      'Jika Anda menandatangani pesan yang persis sama dua kali dengan RFC 6979, tanda tangan ECDSA-nya akan 100% identik.',
  },
  {
    id: 'der-encoding',
    term: 'DER Encoding (ASN.1)',
    shortMeaning: 'Format pembungkus byte panjang variabel (70–72 byte) untuk pasangan (r, s) ECDSA.',
    plainExplanation:
      'Penjelasan lanjutan: Di format transaksi Legacy dan SegWit v0, pasangan angka r dan s ECDSA tidak ditempel langsung sebagai 64 byte mentah, melainkan dibungkus aturan ASN.1 DER: byte 0x30 (Sequence), panjang total, 0x02 + panjang r + byte r (ditambah 0x00 di depan bila bit tertingginya 1 agar tidak dianggap negatif), lalu 0x02 + panjang s + byte s, ditambah 1 byte sighashType di paling ujung.',
    bitcoinRole:
      'Aturan Strict DER (BIP 66) ditetapkan untuk menutup celah transaction malleability akibat penulisan padding DER yang bermacam-macam.',
    specReference: 'BIP 66 (Strict DER Signatures) · src/script/interpreter.cpp',
    example:
      'Awalan 30 44 02 20 <32B r> 02 20 <32B s> 01 totalnya adalah 71 byte (1+1 + 2+32 + 2+32 + 1).',
  },
  {
    id: 'low-s',
    term: 'Low-S Normalization (BIP 62 / 146)',
    shortMeaning: 'Penanda tangan memilih nilai s di separuh bawah orde kurva (s <= n/2) pada ECDSA agar bentuk tanda tangannya tunggal.',
    plainExplanation:
      'Penjelasan lanjutan: Karena kurva eliptik simetris terhadap sumbu x, jika (r, s) adalah tanda tangan ECDSA yang sah, maka pasangan (r, n − s) secara matematis juga sah untuk pesan dan kunci publik yang sama. Sifat ini dulu bisa dimanfaatkan pihak ketiga untuk mengubah TXID transaksi legacy sebelum masuk blok (malleability), sehingga bentuk low-S dijadikan bentuk kanonik.',
    bitcoinRole:
      'BIP 146 menjadikan low-S syarat konsensus (SCRIPT_VERIFY_LOW_S) untuk spend witness SegWit v0. Pada input legacy, high-S tetap valid secara konsensus tetapi non-standard di relay sesuai kebijakan mempool — jadi penolakannya di legacy bersifat kebijakan, bukan konsensus.',
    specReference: 'BIP 62 & BIP 146 (LOW_S) · secp256k1_ecdsa_sig_sign',
    example:
      'libsecp256k1 otomatis memeriksa apakah s > n/2; jika ya, ia menggantinya menjadi n − s sebelum mengembalikan tanda tangan.',
  },
  {
    id: 'x-only-pubkey',
    term: 'x-only Public Key (32 Byte · BIP 340)',
    shortMeaning: 'Kunci publik Taproot/Schnorr sepanjang 32 byte tanpa byte awalan 0x02/0x03.',
    plainExplanation:
      'Penjelasan lanjutan: Di kurva y² = x³ + 7, setiap nilai x selalu punya tepat dua pasangan y (satu genap dan satu ganjil). Agar hemat 1 byte dan menyederhanakan rumus, BIP 340 tidak menuliskan awalan 02/03 melainkan selalu mengasumsikan titik yang dipilih adalah titik dengan koordinat y GENAP. Jika kunci privat menghasilkan y ganjil, penandatangan cukup menegasi kunci privatnya menjadi d_efektif = n − d.',
    bitcoinRole:
      'Menghemat ruang skrip pada Taproot (32 byte alih-alih 33 byte) dan menjamin konsistensi operasi aljabar lintas implementasi.',
    specReference: 'BIP 340 (Specification: Implicit Y Coordinate)',
    example:
      'Untuk k = 3, koordinat y hasil 3·G bernilai genap, sehingga x-only pubkey-nya langsung f9308a...36f9.',
  },
  {
    id: 'tagged-hash',
    term: 'Tagged Hash (BIP 340 / BIP 341)',
    shortMeaning: 'Fungsi SHA-256 berdomain khusus: SHA256(SHA256(tag) || SHA256(tag) || msg).',
    plainExplanation:
      'Penjelasan lanjutan: Dalam satu ekosistem protokol, fungsi hash sering dipakai untuk tujuan berbeda (tweak kunci, nonce, challenge, atau sighash). Tagged hash mencampur hash ganda dari nama tag string di bagian awal (tepat 64 byte = 1 blok SHA-256) sebelum pesan masuk, sehingga domain hash antar fungsi terpisah total dan tidak bisa saling bertabrakan.',
    bitcoinRole:
      'Dipakai pada seluruh protokol Taproot: "BIP0340/aux", "BIP0340/nonce", "BIP0340/challenge", "TapTweak", "TapLeaf", "TapBranch", dan "TapSighash".',
    specReference: 'BIP 340 & BIP 341 · src/hash.h (TaggedHash)',
    example:
      'Mengganti tag dari "TapSighash" menjadi "BIP0340/challenge" menghasilkan keluaran berbeda meski pesan byte-nya sama.',
  },
  {
    id: 'schnorr-linearity',
    term: 'Linearitas Schnorr & MuSig2',
    shortMeaning: 'Kemampuan menggabungkan banyak kunci dan tanda tangan menjadi satu tanpa membocorkan jumlah pihak.',
    plainExplanation:
      'Penjelasan lanjutan: Karena rumus Schnorr s = k + e·d tidak memiliki invers modular k⁻¹ maupun r terpisah yang non-linear, tiga pihak dengan kunci P1, P2, P3 dan nonce R1, R2, R3 dapat menyepakati gabungan kunci P_agregat dan menambahkan s1 + s2 + s3 menjadi satu tanda tangan tunggal 64-byte yang sah untuk P_agregat (memakai protokol MuSig2 untuk menangkal rogue-key attack).',
    bitcoinRole:
      'Membuat transaksi multisig perusahaan atau saluran Lightning di Taproot tampak identik dengan transaksi satu orang di blockchain—lebih murah biaya dan jauh lebih privat.',
    specReference: 'BIP 327 (MuSig2) & BIP 340',
    example:
      'Jika biasanya multisig 3-dari-5 butuh 5 pubkey + 3 sig di witness, dengan MuSig2 di on-chain cukup 1 pubkey (32B) + 1 sig (64B).',
  },
  {
    id: 'batch-verification',
    term: 'Batch Verification (Verifikasi Massal)',
    shortMeaning: 'Teknik memeriksa ratusan tanda tangan Schnorr dalam satu persamaan gabungan agar lebih cepat.',
    plainExplanation:
      'Penjelasan lanjutan: Pada ECDSA, setiap tanda tangan harus diverifikasi terpisah karena perhitungan invers s⁻¹ masing-masing berbeda. Pada Schnorr, persamaan verifikasi s_i·G = R_i + e_i·P_i dapat dikalikan bobot acak a_i lalu dijumlahkan sekaligus menjadi (∑ a_i·s_i)·G == ∑ a_i·R_i + ∑ (a_i·e_i)·P_i, menghemat operasi kurva eliptik berulang.',
    bitcoinRole:
      'Mempercepat proses Initial Block Download (IBD) saat node baru memverifikasi ratusan juta tanda tangan historis Taproot.',
    specReference: 'BIP 340 (Batch Verification) · libsecp256k1',
    example:
      'Memverifikasi 100 tanda tangan Schnorr dalam satu blok dapat berjalan hingga ~2x lebih cepat daripada verifikasi satuan.',
  },
];

interface GlossarySectionM6Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM6({ focusTerm }: GlossarySectionM6Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE6_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE6_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE6_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE6_GLOSSARY.length) % MODULE6_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m6-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 6</span>
            </div>
            <h2
              id="glossary-m6-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Sighash, ECDSA &amp; Schnorr (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi <code className="font-mono">libsecp256k1</code>,
              RFC 6979, dan BIP 143/340/341 untuk seluruh istilah teknis kriptografi tanda tangan.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE6_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE6_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m6-modal-title"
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
                  Glosarium Modul 6 · {selectedIndex + 1} dari {MODULE6_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m6-modal-title"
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
                    (selectedIndex - 1 + MODULE6_GLOSSARY.length) % MODULE6_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE6_GLOSSARY.length)}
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
