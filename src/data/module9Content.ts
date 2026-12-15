export interface CodeExampleM9 {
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

export const MODULE9_CODE_EXAMPLES: CodeExampleM9[] = [
  {
    id: 'check-pow',
    title: 'Memverifikasi Hash Blok terhadap Target nBits (CheckProofOfWork)',
    plainGuide:
      'Penjelasan sederhana: Node memverifikasi Proof-of-Work hanya dengan dua langkah cepat: bongkar field nBits 4-byte menjadi target 256-bit penuh lewat SetCompact(), pastikan target tidak negatif/overflow dan tidak melebihi powLimit, lalu cek apakah hash SHA-256d dari header 80-byte bernilai kurang dari atau sama dengan target tersebut.',
    filePath: 'src/pow.cpp',
    functionName: 'CheckProofOfWork',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/pow.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `bool CheckProofOfWork(uint256 hash, unsigned int nBits, const Consensus::Params& params)
{
    bool fNegative;
    bool fOverflow;
    arith_uint256 bnTarget;

    bnTarget.SetCompact(nBits, &fNegative, &fOverflow);

    // Pastikan target valid dan tidak melebihi batas minimum kesulitan jaringan
    if (fNegative || bnTarget == 0 || fOverflow || bnTarget > UintToArith256(params.powLimit))
        return false;

    // Inti PoW: angka hash blok harus <= target
    if (UintToArith256(hash) > bnTarget)
        return false;

    return true;
}`,
    simplifiedCode: `// src/crypto/pow.ts
const targetInfo = compactBitsToTarget(input.bits);
const hashRes = sha256d(serializedHeaderBytes80);
const blockHashBigInt = BigInt('0x' + hashRes.displayHexBigEndian);

const meetsTarget =
  targetInfo.valid &&
  targetInfo.target <= powLimit &&
  blockHashBigInt <= targetInfo.target;`,
    originalSummary:
      'Setiap full node di seluruh dunia menjalankan CheckProofOfWork pada setiap header yang datang; verifikasinya cuma butuh satu kali double-SHA256 walau penambangnya mungkin butuh triliunan percobaan.',
    simplifiedSummary:
      'Kode TypeScript memakai BigInt 256-bit untuk membandingkan langsung hash header 80-byte dengan target hasil SetCompact() yang sama persis dengan C++ Bitcoin Core.',
  },
  {
    id: 'retarget',
    title: 'Penyesuaian Kesulitan Setiap 2.016 Blok (CalculateNextWorkRequired)',
    plainGuide:
      'Penjelasan sederhana: Setiap 2.016 blok (seharusnya 1.209.600 detik / 2 minggu), Bitcoin Core membandingkan selisih timestamp blok terakhir dan blok pertama periode itu. Waktu aktual dijepit maksimal seperempat atau empat kali lipat (clamping 4×) agar difficulty tidak melonjak ekstrem, lalu target dikalikan rasio waktu aktual terhadap 2 minggu.',
    filePath: 'src/pow.cpp',
    functionName: 'CalculateNextWorkRequired',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/pow.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `unsigned int CalculateNextWorkRequired(const CBlockIndex* pindexLast,
                                       int64_t nFirstBlockTime,
                                       const Consensus::Params& params)
{
    int64_t nActualTimespan = pindexLast->GetBlockTime() - nFirstBlockTime;
    if (nActualTimespan < params.nPowTargetTimespan/4)
        nActualTimespan = params.nPowTargetTimespan/4;
    if (nActualTimespan > params.nPowTargetTimespan*4)
        nActualTimespan = params.nPowTargetTimespan*4;

    arith_uint256 bnNew;
    bnNew.SetCompact(pindexLast->nBits);
    bnNew *= nActualTimespan;
    bnNew /= params.nPowTargetTimespan;

    if (bnNew > UintToArith256(params.powLimit))
        bnNew = UintToArith256(params.powLimit);

    return bnNew.GetCompact();
}`,
    simplifiedCode: `// src/crypto/pow.ts
const minTimespan = Math.floor(POW_TARGET_TIMESPAN / 4); // 302.400 dtk
const maxTimespan = POW_TARGET_TIMESPAN * 4;           // 4.838.400 dtk
const clamped = Math.min(maxTimespan, Math.max(minTimespan, actualTimespanSec));

let newTarget = (oldTarget * BigInt(clamped)) / BigInt(POW_TARGET_TIMESPAN);
if (newTarget > powLimit) newTarget = powLimit;
return targetToCompactBits(newTarget);`,
    originalSummary:
      'Perhatikan urutan perkalian lalu pembagian bilangan bulat: bnNew *= nActualTimespan diikuti bnNew /= nPowTargetTimespan, serta pemotongan batas 4× demi kestabilan.',
    simplifiedSummary:
      'Simulator menggunakan konstanta POW_TARGET_TIMESPAN = 1.209.600 detik dan pembulatan GetCompact yang identik untuk memprediksi nBits periode berikutnya.',
  },
  {
    id: 'subsidy',
    title: 'Jadwal Halving & Penerbitan BTC Baru (GetBlockSubsidy)',
    plainGuide:
      'Penjelasan sederhana: Hadiah blok baru (subsidy) dimulai dari 50 BTC = 5.000.000.000 satoshi. Setiap 210.000 blok (~4 tahun), Bitcoin Core melakukan bit-shift ke kanan sebanyak jumlah halving (membagi dua dalam bilangan bulat). Setelah 64 kali halving, hasilnya 0 satoshi dan batas suplai ~21 juta BTC tercapai.',
    filePath: 'src/validation.cpp',
    functionName: 'GetBlockSubsidy',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/validation.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CAmount GetBlockSubsidy(int nHeight, const Consensus::Params& consensusParams)
{
    int halvings = nHeight / consensusParams.nSubsidyHalvingInterval;
    // Hindari undefined behavior saat bit-shift >= 64
    if (halvings >= 64)
        return 0;

    CAmount nSubsidy = 50 * COIN;
    // Subsidi dibagi dua setiap 210.000 blok
    nSubsidy >>= halvings;
    return nSubsidy;
}`,
    simplifiedCode: `// src/crypto/pow.ts
export function getBlockSubsidy(height: number): SubsidyInfo {
  const halvings = Math.floor(height / 210_000);
  const subsidySat = halvings >= 64 ? 0n : (50n * 100_000_000n) >> BigInt(halvings);
  return { height, halvings, subsidySat, subsidyBtc: formatBtc(subsidySat) };
}
// Blok 0: 50 BTC -> 210.000: 25 BTC -> 840.000: 3,125 BTC`,
    originalSummary:
      'Pembagian integer dengan operator geser bit (>>=) memastikan setiap satoshi dihitung presisi tanpa pecahan desimal; karena pembulatan ke bawah pada bit ke-33, total suplai berhenti tepat di 20.999.999,9769 BTC.',
    simplifiedSummary:
      'Fungsi BigInt di browser meniru pergeseran bit 64-bit yang sama persis untuk menghitung subsidi pada tinggi blok mana pun.',
  },
];

export interface QuizQuestionM9 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE9_QUIZ: QuizQuestionM9[] = [
  {
    id: 'm9-q1',
    question:
      'Data apa saja yang benar-benar di-hash dua kali (SHA-256d) oleh mesin penambang ASIC saat mencari nilai nonce yang sah?',
    options: [
      'Seluruh isi blok lengkap termasuk ribuan transaksi dan tanda tangan witness (hingga ~4 MB)',
      'Hanya Block Header berukuran tetap 80 byte (nVersion, hashPrevBlock, hashMerkleRoot, nTime, nBits, nNonce)',
      'Hanya transaksi coinbase dan daftar alamat penerima',
      'Hanya angka nNonce dan nBits saja tanpa hashMerkleRoot',
    ],
    correctIndex: 1,
    explanation:
      'Penambang hanya meng-hash CBlockHeader sepanjang tepat 80 byte (2 blok kompresi SHA-256). Ribuan transaksi di dalam blok sudah diringkas menjadi 32-byte hashMerkleRoot di dalam header tersebut, sehingga mengubah transaksi apa pun mengubah hashMerkleRoot.',
  },
  {
    id: 'm9-q2',
    question:
      'Dalam aturan CalculateNextWorkRequired Bitcoin Core, apa yang terjadi bila 2.016 blok berhasil ditambang sangat cepat hanya dalam waktu 2 hari (padahal targetnya 14 hari)?',
    options: [
      'Target langsung diperkecil 7× lipat agar kesulitan naik 700%',
      'Waktu aktual dipotong (clamped) ke batas minimal 3,5 hari (1/4 dari 14 hari), sehingga difficulty maksimal naik 4× lipat dalam satu retarget',
      'Jadwal halving dimajukan otomatis agar penambang tidak untung besar',
      'Bitcoin Core mengabaikan periode tersebut dan menunggu 2.016 blok lagi',
    ],
    correctIndex: 1,
    explanation:
      'Untuk menjaga stabilitas perubahan difficulty dan membatasi dampak manipulasi timestamp, src/pow.cpp menjepit nActualTimespan pada rentang [nPowTargetTimespan/4, nPowTargetTimespan*4] (302.400 sampai 4.838.400 detik). Artinya difficulty maksimal berubah 4× per periode.',
  },
  {
    id: 'm9-q3',
    question:
      'Pada tinggi blok 840.000 (era halving ke-4), berapakah subsidi BTC baru yang boleh dicetak penambang dalam transaksi coinbase menurut GetBlockSubsidy?',
    options: [
      '6,25 BTC per blok',
      '3,125 BTC per blok (ditambah total fee transaksi yang dimasukkan ke blok)',
      '1,5625 BTC per blok',
      '12,5 BTC per blok',
    ],
    correctIndex: 1,
    explanation:
      '840.000 ÷ 210.000 = 4 kali halving. 50 BTC >> 4 = 50 / 16 = 3,125 BTC (312.500.000 satoshi). Di luar subsidi koin baru ini, penambang juga berhak mengklaim seluruh biaya transaksi (fee) dalam blok tersebut.',
  },
];
