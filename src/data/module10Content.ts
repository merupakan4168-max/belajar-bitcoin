export interface CodeExampleM10 {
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

export const MODULE10_CODE_EXAMPLES: CodeExampleM10[] = [
  {
    id: 'check-block',
    title: 'Pemeriksaan Struktur Bebas Konteks (CheckBlock)',
    plainGuide:
      'Penjelasan sederhana: Sebelum membuka database UTXO yang berat, Bitcoin Core memeriksa integritas blok secara mandiri: blok tidak kosong, weight <= 4.000.000 WU, transaksi pertama harus coinbase tunggal, serta akar Merkle cocok dan bebas duplikasi mutasi CVE-2012-2459.',
    filePath: 'src/validation.cpp',
    functionName: 'CheckBlock',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/validation.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `bool CheckBlock(const CBlock& block, BlockValidationState& state,
                const Consensus::Params& consensusParams, bool fCheckPOW, bool fCheckMerkleRoot)
{
    if (fCheckMerkleRoot) {
        bool mutated;
        uint256 hashMerkleRoot2 = BlockMerkleRoot(block, &mutated);
        if (block.hashMerkleRoot != hashMerkleRoot2)
            return state.Invalid(BlockValidationResult::CONSENSUS, "bad-txnmrklroot");
        if (mutated)
            return state.Invalid(BlockValidationResult::CONSENSUS, "bad-txns-duplicate");
    }

    if (block.vtx.empty() || !block.vtx[0]->IsCoinBase())
        return state.Invalid(BlockValidationResult::CONSENSUS, "bad-cb-missing");

    for (size_t i = 1; i < block.vtx.size(); i++)
        if (block.vtx[i]->IsCoinBase())
            return state.Invalid(BlockValidationResult::CONSENSUS, "bad-cb-multiple");

    if (GetBlockWeight(block) > MAX_BLOCK_WEIGHT)
        return state.Invalid(BlockValidationResult::CONSENSUS, "bad-blk-weight");
    return true;
}`,
    simplifiedCode: `// src/crypto/consensus.ts
const merkle = computeBlockMerkleRoot(txids);
if (merkle.mutated || duplicateTxidInBlock) {
  return fail('CheckBlock', 'bad-txns-duplicate');
}
if (!hasCoinbaseFirst || hasExtraCoinbase) {
  return fail('CheckBlock', !hasCoinbaseFirst ? 'bad-cb-missing' : 'bad-cb-multiple');
}
if (blockWeight > MAX_BLOCK_WEIGHT) {
  return fail('CheckBlock', 'bad-blk-weight');
}`,
    originalSummary:
      'Pengecekan bebas konteks bisa di-cache (fChecked) agar node tidak perlu mengulanginya saat terjadi fork atau pemutaran ulang blok.',
    simplifiedSummary:
      'Versi TypeScript memisahkan hasil setiap cek menjadi langkah-langkah yang dapat langsung diuji satu per satu di simulator.',
  },
  {
    id: 'connect-block',
    title: 'Verifikasi UTXO, Maturitas & Batas Imbalan (ConnectBlock)',
    plainGuide:
      'Penjelasan sederhana: Pada tahap ConnectBlock(), node mengonsumsi setiap input dari UTXO set (CCoinsViewCache), memastikan UTXO coinbase berusia minimal 100 blok, lalu memverifikasi agar output coinbase tidak melebihi subsidi halving ditambah seluruh fee transaksi di blok tersebut.',
    filePath: 'src/validation.cpp',
    functionName: 'Chainstate::ConnectBlock',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/validation.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CAmount nFees = 0;
for (size_t i = 0; i < block.vtx.size(); i++) {
    if (!tx.IsCoinBase()) {
        CAmount txfee = 0;
        if (!Consensus::CheckTxInputs(tx, state, view, pindex->nHeight, txfee)) {
            return error("%s: CheckTxInputs failed", __func__);
        }
        nFees += txfee;
    }
}

CAmount blockReward = nFees + GetBlockSubsidy(pindex->nHeight, chainparams.GetConsensus());
if (block.vtx[0]->GetValueOut() > blockReward) {
    return state.Invalid(BlockValidationResult::CONSENSUS, "bad-cb-amount");
}`,
    simplifiedCode: `// src/crypto/consensus.ts
const subsidy = Number(getBlockSubsidy(input.height).subsidySat);
const totalFeesSat = Math.max(0, input.totalInputsSat - input.totalRegularOutputsSat);
const maxAllowedCoinbaseSat = subsidy + totalFeesSat;

if (input.spendsCoinbaseUtxo && input.oldestSpentCoinbaseAge < 100) {
  return fail('ConnectBlock', 'bad-txns-premature-spend-of-coinbase');
}
if (input.coinbaseClaimSat > maxAllowedCoinbaseSat) {
  return fail('ConnectBlock', 'bad-cb-amount');
}`,
    originalSummary:
      'Aturan bad-cb-amount menjamin tidak ada seorang pun yang bisa mencetak satoshi melebihi jadwal emisi 21 juta koin, bahkan jika mayoritas penambang bersekongkol.',
    simplifiedSummary:
      'Fungsi validateBlockConsensus() menghitung tepat subsidi era blok dan total fee transaksi untuk menangkap kelebihan klaim sekecil 1 satoshi.',
  },
  {
    id: 'get-block-proof',
    title: 'Menghitung Kerja Blok & Memilih Rantai Terbaik (GetBlockProof)',
    plainGuide:
      'Penjelasan sederhana: Bitcoin Core menghitung jumlah rata-rata hash yang dibutuhkan sebuah blok melalui rumus 2^256 / (target + 1), lalu menjumlahkannya sepanjang rantai menjadi nChainWork. Cabang mana pun yang memiliki nChainWork terbesar dipilih oleh ActivateBestChain().',
    filePath: 'src/chain.cpp',
    functionName: 'GetBlockProof',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/chain.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `arith_uint256 GetBlockProof(const CBlockIndex& block)
{
    arith_uint256 bnTarget;
    bool fNegative;
    bool fOverflow;
    bnTarget.SetCompact(block.nBits, &fNegative, &fOverflow);
    if (fNegative || fOverflow || bnTarget == 0)
        return 0;
    // Hitung 2**256 / (bnTarget+1) secara aman dalam 256-bit: (~bnTarget / (bnTarget + 1)) + 1
    return (~bnTarget / (bnTarget + 1)) + 1;
}`,
    simplifiedCode: `// src/crypto/consensus.ts
export function getBlockProof(nBits: number): bigint {
  const decoded = compactBitsToTarget(nBits);
  if (!decoded.valid || decoded.target <= 0n) return 0n;
  const twoPow256Minus1 = (1n << 256n) - 1n;
  const inverted = twoPow256Minus1 - decoded.target;
  return inverted / (decoded.target + 1n) + 1n;
}`,
    originalSummary:
      'Trik aljabar (~target / (target + 1)) + 1 menghindari kebutuhan tipe data 257-bit di C++ karena 2^256 tidak muat di uint256.',
    simplifiedSummary:
      'Kode TypeScript menerapkan identitas aljabar yang identik sehingga nilai nChainWork cabang fork sama dengan rumus GetBlockProof Bitcoin Core untuk input yang sama.',
  },
];

export interface QuizQuestionM10 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE10_QUIZ: QuizQuestionM10[] = [
  {
    id: 'm10-q1',
    question:
      'Mengapa full node Bitcoin Core memeriksa CheckBlock() (weight, Merkle root, coinbase pertama) terlebih dahulu sebelum memanggil ConnectBlock()?',
    options: [
      'Karena CheckBlock bebas konteks dan murah secara komputasi, sehingga blok cacat bisa langsung dibuang sebelum menyentuh database UTXO dan memverifikasi ribuan tanda tangan',
      'Karena CheckBlock membutuhkan koneksi ke server pusat untuk menanyakan saldo UTXO',
      'Karena ConnectBlock hanya berjalan di dompet SPV saja, bukan di full node',
      'Karena CheckBlock bertugas menentukan biaya fee transaksi di mempool',
    ],
    correctIndex: 0,
    explanation:
      'CheckBlock() bersifat context-free (tidak perlu riwayat rantai maupun UTXO set) sehingga sangat murah dijalankan untuk menyaring blok palsu atau spam sebelum node melakukan validasi berat di ContextualCheckBlock() dan ConnectBlock().',
  },
  {
    id: 'm10-q2',
    question:
      'Saat terjadi fork sementara antara Cabang A (3 blok dengan difficulty 1) dan Cabang B (2 blok dengan difficulty 2), cabang mana yang dipilih ActivateBestChain() sebagai rantai aktif?',
    options: [
      'Cabang A karena memiliki 3 blok lebih banyak daripada Cabang B',
      'Cabang B karena total akumulasi nChainWork-nya lebih besar (2 × 2 = 4 unit kerja > 3 × 1 = 3 unit kerja)',
      'Node membagi blok menjadi dua cabang permanen dan menerima keduanya',
      'Cabang yang memiliki ukuran byte paling besar',
    ],
    correctIndex: 1,
    explanation:
      'Bitcoin Core memilih rantai berdasarkan akumulasi total Proof-of-Work (nChainWork) dari GetBlockProof(), bukan berdasarkan jumlah tinggi blok. Cabang B menang dan memicu reorg meski jumlah bloknya lebih sedikit.',
  },
  {
    id: 'm10-q3',
    question:
      'Sebuah transaksi sah membayar fee 0 sat/vB sehingga ditolak oleh mempool node lokal Anda (minRelayTxFee). Apa yang dilakukan full node Anda jika seorang penambang tetap memasukkan transaksi itu ke dalam blok sah?',
    options: [
      'Full node Anda menolak seluruh blok dengan kode bad-txns-fee-low',
      'Full node Anda menghapus transaksi itu saja lalu tetap menyimpan sisa bloknya',
      'Full node Anda tetap menerima seluruh blok tersebut karena biaya minimal mempool adalah aturan kebijakan lokal (policy), bukan aturan konsensus',
      'Full node Anda langsung melakukan reorg mundur 100 blok',
    ],
    correctIndex: 2,
    explanation:
      'Batas minRelayTxFee, dust threshold, dan standar skrip IsStandardTx() hanyalah aturan kebijakan mempool (policy) untuk mencegah spam relay P2P. Aturan konsensus hanya mensyaratkan total input >= total output.',
  },
];
