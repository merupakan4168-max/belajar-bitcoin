import { buildPracticeTransaction, PracticeUtxo } from '../crypto/tx';

export interface RawTxPreset {
  id: string;
  label: string;
  shortDesc: string;
  rawHex: string;
  explanation: string;
}

const GENESIS_MSG_HEX = Array.from(
  new TextEncoder().encode('The Times 03/Jan/2009 Chancellor on brink of second bailout for banks')
)
  .map((b) => b.toString(16).padStart(2, '0'))
  .join('');

export const GENESIS_COINBASE_HEX =
  '0100000001' +
  '00'.repeat(32) +
  'ffffffff4d04ffff001d010445' +
  GENESIS_MSG_HEX +
  'ffffffff0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000';

export const BIP143_VECTOR_HEX =
  '0100000002fff7f7881a8099afa6940d42d1e7f6362bec38171ea3edf433541db4e4ad969f0000000000eeffffffef51e1b804cc89d182d279655c3aa89e815b1b309fe287d9b2b55d57b90ec68a0100000000ffffffff02202cb206000000001976a9148280b37df378db99f66f85c95a783a76ac7a6d5988ac9093510d000000001976a9143bde42dbee7e4dbe6a21b2d50ce2f0167faa815988ac11000000';

export const MODULE4_PRACTICE_UTXOS: PracticeUtxo[] = [
  {
    id: 'utxo-1',
    label: 'Uang Kertas Digital A · 0.50000000 BTC',
    txid: '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
    vout: 0,
    amountSat: 50_000_000n,
    type: 'P2WPKH',
    address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
  },
  {
    id: 'utxo-2',
    label: 'Uang Kertas Digital B · 0.25000000 BTC',
    txid: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
    vout: 1,
    amountSat: 25_000_000n,
    type: 'P2WPKH',
    address: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
  },
  {
    id: 'utxo-3',
    label: 'Uang Kertas Digital C · 0.12000000 BTC (Legacy)',
    txid: 'fff7f7881a8099afa6940d42d1e7f6362bec38171ea3edf433541db4e4ad969f',
    vout: 0,
    amountSat: 12_000_000n,
    type: 'P2PKH',
    address: '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH',
  },
];

const SAMPLE_SEGWIT_HEX =
  buildPracticeTransaction({
    selectedUtxos: [MODULE4_PRACTICE_UTXOS[0]],
    recipientAddress: 'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5',
    sendSat: 15_000_000n,
    feeSat: 1_500n,
    changeAddress: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    version: 2,
    locktime: 0,
    enableRbf: true,
    includeSampleWitness: true,
  }).parsed?.rawHex ?? '';

export const MODULE4_RAW_PRESETS: RawTxPreset[] = [
  {
    id: 'segwit-sample',
    label: 'Transaksi SegWit Modern (Marker 00 01)',
    shortDesc: '1 Input SegWit → 2 Output (Penerima Taproot + Kembalian), lengkap dengan Witness',
    rawHex: SAMPLE_SEGWIT_HEX,
    explanation:
      'Contoh struktur transaksi SegWit modern (BIP 144). Perhatikan byte 00 01 tepat setelah nVersion: data scriptSig di input dibiarkan kosong (00), sedangkan data saksi dipisah ke belakang sebelum nLockTime.',
  },
  {
    id: 'genesis-coinbase',
    label: 'Transaksi Coinbase Blok Genesis #0 (2009)',
    shortDesc: 'TXID 4a5e1e...a33b · Transaksi pertama Bitcoin (204 byte)',
    rawHex: GENESIS_COINBASE_HEX,
    explanation:
      'Data mentah asli transaksi pertama di Blok Genesis (3 Januari 2009) berhadiah 50 BTC. Prev TXID seluruhnya 00...00 dan scriptSig-nya menyimpan pesan koran The Times dalam format ASCII.',
  },
  {
    id: 'bip143-vector',
    label: 'Vektor Uji Resmi BIP 143 (2 Input → 2 Output)',
    shortDesc: 'Transaksi 2-input 2-output dari dokumen spesifikasi BIP 143',
    rawHex: BIP143_VECTOR_HEX,
    explanation:
      'Vektor uji resmi BIP 143 (tanpa witness) yang memperlihatkan bagaimana 2 input lama digabung untuk mengirim 2 output P2PKH dengan nLockTime = 17.',
  },
];

export interface CodeExampleM4 {
  id: string;
  title: string;
  plainGuide: string;
  filePath: string;
  functionName: string;
  githubUrl: string;
  languageNote: string;
  originalCode: string;
  originalSummary: string;
  simplifiedCode: string;
  simplifiedSummary: string;
}

export const MODULE4_CODE_EXAMPLES: CodeExampleM4[] = [
  {
    id: 'tx-primitives-h',
    title: 'Struktur Dasar Input (CTxIn) & Output (CTxOut)',
    plainGuide:
      'Di Bitcoin Core, transaksi hanyalah gabungan dari daftar koin yang dipakai (vin) dan daftar koin baru yang diciptakan (vout).',
    filePath: 'src/primitives/transaction.h',
    functionName: 'COutPoint, CTxIn, CTxOut',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `class COutPoint {
public:
    Txid hash;      // 32-byte TXID transaksi asal
    uint32_t n;     // Indeks output (0, 1, 2, ...)
};

class CTxIn {
public:
    COutPoint prevout;
    CScript scriptSig;
    uint32_t nSequence;
    CScriptWitness scriptWitness; // Tidak masuk hash TXID
};

class CTxOut {
public:
    CAmount nValue;        // Nilai dalam satoshi (int64)
    CScript scriptPubKey;  // Aturan pengunci koin baru
};`,
    originalSummary:
      'Ringkasan deklarasi inti di src/primitives/transaction.h: perhatikan bahwa input selalu menunjuk COutPoint (TXID + nomor indeks output lama), sedangkan output menyimpan nilai satoshi dan skrip pengunci.',
    simplifiedCode: `// Versi ringkas susunan data transaksi (TypeScript)
interface TxInput {
  prevTxid: string;    // 32 byte (disimpan Little-Endian)
  voutIndex: number;   // 4 byte (mulai dari 0)
  scriptSig: Uint8Array;
  sequence: number;    // 4 byte (RBF / Timelock)
}

interface TxOutput {
  valueSatoshis: bigint; // 8 byte (1 BTC = 100.000.000 satoshi)
  scriptPubKey: Uint8Array;
}`,
    simplifiedSummary:
      'Tidak ada field "saldo akun" atau "alamat pengirim" di dalam struktur input/output. Yang ada hanyalah penunjuk ke UTXO lama dan penciptaan UTXO baru.',
  },
  {
    id: 'serialize-tx-h',
    title: 'Mengubah Objek Transaksi Menjadi Aliran Byte (SerializeTransaction)',
    plainGuide:
      'Fungsi ini menyusun urutan byte secara ketat—termasuk menyisipkan marker 0x00 dan flag 0x01 jika transaksi memakai SegWit.',
    filePath: 'src/primitives/transaction.h',
    functionName: 'SerializeTransaction',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `template<typename Stream, typename TxType>
inline void SerializeTransaction(const TxType& tx, Stream& s, const TransactionSerParams& params) {
    const bool fAllowWitness = params.allow_witness;

    s << tx.version;
    unsigned char flags = 0;
    if (fAllowWitness && tx.HasWitness()) {
        flags |= 1;
    }
    if (flags) {
        /* Use extended format in case witnesses are to be serialized. */
        std::vector<CTxIn> vinDummy;
        s << vinDummy; // menulis 0x00 (marker)
        s << flags;    // menulis 0x01 (flag)
    }
    s << tx.vin;
    s << tx.vout;
    if (flags & 1) {
        for (size_t i = 0; i < tx.vin.size(); i++) {
            s << tx.vin[i].scriptWitness.stack;
        }
    }
    s << tx.nLockTime;
}`,
    originalSummary:
      'Perhatikan trik cerdas BIP 144 di Bitcoin Core: vinDummy kosong menulis 0x00 (mustahil jadi jumlah input valid) diikuti flags 0x01 agar node lama langsung sadar itu format SegWit.',
    simplifiedCode: `// Urutan byte transaksi (Wire Format BIP 144)
chunks.push(writeUint32LE(tx.version));      // 4 byte
if (isSegwit) {
  chunks.push(0x00, 0x01);                   // Marker & Flag
}
chunks.push(writeCompactSize(tx.inputs.length), ...tx.inputs);
chunks.push(writeCompactSize(tx.outputs.length), ...tx.outputs);
if (isSegwit) {
  chunks.push(...tx.witnessStacks);          // Saksi di belakang
}
chunks.push(writeUint32LE(tx.locktime));     // 4 byte`,
    simplifiedSummary:
      'TXID dihitung dari versi tanpa marker/flag/witness, sedangkan WTXID dihitung dari seluruh byte lengkap termasuk witness.',
  },
  {
    id: 'coins-h',
    title: 'Bagaimana Node Menyimpan Koin yang Belum Dibelanjakan (Coin / UTXO)',
    plainGuide:
      'Node Bitcoin tidak memindai seluruh riwayat blok dari 2009 setiap kali memvalidasi transaksi—ia menyimpan daftar UTXO aktif di memori dan Chainstate.',
    filePath: 'src/coins.h',
    functionName: 'class Coin',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/coins.h',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `class Coin
{
public:
    //! unspent transaction output
    CTxOut out;

    //! whether containing transaction was a coinbase
    unsigned int fCoinBase : 1;

    //! at which height this containing transaction was included in the active block chain
    uint32_t nHeight : 31;

    bool IsSpent() const { return out.IsNull(); }
};`,
    originalSummary:
      'Di src/coins.h, setiap UTXO yang belum dibelanjakan disimpan sebagai objek Coin berisi CTxOut (nilai + scriptPubKey), tinggi blok (31 bit), dan penanda coinbase (1 bit) agar cek koin ganda secepat kilat.',
    simplifiedCode: `// Representasi Database UTXO (Chainstate)
// Kunci database = (txid, indeks_vout)
const utxoSet = new Map<string, {
  valueSatoshis: bigint;
  scriptPubKey: Uint8Array;
  blockHeight: number;
  isCoinbase: boolean;
}>();

// Saat transaksi valid masuk blok:
// 1. Hapus seluruh UTXO di input (Coin.IsSpent() = true)
// 2. Masukkan seluruh output baru ke utxoSet`,
    simplifiedSummary:
      'Jika seorang penipu mencoba membelanjakan (txid, vout) yang sama dua kali, transaksi kedua langsung gagal karena UTXO tersebut sudah terhapus dari UTXO Set.',
  },
];

export interface QuizQuestionM4 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE4_QUIZ: QuizQuestionM4[] = [
  {
    id: 'm4-q1',
    question:
      'Jika Anda memiliki 1 UTXO bernilai 0,5 BTC lalu ingin membayar 0,15 BTC kepada teman dengan biaya penambang 0,000015 BTC, apa yang terjadi pada sisa 0,349985 BTC tersebut?',
    options: [
      'Otomatis dipotong sebagian dan sisanya tetap berada di UTXO lama bernilai 0,5 BTC.',
      'UTXO 0,5 BTC dihancurkan seluruhnya, lalu transaksi menciptakan 2 output baru: 0,15 BTC untuk teman dan 0,349985 BTC sebagai output kembalian (change) ke alamat milik Anda.',
      'Sisa 0,349985 BTC otomatis hangus dan dikembalikan ke suplai jaringan.',
      'Bitcoin tidak memiliki sistem kembalian karena hanya mengirim angka bulat.',
    ],
    correctIndex: 1,
    explanation:
      'Tepat! UTXO bersifat utuh (tidak bisa dipotong separuh). Anda harus menghabiskan seluruh UTXO 0,5 BTC sebagai input, lalu mengirim sisa dananya ke alamat kembalian (change output) milik Anda sendiri—sisanya yang tidak dialokasikan ke output otomatis menjadi fee penambang.',
  },
  {
    id: 'm4-q2',
    question:
      'Di dalam byte transaksi mentah, bagaimana cara cepat mengenali apakah sebuah transaksi menggunakan format SegWit (BIP 144) tepat setelah membaca 4 byte nVersion?',
    options: [
      'Byte kelima selalu bernilai 0xff.',
      'Dua byte setelah nVersion adalah marker 0x00 diikuti flag 0x01.',
      'Nilai nLockTime selalu lebih besar dari 500.000.000.',
      'Jumlah output selalu lebih dari 2.',
    ],
    correctIndex: 1,
    explanation:
      'Benar! Pada transaksi biasa, byte setelah nVersion adalah jumlah input (vin_count >= 1). Jadi pasangan byte 0x00 0x01 mustahil berarti 0 input—itulah penanda resmi format SegWit.',
  },
  {
    id: 'm4-q3',
    question:
      'Bagaimana cara menghitung biaya transaksi (miner fee) yang tertulis di dalam data byte transaksi mentah Bitcoin?',
    options: [
      'Ada field khusus bernama nFee (8 byte) di bagian paling akhir setelah nLockTime.',
      'Biaya transaksi tidak ditulis secara eksplisit sebagai field; nilainya adalah selisih (Total Nilai Semua Input − Total Nilai Semua Output).',
      'Penambang membaca persentase fee dari 4 byte nVersion.',
      'Biaya transaksi selalu bernilai tetap 1.000 satoshi per transaksi.',
    ],
    correctIndex: 1,
    explanation:
      'Betul sekali! Tidak ada field fee di transaksi Bitcoin. Penambang menjumlahkan seluruh nilai UTXO di input (diambil dari Chainstate) lalu menguranginya dengan total satoshi di output. Selisihnya itulah hadiah fee bagi penambang.',
  },
];
