export interface KeyPreset {
  id: string;
  label: string;
  shortDesc: string;
  privateKeyHex: string;
  expectedCompressed?: string;
  expectedXOnly?: string;
  explanation: string;
}

export const MODULE2_PRESETS: KeyPreset[] = [
  {
    id: 'k1',
    label: 'Kunci Latihan k = 1 (Titik Awal G)',
    shortDesc: 'Vektor uji BIP 173 — menghasilkan titik awal kurva G sendiri',
    privateKeyHex: '0000000000000000000000000000000000000000000000000000000000000001',
    expectedCompressed: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
    explanation:
      'Jika kunci privat bernilai 1, maka kunci publiknya tepat berada di titik awal kurva (Generator G). Karena koordinat y-nya berakhir dengan angka genap (...d4b8), versi terkompresinya diawali byte 02.',
  },
  {
    id: 'k2',
    label: 'Kunci Latihan k = 2 (Titik 2G)',
    shortDesc: 'Penggandaan titik pertama (G + G) pada kurva secp256k1',
    privateKeyHex: '0000000000000000000000000000000000000000000000000000000000000002',
    expectedCompressed: '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5',
    explanation:
      'Menggandakan titik G menghasilkan titik 2G. Perhatikan bahwa angka kunci privat cuma naik dari 1 menjadi 2, tetapi koordinat x kunci publiknya melompat ke nilai acak baru (c6047f...).',
  },
  {
    id: 'k3',
    label: 'Vektor Uji BIP 340 (k = 3)',
    shortDesc: 'Vektor uji resmi Taproot/Schnorr #0 dari dokumen BIP 340',
    privateKeyHex: '0000000000000000000000000000000000000000000000000000000000000003',
    expectedXOnly: 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9',
    explanation:
      'BIP 340 (Schnorr/Taproot) memakai kunci privat latihan bernilai 3 sebagai Test Vector 0. Koordinat x sepanjang 32 byte (f9308a...) menjadi x-only public key standar Taproot.',
  },
  {
    id: 'sample256',
    label: 'Contoh Kunci 256-bit Penuh (Latihan)',
    shortDesc: 'Menunjukkan ukuran kunci privat Bitcoin sesungguhnya (bukan angka kecil)',
    privateKeyHex: '1e99423a4ed27608a15a2616a2b0e9e52ced330ac530edcc32c8ffc6a526aedd',
    explanation:
      'Di dunia nyata, kunci privat tidak boleh berupa angka kecil seperti 1, 2, atau 3 karena mudah ditebak. Kunci privat yang aman dipilih secara acak di antara rentang 256-bit yang sangat luas (kurang lebih 10^77 kemungkinan). Kunci contoh ini terkenal sebagai angka latihan dan JANGAN dipakai menyimpan Bitcoin asli.',
  },
];

export interface CodeExampleM2 {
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

export const MODULE2_CODE_EXAMPLES: CodeExampleM2[] = [
  {
    id: 'secp256k1-c',
    title: 'Membuat Kunci Publik dari Kunci Privat (libsecp256k1)',
    plainGuide:
      'Fungsi ini memastikan kunci privat tidak 0 dan masih di bawah batas kurva n, lalu mengalikan titik awal G sebanyak kunci privat tersebut.',
    filePath: 'src/secp256k1.c',
    functionName: 'secp256k1_ec_pubkey_create',
    githubUrl: 'https://github.com/bitcoin-core/secp256k1/blob/master/src/secp256k1.c',
    languageNote: 'C (libsecp256k1)',
    originalCode: `int secp256k1_ec_pubkey_create(const secp256k1_context* ctx, secp256k1_pubkey *pubkey, const unsigned char *seckey) {
    secp256k1_ge p;
    secp256k1_scalar seckey_scalar;
    int ret = 0;
    VERIFY_CHECK(ctx != NULL);
    ARG_CHECK(pubkey != NULL);
    memset(pubkey, 0, sizeof(*pubkey));
    ARG_CHECK(secp256k1_ecmult_gen_context_is_built(&ctx->ecmult_gen_ctx));
    ARG_CHECK(seckey != NULL);
    ret = secp256k1_ec_pubkey_create_helper(&ctx->ecmult_gen_ctx, &seckey_scalar, &p, seckey);
    secp256k1_pubkey_save(pubkey, &p);
    secp256k1_memczero(pubkey, sizeof(*pubkey), !ret);
    secp256k1_scalar_clear(&seckey_scalar);
    return ret;
}`,
    originalSummary:
      'libsecp256k1 berjalan dengan waktu konstan (constant-time) dan membersihkan variabel rahasia seckey_scalar di akhir fungsi agar tidak bocor lewat analisis waktu CPU atau sisa memori.',
    simplifiedCode: `// Versi ringkas memakai metode double-and-add (perhatikan perulangan per bit)
let hasil = null;
const biner = kunciPrivat.toString(2);

for (let i = 0; i < biner.length; i++) {
  hasil = pointDouble(hasil);       // Langkah 1: Gandakan titik (x2)
  if (biner[i] === '1') {
    hasil = pointAdd(hasil, G);     // Langkah 2: Jika bit = 1, tambah titik G
  }
}`,
    simplifiedSummary:
      'Dengan memproses per bit biner, kunci 256-bit raksasa tetap bisa dihitung maksimal dalam 256 langkah penggandaan saja—bukan triliunan kali penambahan.',
  },
  {
    id: 'key-cpp',
    title: 'Mengompres Kunci Publik Menjadi 33 Byte (Bitcoin Core)',
    plainGuide:
      'Bitcoin Core memanggil libsecp256k1 untuk menghitung titik (x, y), lalu memilih apakah menyimpannya ringkas 33 byte (SECP256K1_EC_COMPRESSED) atau penuh 65 byte.',
    filePath: 'src/key.cpp',
    functionName: 'CKey::GetPubKey',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/key.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CPubKey CKey::GetPubKey() const {
    assert(keydata);
    secp256k1_pubkey pubkey;
    size_t clen = CPubKey::SIZE;
    CPubKey result;
    int ret = secp256k1_ec_pubkey_create(secp256k1_context_sign, &pubkey, UCharCast(begin()));
    assert(ret);
    secp256k1_ec_pubkey_serialize(
        secp256k1_context_static,
        (unsigned char*)result.begin(),
        &clen,
        &pubkey,
        fCompressed ? SECP256K1_EC_COMPRESSED : SECP256K1_EC_UNCOMPRESSED
    );
    assert(result.size() == clen);
    assert(result.IsValid());
    return result;
}`,
    originalSummary:
      'Pada wallet modern Bitcoin, fCompressed selalu bernilai true sehingga semua kunci publik dikompres menjadi 33 byte untuk menghemat biaya transaksi.',
    simplifiedCode: `// Versi ringkas penentuan awalan 02 / 03 pada kunci publik terkompresi
const xHex = titik.x.toString(16).padStart(64, '0');
const yGenap = (titik.y % 2n) === 0n;

// 33 byte: 1 byte penanda genap/ganjil + 32 byte koordinat x
const compressedPubKey = (yGenap ? '02' : '03') + xHex;`,
    simplifiedSummary:
      'Karena persamaan kurva y^2 = x^3 + 7 hanya menghasilkan tepat dua nilai y (satu genap dan satu ganjil) untuk setiap x, koordinat y bisa dihitung ulang nanti tanpa perlu disimpan penuh.',
  },
];

export interface QuizQuestionM2 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE2_QUIZ: QuizQuestionM2[] = [
  {
    id: 'm2-q1',
    question:
      'Apa sebenarnya kunci privat (private key) pada Bitcoin?',
    options: [
      'Sebuah titik (x, y) di kurva eliptik yang dibagikan ke seluruh node jaringan.',
      'Sebuah angka acak rahasia berukuran 256-bit yang nilainya berada di antara 1 sampai batas kurva n - 1.',
      'Hasil hash dari alamat Bitcoin Anda yang bisa dihitung balik.',
      'Kata sandi teks bebas sepanjang 8 karakter yang dipilih oleh miner.',
    ],
    correctIndex: 1,
    explanation:
      'Tepat! Pada dasarnya kunci privat hanyalah satu bilangan bulat acak yang sangat besar (antara 1 dan n - 1). Dari angka inilah kunci publik dihitung secara satu arah.',
  },
  {
    id: 'm2-q2',
    question:
      'Mengapa kunci publik terkompresi (compressed public key) panjangnya 33 byte dan diawali angka 02 atau 03?',
    options: [
      'Karena algoritma RIPEMD-160 memangkas separuh koordinat x secara acak.',
      'Karena untuk setiap nilai x hanya ada dua kemungkinan nilai y (satu genap dan satu ganjil), sehingga 1 byte awalan (02 = genap, 03 = ganjil) sudah cukup untuk menghitung ulang nilai y.',
      'Karena Bitcoin hanya menyimpan koordinat y dan membuang koordinat x.',
      'Karena 02 dan 03 adalah nomor versi perangkat lunak Bitcoin Core.',
    ],
    correctIndex: 1,
    explanation:
      'Benar! Dengan hanya menyimpan koordinat x (32 byte) dan penanda apakah y genap (02) atau ganjil (03), siapa pun bisa menghitung ulang koordinat y-nya dari persamaan kurva—menghemat 32 byte di setiap transaksi.',
  },
  {
    id: 'm2-q3',
    question:
      'Jika seseorang mengetahui kunci publik Anda (titik Q = k × G) dan tahu titik awal G, mengapa ia tetap tidak bisa mencari tahu kunci privat k Anda?',
    options: [
      'Karena titik G dirahasiakan oleh pengembang Bitcoin Core.',
      'Karena pada kurva eliptik modulo bilangan prima raksasa, melompat maju memakai double-and-add sangat cepat, tetapi menebak berapa kali lompatan terjadi dari titik hasil (discrete logarithm) tidak punya jalan pintas yang praktis.',
      'Karena kunci publik berubah setiap 10 menit saat blok baru ditambang.',
      'Karena komputer tidak bisa melakukan pembagian bilangan bulat.',
    ],
    correctIndex: 1,
    explanation:
      'Betul sekali! Menghitung k × G hanya butuh kurang dari 1 milidetik lewat metode double-and-add, tetapi membalik prosesnya (mencari k dari Q dan G) pada kurva secp256k1 membutuhkan komputasi yang secara praktis tidak layak diselesaikan: serangan terbaik yang diketahui (Pollard rho) memerlukan orde ~2^128 operasi pada komputer klasik.',
  },
];
