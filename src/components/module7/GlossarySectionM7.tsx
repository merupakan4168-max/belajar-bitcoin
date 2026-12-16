import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM7 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE7_GLOSSARY: GlossaryTermM7[] = [
  {
    id: 'segwit-witness',
    term: 'SegWit & Witness (BIP 141)',
    shortMeaning: 'Pemisahan data pembuka kunci dari base transaction ke blok witness terpisah.',
    plainExplanation:
      'Penjelasan lanjutan: Sebelum SegWit, tanda tangan dan kunci publik diletakkan di scriptSig yang ikut menentukan TXID. BIP 141 menambahkan struktur witness bersarang di antara input dan locktime, ditandai marker 0x00 dan flag 0x01, sehingga data tersebut tidak ikut di-hash saat menghitung TXID.',
    bitcoinRole:
      'Menutup celah transaction malleability, menurunkan biaya lewat diskon weight, dan membuka jalan bagi Taproot serta Lightning Network.',
    specReference: 'BIP 141 (Segregated Witness) · BIP 144 (Witness Serialization)',
    example:
      'P2WPKH memindahkan 107 byte scriptSig Legacy menjadi witness 2 item (tanda tangan + pubkey) yang hanya bernilai 1 WU per byte.',
  },
  {
    id: 'txid-wtxid',
    term: 'TXID vs WTXID',
    shortMeaning: 'TXID meng-hash transaksi tanpa witness; WTXID meng-hash seluruh byte termasuk witness.',
    plainExplanation:
      'Penjelasan lanjutan: Node menghitung TXID dari salinan transaksi yang sudah membuang marker, flag, dan stack witness. WTXID dihitung dari byte lengkap. Untuk transaksi Legacy keduanya sama; untuk SegWit keduanya berbeda.',
    bitcoinRole:
      'Memungkinkan chaining transaksi (menggunakan TXID sebagai outpoint) tetap stabil meskipun data witness diubah pihak ketiga.',
    specReference: 'BIP 141 · src/primitives/transaction.h (GetHash / GetWitnessHash)',
    example:
      'Mengubah 1 bit pada tanda tangan witness mengganti WTXID tetapi TXID tetap identik, sehingga child transaction tidak batal.',
  },
  {
    id: 'weight-vbyte',
    term: 'Weight Unit (WU) & vByte',
    shortMeaning: 'Satuan biaya baru: byte non-witness bernilai 4 WU, byte witness bernilai 1 WU.',
    plainExplanation:
      'Penjelasan lanjutan: BIP 141 mengganti batas blok 1 MB dengan batas 4 juta WU. Rumusnya weight = baseBytes × 3 + totalBytes, atau setara baseBytes×4 + witnessBytes×1. Satu vByte = 4 WU (dibulatkan ke atas).',
    bitcoinRole:
      'Menjadi dasar perhitungan sat/vB di mempool dan membuat transaksi dengan banyak input lebih murah dibanding format Legacy.',
    specReference: 'BIP 141 · WITNESS_SCALE_FACTOR = 4',
    example:
      '100 byte base + 100 byte witness = 500 WU = 125 vByte, bukan 200 vByte seperti bitcoin era Legacy.',
  },
  {
    id: 'key-path',
    term: 'Taproot Key-Path Spend',
    shortMeaning: 'Pengeluaran dengan satu tanda tangan Schnorr 64 byte terhadap kunci output yang sudah di-tweak.',
    plainExplanation:
      'Penjelasan lanjutan: Jika semua pihak setuju, mereka memakai kunci agregat hasil tweak (Q = P + t·G) dan langsung menandatangani kunci itu lewat BIP 340. Tidak ada script, tidak ada control block, dan tidak ada yang tahu bahwa di balik alamat itu ada banyak kondisi.',
    bitcoinRole:
      'Membuat transaksi multisig atau kontrak kompleks tampak seperti transaksi satu pemilik, menghemat biaya dan menambah privasi.',
    specReference: 'BIP 341 (Key Path Spending) · BIP 340 (Schnorr)',
    example:
      'Witness key-path hanya berisi satu item 64 byte: tanda tangan Schnorr untuk SIGHASH_DEFAULT.',
  },
  {
    id: 'script-path-mast',
    term: 'Script-Path & MAST',
    shortMeaning: 'Alternatif pengeluaran yang hanya mengungkap satu script dari pohon Merkle saat dipakai.',
    plainExplanation:
      'Penjelasan lanjutan: MAST (Merkle Abstract Syntax Tree) menyusun banyak script alternatif menjadi daun TapLeaf. Akar Merkle-nya dicampur ke kunci internal melalui TapTweak. Saat salah satu daun dipakai, pemilik cukup mengirim script itu dan jalur saudara (merkle path) dalam control block.',
    bitcoinRole:
      'Mengizinkan kontrak dengan banyak kondisi (warisan, timelock, multisig cadangan) tanpa membengkakkan on-chain dan tanpa membocorkan kondisi yang tidak terpakai.',
    specReference: 'BIP 341 (Taproot Merkle Tree)',
    example:
      'Alamat dengan 8 kondisi tetap membayar seperti alamat hipotetika satu kunci; hanya kondisi yang benar-benar dipakai yang terlihat di witness.',
  },
  {
    id: 'tapleaf',
    term: 'TapLeaf (0xc0)',
    shortMeaning: 'Daun pohon MAST berupa hash bertanda dari skrip versi 0xc0.',
    plainExplanation:
      'Penjelasan lanjutan: TapLeaf dihitung sebagai taggedHash("TapLeaf", 0xc0 || compactSize(panjang script) || script). Awalan 0xc0 adalah leaf version untuk Tapscript BIP 342, sehingga script versi berbeda tidak bisa tertukar.',
    bitcoinRole:
      'Mengikat setiap kondisi pengeluaran ke akar Merkle dan akhirnya ke alamat Taproot.',
    specReference: 'BIP 341 (TapLeaf Hash)',
    example:
      'Script ' + '<32-byte pubkey> OP_CHECKSIG' + ' menghasilkan TapLeaf 32 byte yang menjadi daun tunggal bila tidak ada alternatif.',
  },
  {
    id: 'tapbranch',
    term: 'TapBranch (Merkle Path)',
    shortMeaning: 'Hash gabungan dua anak yang sudah diurutkan: taggedHash("TapBranch", left || right).',
    plainExplanation:
      'Penjelasan lanjutan: Setiap pasangan daun digabung menjadi TapBranch. Urutan dua hash diurutkan secara leksikografis agar pembuktian tidak bergantung pada posisi kiri-kanan. Hash saudara di setiap level inilah yang disimpan di control block.',
    bitcoinRole:
      'Memungkinkan node membuktikan bahwa script yang dipakai benar-benar termasuk dalam pohon yang mengunci alamat, tanpa melihat daun lain.',
    specReference: 'BIP 341 (TapBranch Hash & Merkle Path)',
    example:
      'Dengan dua daun A dan B, control block berisi TapLeaf(B) sebagai merkle path bagi pengeluaran lewat A.',
  },
  {
    id: 'taptweak',
    term: 'TapTweak & Output Key Q',
    shortMeaning: 't = taggedHash("TapTweak", P || merkleRoot), lalu Q = P + t·G.',
    plainExplanation:
      'Penjelasan lanjutan: Kunci internal P (x-only 32 byte) dicampur dengan akar MAST. Skalar t diperlakukan sebagai titik t·G dan dijumlahkan dengan P memakai aritmetika kurva secp256k1. hasil x dari Q menjadi 32-byte output key pada scriptPubKey 0x51 0x20 <Q>.',
    bitcoinRole:
      'Menjamin bahwa kunci yang terlihat di blockchain terikat secara kriptografis pada seluruh kondisi MAST, bukan sekadar kunci internal.',
    specReference: 'BIP 341 (TapTweak) · src/script/taproot.cpp',
    example:
      'Tanpa script alternatif, merkle root dianggap kosong sehingga tweak hanya bergantung pada P (key-path murni).',
  },
  {
    id: 'control-block',
    term: 'Control Block',
    shortMeaning: 'Struktur witness berisi byte paritas + internal key 32 byte + jalur Merkle.',
    plainExplanation:
      'Penjelasan lanjutan: Byte pertama bernilai 0xc0 | (Q.y & 1), memberi tahu node apakah koordinat y kunci output ganjil. 32 byte berikutnya adalah kunci internal. Sisanya adalah hash saudara di setiap level pohon MAST. Panjangnya selalu 33 + 32·n byte untuk n level.',
    bitcoinRole:
      'Menjadi bukti keanggotaan script dalam Merkle tree sekaligus cukup informasi untuk membangun kembali kunci output Q.',
    specReference: 'BIP 341 (Control Block Validation)',
    example:
      'Pohon dua daun menghasilkan control block 65 byte: 1 byte paritas + 32 byte internal key + 32 byte TapLeaf saudara.',
  },
  {
    id: 'tapscript',
    term: 'Tapscript (BIP 342)',
    shortMeaning: 'Aturan eksekusi script yang dipakai bersama Taproot, menggantikan aturan SegWit v0.',
    plainExplanation:
      'Penjelasan lanjutan: BIP 342 mendefinisikan ulang opcode, tata cara verifikasi kunci x-only, tanda tangan Schnorr, dan aturan stack saat script-path Taproot dipakai. Sighash memakai tagged hash "TapSighash" dan flag default 0x00 setara SIGHASH_ALL tanpa byte tambahan.',
    bitcoinRole:
      'Menjadikan script kompleks di Taproot tetap aman, ringkas, dan kompatibel dengan verifikasi tanda tangan Schnorr batch.',
    specReference: 'BIP 342 (Tapscript) · BIP 341 (TapSighash)',
    example:
      'Tanda tangan 64-byte Schnorr menggantikan DER ECDSA 71 byte, dan OP_CHECKSIG langsung memakai kunci x-only 32 byte tanpa awalan 02/03.',
  },
];

interface GlossarySectionM7Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM7({ focusTerm }: GlossarySectionM7Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE7_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE7_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE7_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE7_GLOSSARY.length) % MODULE7_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section id="glosarium" aria-labelledby="glossary-m7-heading" className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 7</span>
            </div>
            <h2
              id="glossary-m7-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah SegWit, Taproot &amp; MAST (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi BIP 141, BIP 341, BIP 342, dan kode{' '}
              <code className="font-mono">src/script/interpreter.cpp</code> untuk seluruh istilah teknis.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE7_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE7_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m7-modal-title"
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
                  Glosarium Modul 7 · {selectedIndex + 1} dari {MODULE7_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m7-modal-title"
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
                    (selectedIndex - 1 + MODULE7_GLOSSARY.length) % MODULE7_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE7_GLOSSARY.length)}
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
