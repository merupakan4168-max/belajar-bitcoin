export interface CodeExampleM7 {
  id: string;
  title: string;
  plainGuide: string;
  filePath: string;
  functionName: string;
  githubUrl: string;
  languageNote: string;
  originalCode: string;
  simplifiedCode: string;
  originalSummary: string;
  simplifiedSummary: string;
}

export const MODULE7_CODE_EXAMPLES: CodeExampleM7[] = [
  {
    id: 'tx-weight',
    title: 'Menghitung Weight Transaksi dengan Diskon Witness 75% (BIP 141)',
    plainGuide:
      'Penjelasan sederhana: Bitcoin Core mengukur transaksi bukan hanya dari total byte, melainkan dari Weight Unit (WU). Byte di luar witness dihitung 4 WU, sedangkan byte witness hanya 1 WU. Rumusnya: weight = baseSize × 3 + totalSize, lalu vByte = dibulatkan ke atas weight / 4.',
    filePath: 'src/primitives/transaction.h',
    functionName: 'GetTransactionWeight',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `/** The maximum allowed weight for a block, including witness data. */
static constexpr int MAX_BLOCK_WEIGHT = 4'000'000;
/** Witness scale factor (BIP 141): 4 weight units per non-witness byte. */
static constexpr int WITNESS_SCALE_FACTOR = 4;

int64_t GetTransactionWeight(const CTransaction& tx)
{
    // Tanpa witness -> setiap byte bernilai 4 WU.
    // Dengan witness -> byte witness hanya bernilai 1 WU.
    return ::GetSerializeSize(tx, PROTOCOL_VERSION | SERIALIZE_TRANSACTION_NO_WITNESS) *
               (WITNESS_SCALE_FACTOR - 1) +
           ::GetSerializeSize(tx, PROTOCOL_VERSION);
}`,
    simplifiedCode: `// src/crypto/tx.ts (parseRawTransaction)
const baseBytes = nonWitnessChunks.reduce((acc, c) => acc + c.length, 0);
const weightUnits = baseBytes * 3 + totalBytes;   // diskon 75% untuk witness
const vBytes = Math.ceil(weightUnits / 4);

// Contoh: 100 byte non-witness + 107 byte witness
// weight = 100*4 + 107 = 507 WU -> vByte = 127 (bukan 207 byte mentah)`,
    originalSummary:
      'Bitcoin Core menyimpan konstanta WITNESS_SCALE_FACTOR = 4 dan membatasi blok pada 4.000.000 WU, sehingga kapasitas teoretis blok naik dari 1 MB menjadi sekitar 4 MB jika seluruhnya memakai witness.',
    simplifiedSummary:
      'Simulator mem-parsing hex transaksi buatan langsung di browser lalu memakai rumus yang sama persis: baseBytes × 3 + totalBytes, sehingga angka WU dan vByte dapat dibandingkan antar format Legacy, P2WPKH, dan P2TR.',
  },
  {
    id: 'taproot-tweak',
    title: 'Mengunci Kunci Taproot ke Merkle Root MAST (BIP 341)',
    plainGuide:
      'Penjelasan sederhana: Kunci internal P dicampur dengan akar pohon Merkle dari semua script alternatif through tagged hash "TapTweak". Hasil tweak t kemudian ditambahkan sebagai titik kurva menjadi Q = P + t·G. Kunci Q inilah yang muncul sebagai alamat bc1p, sehingga pengeluaran lewat script apa pun tetap terlihat seperti pengeluaran kunci tunggal.',
    filePath: 'src/script/taproot.cpp',
    functionName: 'ComputeTaprootOutputKey',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/taproot.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `XOnlyPubKey ComputeTaprootOutputKey(const XOnlyPubKey& internal_key,
                                    const uint256* merkle_root)
{
    // TapTweak = tagged_hash("TapTweak", internal_key || merkle_root)
    uint256 tweak = internal_key.ComputeTapTweakHash(merkle_root);
    CPubKey tweaked = internal_key.CreatePubKey();

    // Q = P + t*G  (paritas y dari P sudah dianggap genap)
    if (!tweaked.TweakAdd(tweak)) return {};
    return XOnlyPubKey(tweaked);
}`,
    simplifiedCode: `// src/crypto/segwitTaproot.ts
const leaf = taggedHash('TapLeaf', concat([0xc0], compactSize(len(script)), script));
const root = leaves.length === 1 ? leaf : taggedHash('TapBranch', sortedPair(left, right));
const tweak = taggedHash('TapTweak', concat(internalX32, root));

const P = liftXEvenY(internalX32);
const tG = scalarMultAnyPoint(BigInt('0x' + tweak), SECP256K1_G);
const Q = pointAdd(P, tG, SECP256K1_P);          // kunci output x-only
const address = encodeSegwitAddress('bc', 1, hexToBytes(Q.x)).address;`,
    originalSummary:
      'Fungsi resmi memakai XOnlyPubKey dan TweakAdd dari libsecp256k1 dengan aritmetika konstan waktu, serta mengabaikan akar Merkle bila tidak ada script alternatif (key-path murni).',
    simplifiedSummary:
      'Versi edukatif menuliskan setiap tagged hash dan penjumlahan titik kurva secara eksplisit agar hubungan antara internal key, MAST root, tweak, dan alamat bc1p dapat dilacak langkah demi langkah.',
  },
  {
    id: 'control-block',
    title: 'Memverifikasi Control Block dan Script Path (BIP 341 / BIP 342)',
    plainGuide:
      'Penjelasan sederhana: Saat pemilik memilih salah satu script alternatif (bukan key-path), ia harus menyertakan control block: byte paritas kunci output, kunci internal 32 byte, dan jalur saudara Merkle. Node meng-hash ulang script + jalur tersebut, mencocokkannya dengan tweak kunci output, lalu menjalankan script dengan aturan Tapscript BIP 342.',
    filePath: 'src/script/interpreter.cpp',
    functionName: 'VerifyTaprootCommitment',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `static bool VerifyTaprootCommitment(const TxExecutionContext& exec,
                                    const std::vector<unsigned char>& control,
                                    const CScript& scriptPubKey,
                                    const CScript& script)
{
    // Kontrol: 1 byte parita + 32 byte internal key + jalur Merkle
    const auto internal_key = XOnlyPubKey{std::span{control}.subspan(1, 32)};
    auto merkle_root = ComputeMerkleRootFromBranch(
        script, std::span{control}.subspan(33), leaf_version);
    auto tweak = internal_key.ComputeTapTweakHash(&merkle_root);
    return XOnlyPubKey{scriptPubKey}.CheckTapTweak(internal_key, tweak);
}`,
    simplifiedCode: `// src/crypto/segwitTaproot.ts
const controlBytes = concat(
  [0xc0 | outputKeyParity], internalX32, ...merklePath
);
const recomputedRoot = merklePath.length === 0
  ? taggedHash('TapLeaf', leafPreimage(script))
  : taggedHash('TapBranch', sortedPair(leafHash, siblingHash));
const recomputedTweak = taggedHash('TapTweak', concat(internalX32, recomputedRoot));
const outputX = pointAdd(P, scalarMultAnyPoint(tweak, G), P).x;

// Stack witness script-path = [sig64, script, controlBlock]
const witnessStack = [sig64Hex, scriptHex, bytesToHex(controlBytes)];`,
    originalSummary:
      'Bitcoin Core memastikan panjang control block sah (33 + 32·n byte), leaf version harus 0xc0, dan kunci hasil tweak identik dengan output scriptPubKey sebelum Tapscript dijalankan.',
    simplifiedSummary:
      'Kode di browser membangun control block yang sama dan menampilkan isi stack witness, sehingga jelas mengapa script-path hanya mengungkap script yang benar-benar dipakai, bukan seluruh daun MAST.',
  },
];

export interface QuizQuestionM7 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE7_QUIZ: QuizQuestionM7[] = [
  {
    id: 'm7-q1',
    question:
      'Mengapa SegWit (BIP 141) menyelesaikan masalah transaction malleability klasik pada Bitcoin?',
    options: [
      'Karena SegWit mengenkripsi seluruh transaksi sehingga tidak ada yang bisa mengubah byte sama sekali',
      'Karena tanda tangan dan data pembuka kunci dipindah dari scriptSig ke blok witness yang tidak ikut di-hash saat menghitung TXID (hanya ikut di WTXID)',
      'Karena SegWit melarang transaksi dengan lebih dari satu output',
      'Karena SegWit mengganti SHA-256 dengan algoritma hash baru yang tidak bisa ditabrak',
    ],
    correctIndex: 1,
    explanation:
      'Sebelum SegWit, pihak ketiga bisa mengubah encoding DER tanda tangan di scriptSig tanpa mengubah maknanya, sehingga TXID berubah dan transaksi turunannya batal. SegWit memindahkan data tersebut ke witness. TXID dihitung tanpa witness, sedangkan WTXID menghitung seluruh byte termasuk witness.',
  },
  {
    id: 'm7-q2',
    question:
      'Apa perbedaan mendasar antara pengeluaran key-path dan script-path pada alamat Taproot (BIP 341)?',
    options: [
      'Key-path memakai satu tanda tangan Schnorr 64 byte terhadap kunci output yang sudah di-tweak, sedangkan script-path mengungkap satu script MAST plus control block dan tetap terlihat sebagai kunci output yang sama',
      'Key-path hanya bisa dipakai oleh penambang, script-path hanya bisa dipakai oleh dompet',
      'Key-path menyimpan script di blockchain, script-path menyembunyikan alamat penerima',
      'Keduanya identik, perbedaan hanya pada jumlah satoshi yang dikirim',
    ],
    correctIndex: 0,
    explanation:
      'Pada key-path, kunci output Q = P + t·G ditandatangani langsung dengan Schnorr sehingga witness hanya 1 item 64 byte. Pada script-path, pemilik memilih salah satu daun MAST, lalu menyertakan script dan control block (paritas + internal key + jalur Merkle). Keduanya valid untuk scriptPubKey 5120<Q> yang sama, sehingga pengamat tidak tahu ada berapa banyak kondisi alternatif.',
  },
  {
    id: 'm7-q3',
    question:
      'Sebuah transaksi memiliki 120 byte data non-witness dan 100 byte data witness. Berapa weight unit (WU) dan vByte-nya menurut BIP 141?',
    options: [
      '220 WU dan 220 vByte, karena semua byte dihitung sama',
      '480 WU dan 120 vByte, karena witness dibuang total dari perhitungan',
      '580 WU dan 145 vByte, karena non-witness ×4 dan witness ×1 lalu dibagi 4',
      '120 WU dan 30 vByte, karena hanya witness yang dihitung',
    ],
    correctIndex: 2,
    explanation:
      'Rumusnya weight = baseBytes × 3 + totalBytes = 120×3 + (120+100) = 580 WU. Setara dengan 120×4 + 100×1 = 580 WU. vByte = ceil(580/4) = 145, jauh lebih murah daripada 220 byte jika seluruhnya dihitung 4 WU.',
  },
];
