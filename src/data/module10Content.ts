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
      'Penjelasan sederhana: Sebelum menyentuh konteks rantai maupun UTXO, Bitcoin Core v28.0 memeriksa integritas blok secara mandiri: kecocokan akar Merkle & anti-mutasi CVE-2012-2459, ukuran pra-witness (TX_NO_WITNESS * 4 <= 4.000.000 WU), coinbase tunggal di vtx[0], validitas dasar tiap tx, serta legacy SigOps * 4 <= 80.000. Bobot blok penuh GetBlockWeight() baru dicek di ContextualCheckBlock setelah witness commitment terverifikasi.',
    filePath: 'src/validation.cpp',
    functionName: 'CheckBlock',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/v28.0/src/validation.cpp#L3999',
    languageNote: 'C++ (Bitcoin Core v28.0)',
    originalCode: `bool CheckBlock(const CBlock& block, BlockValidationState& state,
                const Consensus::Params& consensusParams, bool fCheckPOW, bool fCheckMerkleRoot)
{
    if (block.fChecked) return true;
    if (!CheckBlockHeader(block, state, consensusParams, fCheckPOW)) return false;
    if (fCheckMerkleRoot && !CheckMerkleRoot(block, state)) return false;

    // Ukuran dasar pra-witness (bukan GetBlockWeight penuh)
    if (block.vtx.empty() ||
        block.vtx.size() * WITNESS_SCALE_FACTOR > MAX_BLOCK_WEIGHT ||
        ::GetSerializeSize(TX_NO_WITNESS(block)) * WITNESS_SCALE_FACTOR > MAX_BLOCK_WEIGHT)
        return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-blk-length", "size limits failed");

    if (block.vtx.empty() || !block.vtx[0]->IsCoinBase())
        return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-cb-missing", "first tx is not coinbase");
    for (unsigned int i = 1; i < block.vtx.size(); i++)
        if (block.vtx[i]->IsCoinBase())
            return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-cb-multiple", "more than one coinbase");

    unsigned int nSigOps = 0;
    for (const auto& tx : block.vtx) nSigOps += GetLegacySigOpCount(*tx);
    if (nSigOps * WITNESS_SCALE_FACTOR > MAX_BLOCK_SIGOPS_COST)
        return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-blk-sigops", "out-of-bounds SigOpCount");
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
      'CheckBlock hanya memeriksa ukuran tanpa witness (bad-blk-length) dan legacy SigOps; bobot penuh GetBlockWeight() (bad-blk-weight) berada di ContextualCheckBlock() dan SigOps Cost penuh berada di ConnectBlock().',
    simplifiedSummary:
      'Versi TypeScript memisahkan hasil cek menjadi daftar langkah untuk simulator edukatif; di modul panel Peta Gerbang, cek weight dan sigops dipetakan ke gerbang Core v28.0 yang sesuai.',
  },
  {
    id: 'connect-block',
    title: 'Verifikasi UTXO, BIP 68, SigOps Cost & Batas Imbalan (ConnectBlock)',
    plainGuide:
      'Penjelasan sederhana: Di dalam loop ConnectBlock() (mulai coinbase i=0), node menjalankan CheckTxInputs, BIP 68 SequenceLocks, SigOps Cost penuh (<= 80.000), CheckInputScripts (eksekusi sinkron langsung bila CCheckQueue::HasThreads() false / pvChecks nullptr, atau masukkan ke vChecks untuk CCheckQueue bila HasThreads() true), dan UpdateCoins pada CCoinsViewCache sementara. Baru setelah loop selesai, node mengecek batas coinbase (bad-cb-amount), menunggu control.Wait(), lalu menulis undo data via WriteUndoDataForBlock() sebelum ConnectTip() me-flush cache.',
    filePath: 'src/validation.cpp',
    functionName: 'Chainstate::ConnectBlock',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/v28.0/src/validation.cpp#L2406',
    languageNote: 'C++ (Bitcoin Core v28.0)',
    originalCode: `CAmount nFees = 0;
int64_t nSigOpsCost = 0;
for (size_t i = 0; i < block.vtx.size(); i++) {
    if (!tx.IsCoinBase()) {
        CAmount txfee = 0;
        if (!Consensus::CheckTxInputs(tx, tx_state, view, pindex->nHeight, txfee))
            return false; // UTXO hilang, maturitas < 100, atau output > input
        nFees += txfee;
        if (!SequenceLocks(tx, nLockTimeFlags, prevheights, *pindex))
            return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-txns-nonfinal");
    }
    nSigOpsCost += GetTransactionSigOpCost(tx, view, flags);
    if (nSigOpsCost > MAX_BLOCK_SIGOPS_COST)
        return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-blk-sigops");
    if (!tx.IsCoinBase()) {
        std::vector<CScriptCheck> vChecks;
        if (fScriptChecks && !CheckInputScripts(tx, tx_state, view, flags, fCacheResults, fCacheResults, txsdata[i], m_chainman.m_validation_cache, parallel_script_checks ? &vChecks : nullptr))
            return false; // Bila HasThreads() false (pvChecks == nullptr), gagal sinkron sebelum UpdateCoins; bila true, control.Add mengirim ke CCheckQueue untuk control.Wait()
        control.Add(std::move(vChecks));
    }
    UpdateCoins(tx, view, i == 0 ? undoDummy : blockundo.vtxundo.back(), pindex->nHeight);
}
CAmount blockReward = nFees + GetBlockSubsidy(pindex->nHeight, params.GetConsensus());
if (block.vtx[0]->GetValueOut() > blockReward)
    return state.Invalid(BlockValidationResult::BLOCK_CONSENSUS, "bad-cb-amount");
if (!control.Wait()) return false;
if (!m_blockman.WriteUndoDataForBlock(blockundo, state, *pindex)) return false;`,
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
      'Kondisi paralel di ConnectBlock ditentukan oleh parallel_script_checks = m_chainman.GetCheckQueue().HasThreads() (worker_threads_num > 0). Bila HasThreads() true, CheckInputScripts() mengisi vChecks dan control.Add(...) mengantrekannya sehingga UpdateCoins() tetap berjalan di dalam loop (termasuk coinbase i=0) sebelum bad-cb-amount dan control.Wait() selesai; bila HasThreads() false (pvChecks == nullptr), CheckInputScripts() gagal secara sinkron sebelum UpdateCoins(). Saat gagal, perubahan sementara CCoinsViewCache dibuang tanpa flush maupun undo; WriteUndoDataForBlock() baru ditulis setelah semua lolos untuk kebutuhan DisconnectBlock saat reorg.',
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
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/v28.0/src/chain.cpp',
    languageNote: 'C++ (Bitcoin Core v28.0)',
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
      'Mengapa full node Bitcoin Core memeriksa CheckBlock() (ukuran pra-witness, Merkle root, posisi coinbase pertama) lebih dahulu sebelum memanggil ConnectBlock()?',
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
