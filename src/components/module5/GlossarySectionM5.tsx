import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM5 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE5_GLOSSARY: GlossaryTermM5[] = [
  {
    id: 'stack-lifo',
    term: 'Stack (LIFO) & Altstack',
    shortMeaning: 'Tumpukan memori kerja tempat item terakhir masuk menjadi yang pertama diambil.',
    plainExplanation:
      'Penjelasan lanjutan: Mesin Bitcoin Script tidak punya alamat memori acak atau variabel bernama. Semua argumen dan hasil sementara disimpan dalam satu vektor tumpukan bernama main stack (LIFO = Last-In, First-Out). Ada pula stack sekunder bernama altstack yang hanya bisa diakses melalui OP_TOALTSTACK dan OP_FROMALTSTACK untuk menyimpan data sementara agar tidak menghalangi operasi di puncak stack utama.',
    bitcoinRole:
      'Membuat mesin validasi transaksi sangat ringkas (kurang dari beberapa ratus baris C++), mudah diaudit, dan memiliki batas kedalaman maksimal 1.000 elemen.',
    specReference: 'src/script/interpreter.cpp (EvalScript · MAX_STACK_SIZE = 1000)',
    example:
      'Jika Anda push "3" lalu push "4", maka "4" berada di puncak (indeks paling atas) dan akan ditarik lebih dulu oleh OP_SUB atau OP_DROP.',
  },
  {
    id: 'non-turing',
    term: 'Non-Turing-Complete',
    shortMeaning: 'Bahasa tanpa perintah perulangan (loop) berulang atau lompatan balik (goto).',
    plainExplanation:
      'Penjelasan lanjutan: Bahasa Turing-complete dapat melakukan loop tanpa batas (while true) sehingga komputer tidak pernah bisa memastikan lebih dulu kapan sebuah program akan berhenti (Halting Problem). Bitcoin Script sengaja menghapus opcode loop dan lompatan mundur; alur eksekusi selalu bergerak maju dari byte pertama ke byte terakhir.',
    bitcoinRole:
      'Melindungi seluruh node jaringan dari serangan Denial-of-Service (DoS)—setiap skrip maksimal hanya berisi 201 opcode non-push (atau aturan ukuran di Tapscript) dan pasti selesai dalam mikrodetik.',
    specReference: 'src/script/script.h (MAX_OPS_PER_SCRIPT = 201)',
    example:
      'Setiap transaksi di jaringan dijalankan ribuan node; tanpa loop tak terbatas, tidak ada satu transaksi pun yang dapat membekukan CPU node.',
  },
  {
    id: 'opcode',
    term: 'Opcode (Kode Operasi 1 Byte)',
    shortMeaning: 'Angka 1 byte (0x00–0xff) yang memerintahkan aksi tertentu pada interpreter.',
    plainExplanation:
      'Penjelasan lanjutan: Di dalam blockchain, skrip tidak disimpan sebagai tulisan huruf "OP_DUP OP_HASH160", melainkan deretan byte biner mentah. Byte 0x01 sampai 0x4b (1–75) berarti "ambil N byte berikutnya sebagai data"; 0x00 berarti OP_0; 0x51–0x60 berarti OP_1 hingga OP_16; dan byte 0x61 ke atas menjalankan fungsi logika, stack, hash, atau tanda tangan.',
    bitcoinRole:
      'Menjaga ukuran skrip sangat padat sehingga biaya transaksi tetap efisien.',
    specReference: 'src/script/script.h (enum opcodetype)',
    example:
      'Skrip pengunci P2PKH sepanjang 25 byte selalu berpola: 76 (OP_DUP) a9 (OP_HASH160) 14 (push 20 byte) <hash> 88 (OP_EQUALVERIFY) ac (OP_CHECKSIG).',
  },
  {
    id: 'cscriptnum',
    term: 'CScriptNum (Signed Magnitude Little-Endian)',
    shortMeaning: 'Cara resmi Bitcoin Script mengodekan bilangan bulat positif/negatif dalam byte.',
    plainExplanation:
      'Penjelasan lanjutan: Tidak seperti two\'s complement pada CPU modern, angka di Bitcoin Script dikodekan memakai format signed-magnitude little-endian sepanjang maksimal 4 byte (5 byte khusus untuk locktime). Bit paling kiri pada byte terakhir (0x80) berfungsi sebagai penanda minus. Angka 0 selalu ditulis sebagai array byte kosong (0 byte).',
    bitcoinRole:
      'Mengharuskan representasi paling ringkas (minimal encoding rule, BIP 62) agar tidak ada pihak ketiga yang menambah byte nol palsu di belakang angka (malleability).',
    specReference: 'src/script/script.h (class CScriptNum) & BIP 62',
    example:
      'Angka 840.000 (0x0cd140) ditulis terbalik menjadi 40 d1 0c; sedangkan angka -1 ditulis sebagai 81 (nilai 1 dengan bit tanda negatif 0x80).',
  },
  {
    id: 'verify-vs-equal',
    term: 'OP_EQUAL vs OP_EQUALVERIFY',
    shortMeaning: 'Menaruh hasil True/False ke stack vs langsung menghentikan skrip bila gagal.',
    plainExplanation:
      'Penjelasan lanjutan: Opcode berakhiran tanpa VERIFY (seperti OP_EQUAL, OP_CHECKSIG, OP_NUMEQUAL) memproses data lalu menaruh angka 1 (True) atau 0 (False) ke stack dan membiarkan eksekusi lanjut ke opcode berikutnya. Sebaliknya, akhiran VERIFY (seperti OP_EQUALVERIFY) memeriksa hasil itu seketika: jika False, eksekusi langsung dihentikan dan transaksi dinyatakan tidak sah; jika True, nilai True tersebut ikut dibuang.',
    bitcoinRole:
      'Menghemat 1 byte per kondisi karena kita tidak perlu menulis dua opcode terpisah (OP_EQUAL lalu OP_VERIFY).',
    specReference: 'src/script/interpreter.cpp (case OP_EQUALVERIFY & SCRIPT_ERR_EQUALVERIFY)',
    example:
      'Di P2PKH, OP_EQUALVERIFY membandingkan hash pubkey tanpa menyisakan angka 1 pengganggu di atas stack sebelum OP_CHECKSIG dijalankan.',
  },
  {
    id: 'cleanstack',
    term: 'CLEANSTACK & CastToBool',
    shortMeaning: 'Flag SCRIPT_VERIFY_CLEANSTACK: stack akhir spend witness wajib tepat 1 elemen True (script legacy cukup puncak True).',
    plainExplanation:
      'Penjelasan lanjutan: Fungsi CastToBool di Bitcoin Core menganggap array byte kosong (OP_0), seluruh byte bernilai 0x00, atau negatif nol (0x80 pada byte terakhir) sebagai FALSE; selain itu TRUE. CLEANSTACK memperketat itu untuk spend witness: saat seluruh opcode selesai, ukuran stack wajib tepat 1 (tidak boleh 0 dan tidak boleh tersisa 2+ item di bawah puncak). Untuk scriptPubKey legacy, syarat konsensusnya hanya puncak stack TRUE.',
    bitcoinRole:
      'Untuk spend witness, stack akhir yang bersih mencegah sisa item tak terpakai dan membantu membatasi malleability. Ini flag konsensus khusus jalur witness, bukan syarat semua script.',
    specReference: 'src/script/interpreter.cpp (CastToBool & SCRIPT_VERIFY_CLEANSTACK)',
    example:
      'Dalam simulator ini, bila OP_DROP sesudah OP_CHECKLOCKTIMEVERIFY lupa ditambahkan, stack akhir masih berisi 2 elemen [840000, 1] dan simulator menolaknya — pada spend witness nyata perilaku itu memang diwajibkan CLEANSTACK.',
  },
  {
    id: 'cltv',
    term: 'OP_CHECKLOCKTIMEVERIFY (BIP 65)',
    shortMeaning: 'Mengunci UTXO hingga tinggi blok atau tanggal Unix tertentu tercapai.',
    plainExplanation:
      'Penjelasan lanjutan: Sebelum aktif lewat soft fork BIP 65 tahun 2015, byte 0xb1 adalah OP_NOP2. Agar node lama tidak menolak blok baru, OP_CLTV dilarang membuang item dari stack—ia hanya mengintip nilai batas waktu di puncak stack dan membandingkannya dengan kolom nLockTime milik transaksi yang membelanjakannya (dengan syarat nSequence != 0xffffffff).',
    bitcoinRole:
      'Menjadi fondasi kontrak berjangka waktu di Bitcoin, seperti brankas tabungan bertimelock dan kontrak HTLC pada Lightning Network.',
    specReference: 'BIP 65 · src/script/interpreter.cpp (OP_CHECKLOCKTIMEVERIFY)',
    example:
      'Nilai < 500.000.000 dibaca sebagai nomor blok (misal blok #840.000); nilai >= 500.000.000 dibaca sebagai waktu kalender Unix timestamp.',
  },
  {
    id: 'checkmultisig-nulldummy',
    term: 'OP_CHECKMULTISIG & BIP 147 (NULLDUMMY)',
    shortMeaning: 'Verifikasi M-dari-N tanda tangan beserta kewajiban elemen dummy OP_0.',
    plainExplanation:
      'Penjelasan lanjutan: Sejak kode asli Satoshi Nakamoto (Bitcoin 0.1), OP_CHECKMULTISIG memiliki bug kecil (off-by-one): setelah menarik N kunci publik dan M tanda tangan, ia menarik satu elemen tambahan ekstra dari stack tanpa pernah memakainya. Karena bug ini menjadi bagian konsensus abadi, setiap scriptSig multisig wajib menyertakan 1 item tambahan di awal. Sejak soft fork BIP 147, item ekstra tersebut wajib bernilai OP_0 (byte kosong).',
    bitcoinRole:
      'Mengaktifkan dompet brankas multi-pihak (seperti 2-of-3 atau 3-of-5) dan menutup celah manipulasi byte dummy pada transaksi multisig.',
    specReference: 'BIP 147 (SCRIPT_ERR_SIG_NULLDUMMY) · src/script/interpreter.cpp',
    example:
      'Untuk mencairkan multisig 2-dari-3, isi scriptSig harus diawali OP_0: OP_0 <sig1> <sig2>. (Di Tapscript BIP 342 kelak diganti OP_CHECKSIGADD yang bebas bug).',
  },
  {
    id: 'op-return',
    term: 'OP_RETURN (Provably Unspendable)',
    shortMeaning: 'Opcode 0x6a yang langsung menggagalkan skrip untuk menyimpan data permanen.',
    plainExplanation:
      'Penjelasan lanjutan: Begitu interpreter membaca OP_RETURN, eksekusi langsung berhenti gagal. Artinya output apa pun yang scriptPubKey-nya diawali OP_RETURN secara matematis tidak akan pernah bisa dibelanjakan selamanya. Karena pasti tidak terpakai, node Bitcoin Core tidak perlu menyimpan output OP_RETURN di database aktif UTXO Set (Chainstate).',
    bitcoinRole:
      'Memberikan jalur resmi bagi pengguna untuk menempelkan cap waktu hash dokumen atau metadata ringkas (umumnya <= 80 byte) tanpa membengkakkan UTXO Set.',
    specReference: 'src/script/standard.cpp & src/script/interpreter.cpp (SCRIPT_ERR_OP_RETURN)',
    example:
      'Transaksi dengan output OP_RETURN bernilai 0 satoshi tidak pernah masuk ke memori kerja Chainstate milik node penuh.',
  },
  {
    id: 'p2sh-segwit-bridge',
    term: 'P2SH (BIP 16) & Witness Script',
    shortMeaning: 'Menyembunyikan skrip syarat rumit di balik satu hash 20-byte atau 32-byte.',
    plainExplanation:
      'Penjelasan lanjutan: Menulis multisig 3 kunci publik penuh di dalam scriptPubKey membuat alamat penerima sangat panjang dan membebani pengirim dengan skrip besar. P2SH (OP_HASH160 <20-byte scriptHash> OP_EQUAL) memungkinkan pengirim cukup mengunci dana ke hash skrip-nya saja, lalu penerima baru membongkar skrip asli (redeemScript) saat membelanjakan. Di SegWit (P2WSH), konsep ini disempurnakan memakai SHA-256 32-byte.',
    bitcoinRole:
      'Menggeser beban ukuran skrip kompleks dari pengirim ke pihak yang menetapkan aturan penguncian (dibahas lebih lanjut di Modul 7).',
    specReference: 'BIP 16 (P2SH) & BIP 141 (P2WSH)',
    example:
      'Alamat awalan "3..." selalu menghasilkan scriptPubKey 23 byte: a9 (OP_HASH160) 14 <20-byte hash> 87 (OP_EQUAL).',
  },
];

interface GlossarySectionM5Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM5({ focusTerm }: GlossarySectionM5Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE5_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE5_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE5_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE5_GLOSSARY.length) % MODULE5_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m5-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 5</span>
            </div>
            <h2
              id="glossary-m5-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Bitcoin Script &amp; Stack (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta referensi <code className="font-mono">interpreter.cpp</code>{' '}
              dan BIP untuk setiap istilah teknis mesin eksekusi Bitcoin Script.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE5_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE5_GLOSSARY.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-amber-600 hover:bg-amber-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors cursor-pointer"
            >
              <div>
                <h3 className="break-words text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-900">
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
          aria-labelledby="glossary-m5-modal-title"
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
                  Glosarium Modul 5 · {selectedIndex + 1} dari {MODULE5_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m5-modal-title"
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
                    (selectedIndex - 1 + MODULE5_GLOSSARY.length) % MODULE5_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE5_GLOSSARY.length)}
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
