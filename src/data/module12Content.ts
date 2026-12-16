export interface CodeExampleM12 {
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

export const MODULE12_CODE_EXAMPLES: CodeExampleM12[] = [
  {
    id: 'bolt3-tolocal',
    title: 'Skrip Pembayaran Asimetris to_local & LN-Penalty (BOLT #3)',
    plainGuide:
      'Penjelasan sederhana: Output pihak yang menyiarkan Commitment sendiri memakai skrip Bitcoin bercabang dua: lawan bisa langsung mengambil semua dana dengan revocationpubkey, sedangkan penyiar sendiri dipaksa menunggu to_self_delay blok lewat OP_CHECKSEQUENCEVERIFY.',
    filePath: 'BOLT #3 (Script)',
    functionName: 'to_local Witness Script',
    githubUrl: 'https://github.com/lightning/bolts/blob/master/03-transactions.md',
    languageNote: 'Bitcoin Script (BOLT #3)',
    originalCode: `OP_IF
    # Jalur hukuman instan jika state lama disiarkan (LN-Penalty)
    <revocationpubkey>
OP_ELSE
    # Jalur normal: penyiar wajib tunggu jeda relatif CSV
    <to_self_delay>
    OP_CHECKSEQUENCEVERIFY
    OP_DROP
    <local_delayedpubkey>
OP_ENDIF
OP_CHECKSIG`,
    simplifiedCode: `// src/crypto/lightning.ts
if (broadcasted.commitmentIndex < latest.commitmentIndex) {
  // Lawan / Watchtower memegang revocationKey untuk state lama ini
  return {
    penaltyTriggered: true,
    sweepableSat: broadcasted.toLocalSatOf(cheater), // hanya output revocable cheater
    honestParty: cheater === 'Alice' ? 'Bob' : 'Alice',
  };
}`,
    originalSummary:
      'Skrip Bitcoin Script murni (Modul 05) ini dieksekusi oleh full node Layer 1 hanya ketika terjadi perselisihan (unilateral force close).',
    simplifiedSummary:
      'Fungsi evaluateChannelBreach() mensimulasikan pengecekan nomor state dan menghitung output revocable milik penyiar yang dapat disapu pihak jujur dari commitment yang disiarkan — bukan otomatis seluruh saldo kanal.',
  },
  {
    id: 'bolt3-htlc',
    title: 'Kontrak HTLC Multi-Hop Berbasis SHA-256 & CLTV (BOLT #3)',
    plainGuide:
      'Penjelasan sederhana: Setiap hop pada jalur Alice -> Bob -> Carol -> Dave mengunci uang di Bitcoin Script dengan dua kondisi: penerima membuka angka rahasia R (SHA256(R) == payment_hash), atau pengirim mengambil ulang dana setelah blok cltv_expiry terlewati.',
    filePath: 'BOLT #3 (HTLC)',
    functionName: 'Offered HTLC Output Script',
    githubUrl: 'https://github.com/lightning/bolts/blob/master/03-transactions.md',
    languageNote: 'Bitcoin Script (BOLT #3)',
    originalCode: `# Jika penerima mengetahui preimage R:
OP_DUP OP_HASH160 <RIPEMD160(payment_hash)> OP_EQUAL
OP_IF
    OP_CHECKSIG   # Klaim dengan preimage + sig penerima
OP_ELSE
    # Jika lewat blok batas waktu, pengirim refund lewat CLTV
    <cltv_expiry> OP_CHECKLOCKTIMEVERIFY OP_DROP
    OP_CHECKSIG
OP_ENDIF`,
    simplifiedCode: `// src/crypto/lightning.ts
const preimageBytes = sha256(utf8ToBytes(\`preimage:\${preimageSeed}\`));
const paymentHashBytes = sha256(preimageBytes);

// CLTV mengecil dari pengirim ke penerima agar hop perantara aman
const cltv3 = currentBlockHeight + 40; // Carol -> Dave
const cltv2 = cltv3 + 44;              // Bob -> Carol
const cltv1 = cltv2 + 60;              // Alice -> Bob`,
    originalSummary:
      'Kombinasi OP_SHA256 / OP_HASH160 dan OP_CHECKLOCKTIMEVERIFY menjamin pembayaran multi-hop bersifat atomik (berhasil semua atau batal semua).',
    simplifiedSummary:
      'Fungsi buildMultiHopHtlcRoute() menghitung SHA-256 preimage asli dan menyusun tangga CLTV bertingkat per hop.',
  },
  {
    id: 'l2-amortization',
    title: 'Amortisasi Ruang Blok Layer 1 via 1 Siklus Channel + Taproot Close',
    plainGuide:
      'Penjelasan sederhana: Ribuan transaksi harian cukup membutuhkan 1 transaksi Funding saat buka dan 1 transaksi Cooperative Close saat tutup. Jika memakai Simple Taproot Channel (MuSig2), penutupan kooperatif terlihat persis seperti transaksi single-sig bc1p biasa (~111 vB).',
    filePath: 'BOLT #2 & Taproot',
    functionName: 'Channel Lifecycle vBytes',
    githubUrl: 'https://github.com/lightning/bolts/blob/master/02-peer-protocol.md',
    languageNote: 'Bitcoin Core / BIP 141 & 341',
    originalCode: `// Layer 1 murni: N transaksi × ~141 vB (P2WPKH 1-in 2-out)
// Layer 2 Lightning: 154 vB (Funding P2WSH) + 138 vB (Close P2WSH)
// Simple Taproot Channel (MuSig2): ~111 vB key-path close (BIP 340/341)`,
    simplifiedCode: `// src/crypto/lightning.ts
const onchainAllVbytes = n * 141;
const closeVb = useTaprootClose ? 111 : 138;
const l2LifecycleVbytes = 154 + closeVb;
const vbytesSavedPercent = ((onchainAllVbytes - l2LifecycleVbytes) / onchainAllVbytes) * 100;`,
    originalSummary:
      'Penutupan kooperatif Simple Taproot Channel menggunakan tanda tangan agregat MuSig2 64-byte sehingga menyatu sempurna dengan transaksi Taproot reguler.',
    simplifiedSummary:
      'Simulator menghitung penghematan vByte dan biaya satoshi per pembayaran berdasarkan jumlah update off-chain dan fee rate L1.',
  },
];

export interface QuizQuestionM12 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE12_QUIZ: QuizQuestionM12[] = [
  {
    id: 'm12-q1',
    question:
      'Apa yang terjadi jika Bob nekat menyiarkan Commitment Transaction lama (#3) ke blockchain Layer 1 padahal ia dan Alice sudah menyepakati Commitment #10?',
    options: [
      'Bob berhasil mencuri sisa saldo lama miliknya karena blok L1 tidak tahu urutan state off-chain',
      'Karena Commitment #3 milik Bob memiliki jeda to_self_delay (CSV) pada to_local Bob dan Alice memegang revocation key-nya, Alice/Watchtower dapat segera menyapu to_local Bob dari commitment #3 itu (LN-Penalty); bagian Alice sendiri tetap milik Alice',
      'Full node Layer 1 otomatis membatalkan kedua kanal dan membakar satoshi-nya',
      'Alice harus membayar denda kepada penambang sebesar 10%',
    ],
    correctIndex: 1,
    explanation:
      'Mekanisme LN-Penalty (BOLT #3): output to_local penyiar tertunda OP_CHECKSEQUENCEVERIFY (to_self_delay), tetapi cabang revocation dapat dibelanjakan segera oleh pihak lawan yang memegang revocation key. Jumlah yang direbut adalah output revocable milik penyiar pada commitment yang dicabut itu; to_remote milik pihak jujur memang sudah miliknya.',
  },
  {
    id: 'm12-q2',
    question:
      'Pada pembayaran HTLC multi-hop Alice -> Bob -> Carol -> Dave, mengapa batas waktu blok (CLTV expiry) harus menurun dari Alice->Bob menuju Carol->Dave?',
    options: [
      'Agar node perantara (Bob dan Carol) memiliki cukup jeda blok (cltv_expiry_delta) untuk mengklaim balik dananya dengan preimage R setelah penerus berikutnya membocorkan R',
      'Agar Alice mendapat potongan fee dari penambang',
      'Karena Bitcoin Script melarang angka CLTV lebih besar dari tinggi blok saat ini',
      'Agar seluruh hop kedaluwarsa di detik yang sama sehingga hemat ruang blok',
    ],
    correctIndex: 0,
    explanation:
      'Jika Carol->Dave habis pada blok H+40 dan Bob->Carol pada blok H+84, saat Dave membocorkan R di blok H+39, Carol punya selisih 44 blok untuk mengklaim dananya dari Bob sebelum kontrak Bob->Carol kedaluwarsa.',
  },
  {
    id: 'm12-q3',
    question:
      'Mengapa Lightning Network tidak menciptakan koin baru atau mengorbankan keamanan desentralisasi Layer 1 Bitcoin?',
    options: [
      'Karena Lightning memakai validator Proof-of-Stake terpisah dengan token LN-BTC',
      'Karena saldo di kanal adalah UTXO multisig 2-of-2 Bitcoin asli, dan setiap perselisihan atau penutupan kanal tetap dieksekusi serta diselesaikan oleh Bitcoin Script di Layer 1',
      'Karena seluruh transaksi Lightning disimpan di server terpusat Lightning Labs',
      'Karena Lightning menaikkan batas ukuran blok L1 menjadi 100 MB',
    ],
    correctIndex: 1,
    explanation:
      'Semua dana Lightning terkunci pada UTXO Bitcoin asli di Layer 1. Node penuh Bitcoin Core tidak perlu mencatat jutaan pembayaran kopi harian, namun tetap menjadi pengadilan penyelesaian akhir jika ada pihak yang tidak kooperatif.',
  },
];
