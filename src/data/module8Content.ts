export interface CodeExampleM8 {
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

export const MODULE8_CODE_EXAMPLES: CodeExampleM8[] = [
  {
    id: 'cfeerate',
    title: 'Menghitung Fee dari Fee Rate dan Ukuran vByte (CFeeRate::GetFee)',
    plainGuide:
      'Penjelasan sederhana: Bitcoin Core menyimpan fee rate dalam satuan satoshi per 1.000 vByte (sat/kvB), bukan sat/vB. Saat menghitung biaya minimum sebuah transaksi, fungsi GetFee mengalikan ukuran vByte dengan fee rate lalu membundarkan ke atas (minimal 1 satoshi jika rate > 0) supaya transaksi kecil tidak pernah terbaca gratis.',
    filePath: 'src/policy/feerate.cpp',
    functionName: 'CFeeRate::GetFee',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/policy/feerate.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CAmount CFeeRate::GetFee(uint32_t num_bytes) const
{
    const int64_t nSize{num_bytes};

    // Simpan rate dalam satoshi per 1000 vByte (sat/kvB)
    CAmount nFee = nSatoshisPerK * nSize / 1000;

    if (nFee == 0 && nSize != 0) {
        if (nSatoshisPerK > 0) nFee = CAmount(1);
        if (nSatoshisPerK < 0) nFee = CAmount(-1);
    }

    return nFee;
}`,
    simplifiedCode: `// src/crypto/mempool.ts
export function computeFeeFromRatePerKvb(
  vBytes: number,
  feeRateSatPerKvb: number
): number {
  if (vBytes <= 0 || feeRateSatPerKvb <= 0) return 0;
  return Math.ceil((vBytes * feeRateSatPerKvb) / 1000);
}

// Contoh: 141 vB × 1.000 sat/kvB (1 sat/vB) = 141 satoshi`,
    originalSummary:
      'Bitcoin Core memakai integer 64-bit sat/kvB untuk mencegah error pecahan floating-point pada perhitungan uang konsensus/kebijakan mempool.',
    simplifiedSummary:
      'Versi TypeScript menjaga ketepatan perhitungan satoshi bilangan bulat dengan Math.ceil untuk batas minimum relay maupun tambahan fee RBF.',
  },
  {
    id: 'rbf-bip125',
    title: 'Memeriksa Sinyal Opt-In RBF dan Tambahan Biaya (BIP 125)',
    plainGuide:
      'Penjelasan sederhana: Agar pengirim tidak perlu menebak-nebak, Bitcoin Core mengecek field nSequence milik setiap input transaksi awal. Jika ada minimal satu input bernilai ≤ 0xfffffffd, transaksi itu boleh diganti. Saat pengganti masuk, Bitcoin Core memverifikasi Rule 3 & Rule 4: total fee baru harus menutup seluruh fee transaksi yang tergusur ditambah incremental relay fee untuk ukuran transaksi pengganti.',
    filePath: 'src/policy/rbf.cpp',
    functionName: 'IsRBFOptIn & PaysForRBF',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/policy/rbf.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `RBFTransactionState IsRBFOptIn(const CTransaction& tx, const CTxMemPool& pool)
{
    // Aturan 1 BIP 125: minimal satu input punya nSequence < 0xfffffffe
    for (const CTxIn& txin : tx.vin) {
        if (txin.nSequence <= MAX_BIP125_RBF_SEQUENCE) {
            return RBFTransactionState::REPLACEABLE_BIP125;
        }
    }
    return RBFTransactionState::FINAL;
}

// Aturan 3 & 4 di PaysForRBF:
// replacement_fee >= sum(evicted_fees) + incremental_relay_fee(replacement_vsize)`,
    simplifiedCode: `// src/crypto/mempool.ts (evaluateBip125Rbf)
const rule1 = originalSequence <= 0xfffffffd;
const incrementalFee = computeFeeFromRatePerKvb(
  replacementVBytes, DEFAULT_INCREMENTAL_RELAY_FEE_PER_KVB
);
const minAbsoluteFeeSat = evictedTotalFeeSat + incrementalFee;

const rule3 = replacementFeeSat >= evictedTotalFeeSat
  && replacementFeeRate > originalFeeRate;
const rule4 = replacementFeeSat >= minAbsoluteFeeSat;`,
    originalSummary:
      'Fungsi IsRBFOptIn juga menelusuri transaksi induk (ancestors) di mempool karena sinyal penggantian diwariskan oleh transaksi anak.',
    simplifiedSummary:
      'Fungsi evaluateBip125Rbf mengevaluasi kelima aturan BIP 125 secara eksplisit dan menghitung kekurangan satoshi tepat ketika sebuah replacement ditolak.',
  },
  {
    id: 'ancestor-package',
    title: 'Memilih Paket Mempool Berdasarkan Skor Ancestor (CPFP)',
    plainGuide:
      'Penjelasan sederhana: Penambang tidak memilih transaksi secara terpisah jika sebuah transaksi masih bergantung pada induk yang belum terkonfirmasi. Fungsi penyusun blok menghitung gabungan fee dan vByte seluruh induk (ancestor package). Inilah sebabnya transaksi anak berbiaya tinggi (CPFP) bisa mendongkrak induknya yang berbiaya murah masuk ke blok berikutnya.',
    filePath: 'src/txmempool.cpp',
    functionName: 'CTxMemPoolEntry::GetModFeesWithAncestors',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/txmempool.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `// Dari src/node/miner.cpp & src/txmempool.cpp:
// Setiap entri mempool melacak total fee & ukuran dirinya + semua induk:
CAmount GetModFeesWithAncestors() const {
    return nModFeesWithAncestors;
}
int64_t GetSizeWithAncestors() const {
    return nSizeWithAncestors;
}
// BlockAssembler memilih paket dengan skor tertinggi:
// ancestor_feerate = nModFeesWithAncestors / nSizeWithAncestors`,
    simplifiedCode: `// src/crypto/mempool.ts (assembleMempoolBlock)
const neededChain = getAncestors(tx).filter((a) => !includedIds.has(a.id));
const packageVBytes = neededChain.reduce((s, item) => s + item.vBytes, 0);
const packageFeeSat = neededChain.reduce((s, item) => s + item.feeSat, 0);

// Skor paket: total satoshi ÷ total vByte seluruh rantai induk
const ancestorScore = packageFeeSat / packageVBytes;`,
    originalSummary:
      'Dengan menyortir berbasis ancestor score, Bitcoin Core menyusun template blok maksimal 4.000.000 WU yang memaksimalkan total fee penambang tanpa melanggar urutan ketergantungan transaksi.',
    simplifiedSummary:
      'Simulator menjalankan algoritma pemilihan paket yang sama di browser sehingga Anda bisa melihat langsung bagaimana transaksi child menyelamatkan parent yang terjebak di mempool.',
  },
];

export interface QuizQuestionM8 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE8_QUIZ: QuizQuestionM8[] = [
  {
    id: 'm8-q1',
    question:
      'Mengapa dua transaksi dengan jumlah BTC yang sama (misal sama-sama mengirim 0,5 BTC) bisa membayar biaya transaksi yang berbeda jauh di mempool?',
    options: [
      'Karena biaya Bitcoin dihitung berdasarkan persentase nilai BTC yang dikirim',
      'Karena penambang menilai transaksi berdasarkan fee rate (sat/vB), yaitu biaya dibagi ukuran ruang blok dalam vByte — bukan nilai koinnya',
      'Karena transaksi bernilai besar selalu mendapat diskon 50% dari node',
      'Karena alamat penerima yang baru dibuat selalu dikenai pajak mempool tambahan',
    ],
    correctIndex: 1,
    explanation:
      'Ruang blok Bitcoin dibatasi 4.000.000 Weight Unit (1.000.000 vByte), bukan jumlah rupiah atau BTC. Transaksi 0,5 BTC dengan 1 input kecil jauh lebih ringan (vByte kecil) dibanding transaksi 0,01 BTC yang menggabungkan 15 UTXO kecil sehingga butuh biaya lebih besar.',
  },
  {
    id: 'm8-q2',
    question:
      'Transaksi A (150 vB, fee 300 sat, nSequence = 0xfffffffd) tersangkut di mempool. Anda ingin menggantinya lewat RBF BIP 125 dengan transaksi baru berukuran 150 vB dan minimal incremental relay fee 1 sat/vB. Berapa minimal total fee transaksi pengganti?',
    options: [
      '301 satoshi (cukup naik 1 satoshi saja)',
      '150 satoshi (cukup membayar transaksi baru saja)',
      '450 satoshi (300 sat menutup fee lama + 150 sat incremental relay fee untuk ukuran tx baru)',
      '600 satoshi (wajib selalu tepat dua kali lipat fee awal)',
    ],
    correctIndex: 2,
    explanation:
      'BIP 125 Rule 3 mewajibkan fee pengganti minimal menutup total fee transaksi yang tergusur (300 sat) dan menaikkan fee rate. Rule 4 menambahkan kewajiban membayar biaya relay tambahan (incremental relay fee = 1 sat/vB × 150 vB = 150 sat), sehingga total minimalnya 300 + 150 = 450 sat.',
  },
  {
    id: 'm8-q3',
    question:
      'Kapan metode CPFP (Child-Pays-For-Parent) lebih cocok digunakan daripada RBF (Replace-By-Fee)?',
    options: [
      'Saat transaksi awal belum ditandai opt-in RBF (nSequence final) atau Anda adalah pihak penerima yang ingin mempercepat konfirmasi koin yang dikirimkan kepada Anda',
      'Saat Anda ingin membatalkan transaksi yang sudah terkonfirmasi 3 blok',
      'Saat biaya jaringan sangat rendah sehingga Anda ingin mengurangi jumlah vByte di blockchain',
      'CPFP hanya bisa dilakukan oleh penambang, tidak bisa oleh dompet penerima',
    ],
    correctIndex: 0,
    explanation:
      'RBF hanya bisa dilakukan oleh pengirim asal dan butuh izin nSequence ≤ 0xfffffffd. Sebaliknya, penerima (atau pengirim lewat output kembalian) dapat membuat transaksi anak (child) yang membelanjakan output belum terkonfirmasi dengan fee tinggi agar penambang tertarik menambang paket parent + child sekaligus.',
  },
];
