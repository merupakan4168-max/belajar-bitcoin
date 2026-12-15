export interface TestVectorPreset {
  id: string;
  label: string;
  shortDesc: string;
  mode: 'text' | 'hex';
  value: string;
  expectedSha256?: string;
  expectedSha256dDisplay?: string;
  expectedHash160?: string;
  explanation: string;
}

export const MODULE1_PRESETS: TestVectorPreset[] = [
  {
    id: 'satoshi',
    label: 'Contoh Kalimat Sederhana',
    shortDesc: 'Coba ketik atau ubah 1 huruf saja',
    mode: 'text',
    value: 'Kirim 1 BTC ke Budi',
    explanation:
      'Setiap teks diubah komputer menjadi deretan angka (byte) lalu dihitung sidik jari hash-nya. Coba ganti angka 1 menjadi 2—hasil hash-nya langsung berubah total.',
  },
  {
    id: 'genesis',
    label: 'Blok Genesis Bitcoin (#0)',
    shortDesc: 'Data asli blok pertama Bitcoin, 3 Jan 2009 (80 byte)',
    mode: 'hex',
    value:
      '0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c',
    expectedSha256dDisplay: '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f',
    explanation:
      'Ini adalah data asli header Blok #0 Bitcoin dalam format hex (80 byte). Saat di-hash dua kali (SHA-256d) dan urutan byte-nya dibalik untuk tampilan explorer, hasilnya adalah hash blok legendaris yang diawali 10 angka nol.',
  },
  {
    id: 'bip173',
    label: 'Kunci Publik Latihan (BIP 173)',
    shortDesc: 'Data uji standar dari dokumen alamat SegWit',
    mode: 'hex',
    value: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
    expectedSha256: '0f715baf5d4c2ed329785cef29e562f73488c8a2bb9dbc5700b361d54b9b0554',
    expectedHash160: '751e76e8199196d454941c45d1b3a323f1433bd6',
    explanation:
      'Kunci publik ini panjangnya 33 byte (66 karakter hex). Bitcoin meringkasnya memakai HASH160 menjadi hanya 20 byte (40 karakter hex: 751e...3bd6) sebelum dibentuk menjadi alamat bc1q...',
  },
  {
    id: 'empty',
    label: 'Input Kosong (0 Byte)',
    shortDesc: 'Bukti bahwa data kosong pun tetap punya sidik jari 32 byte',
    mode: 'text',
    value: '',
    expectedSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    explanation:
      'Walaupun kosong, SHA-256 tetap menempelkan penanda khusus dan mengolahnya menjadi satu blok utuh berukuran 64 byte, sehingga keluarannya tetap 32 byte.',
  },
];

export interface CodeExample {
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

export const MODULE1_CODE_EXAMPLES: CodeExample[] = [
  {
    id: 'hash-h',
    title: 'Menjalankan Hash Dua Tahap (CHash256 & CHash160)',
    plainGuide:
      'Fokus pada dua baris di dalam fungsi Finalize(): data di-hash pertama kali, lalu hasilnya langsung dimasukkan ke hash kedua.',
    filePath: 'src/hash.h',
    functionName: 'CHash256::Finalize, CHash160::Finalize, Hash160',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/hash.h',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `/** A hasher class for Bitcoin's 256-bit hash (double SHA-256). */
class CHash256 {
private:
    CSHA256 sha;
public:
    static constexpr size_t OUTPUT_SIZE{CSHA256::OUTPUT_SIZE};

    void Finalize(std::span<unsigned char> output) {
        assert(output.size() == OUTPUT_SIZE);
        unsigned char buf[CSHA256::OUTPUT_SIZE];
        sha.Finalize(buf);
        sha.Reset().Write(buf, CSHA256::OUTPUT_SIZE).Finalize(output.data());
    }
};

/** A hasher class for Bitcoin's 160-bit hash (SHA-256 + RIPEMD-160). */
class CHash160 {
private:
    CSHA256 sha;
public:
    static constexpr size_t OUTPUT_SIZE{CRIPEMD160::OUTPUT_SIZE};

    void Finalize(std::span<unsigned char> output) {
        assert(output.size() == OUTPUT_SIZE);
        unsigned char buf[CSHA256::OUTPUT_SIZE];
        sha.Finalize(buf);
        CRIPEMD160().Write(buf, CSHA256::OUTPUT_SIZE).Finalize(output.data());
    }
};`,
    originalSummary:
      'Di Bitcoin Core, CHash256 memanggil CSHA256 dua kali, sedangkan CHash160 memanggil CSHA256 sekali lalu hasilnya diteruskan ke CRIPEMD160.',
    simplifiedCode: `// Versi ringkas yang dipakai simulator web ini
export function sha256d(data: Uint8Array): Uint8Array {
  const hasilPertama = sha256(data);     // keluar 32 byte
  const hasilAkhir   = sha256(hasilPertama); // tetap 32 byte
  return hasilAkhir;
}

export function hash160(data: Uint8Array): Uint8Array {
  const hasilPertama = sha256(data);     // keluar 32 byte
  const hasilAkhir   = ripemd160(hasilPertama); // menyusut jadi 20 byte
  return hasilAkhir;
}`,
    simplifiedSummary:
      'Alur logikanya persis sama dengan kode C++ di sebelah kiri, hanya ditulis lebih ringkas tanpa manajemen memori manual.',
  },
  {
    id: 'sha256-cpp',
    title: 'Cara Kerja Inti SHA-256 (Mengacak Blok 64-Byte)',
    plainGuide:
      'SHA-256 memotong data menjadi potongan 64 byte, lalu mengacak 8 angka internal (a sampai h) sebanyak 64 putaran.',
    filePath: 'src/crypto/sha256.cpp',
    functionName: 'sha256::Transform',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/crypto/sha256.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `/** Perform a number of SHA-256 transformations, processing 64-byte chunks. */
void Transform(uint32_t* s, const unsigned char* chunk, size_t blocks) {
    while (blocks--) {
        uint32_t a = s[0], b = s[1], c = s[2], d = s[3],
                 e = s[4], f = s[5], g = s[6], h = s[7];
        uint32_t w0, w1, w2, w3, w4, w5, w6, w7,
                 w8, w9, w10, w11, w12, w13, w14, w15;

        Round(a, b, c, d, e, f, g, h, 0x428a2f98 + (w0 = ReadBE32(chunk + 0)));
        Round(h, a, b, c, d, e, f, g, 0x71374491 + (w1 = ReadBE32(chunk + 4)));
        // ... 64 putaran penuh ditulis berurutan agar prosesor bekerja sangat cepat
        s[0] += a; s[1] += b; s[2] += c; s[3] += d;
        s[4] += e; s[5] += f; s[6] += g; s[7] += h;
        chunk += 64;
    }
}`,
    originalSummary:
      'Agar miner dan node bisa menghitung jutaan hash per detik, Bitcoin Core menulis 64 putaran ini secara langsung (tanpa loop) dan memakai instruksi khusus CPU modern.',
    simplifiedCode: `// Versi ringkas dengan loop for agar tiap putaran bisa diamati
for (let t = 0; t < 64; t++) {
  const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
  const ch = (e & f) ^ (~e & g);
  const t1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
  const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
  const maj = (a & b) ^ (a & c) ^ (b & c);
  const t2 = (S0 + maj) >>> 0;

  h = g; g = f; f = e; e = (d + t1) >>> 0;
  d = c; c = b; b = a; a = (t1 + t2) >>> 0;
}`,
    simplifiedSummary:
      'Dengan menulisnya memakai loop t = 0..63, kita bisa berhenti di putaran mana saja pada simulator untuk melihat perubahan nilai a..h.',
  },
  {
    id: 'ripemd160-cpp',
    title: 'Bagian Kedua dari HASH160 (RIPEMD-160)',
    plainGuide:
      'RIPEMD-160 membaca data masuk dalam potongan 64 byte sebelum menghasilkan ringkasan akhir 20 byte.',
    filePath: 'src/crypto/ripemd160.cpp',
    functionName: 'ripemd160::Transform & CRIPEMD160::Write',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/crypto/ripemd160.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CRIPEMD160& CRIPEMD160::Write(const unsigned char* data, size_t len)
{
    const unsigned char* end = data + len;
    if (bufsize && bufsize + (end - data) >= 64) {
        memcpy(buf + bufsize, data, 64 - bufsize);
        data += 64 - bufsize;
        bufsize = 0;
        ripemd160::Transform(s, buf);
    }
    while (end - data >= 64) {
        ripemd160::Transform(s, data);
        bytes += 64;
        data += 64;
    }
    if (end > data) {
        memcpy(buf + bufsize, data, end - data);
        bytes += end - data;
    }
    return *this;
}`,
    originalSummary:
      'Selama data yang masuk belum genap 64 byte, CRIPEMD160 menyimpannya di buffer sementara. Begitu penuh 64 byte, fungsi internal ripemd160::Transform dijalankan.',
    simplifiedCode: `// Versi ringkas: 80 langkah pengacakan pada 2 jalur paralel
for (let j = 0; j < 80; j++) {
  const tl = rotl(al + f(j, bl, cl, dl) + x[ZL[j]] + KL[j >> 4], SL[j]) + el;
  al = el; el = dl; dl = rotl(cl, 10); cl = bl; bl = tl;

  const tr = rotl(ar + f(79 - j, br, cr, dr) + x[ZR[j]] + KR[j >> 4], SR[j]) + er;
  ar = er; er = dr; dr = rotl(cr, 10); cr = br; br = tr;
}`,
    simplifiedSummary:
      'RIPEMD-160 memproses 5 angka state (bukan 8 seperti SHA-256), sehingga hasil akhirnya lebih pendek: 20 byte (40 karakter hex).',
  },
];

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE1_QUIZ: QuizQuestion[] = [
  {
    id: 'q1',
    question:
      'Jika Anda mengubah 1 huruf saja dalam data transaksi (misalnya jumlah kirim dari 1 BTC menjadi 2 BTC), apa yang terjadi pada hasil SHA-256-nya?',
    options: [
      'Hanya 1 atau 2 huruf di hasil hash yang ikut bergeser.',
      'Hasil hash berubah total secara acak, meski panjangnya tetap 64 karakter hex.',
      'Hasil hash menjadi lebih panjang karena datanya bertambah.',
      'Hasil hash tidak berubah selama nama pengirimnya sama.',
    ],
    correctIndex: 1,
    explanation:
      'Tepat! Sifat ini membuat manipulasi data sekecil apa pun langsung ketahuan. Meski hanya 1 bit yang berubah, sekitar separuh bit pada hasil hash ikut berubah total.',
  },
  {
    id: 'q2',
    question:
      'Mengapa Bitcoin memakai SHA-256d (SHA-256 dijalankan dua kali) untuk membuat ID Blok dan ID Transaksi?',
    options: [
      'Supaya hasil hash menyusut dari 32 byte menjadi 20 byte.',
      'Untuk menambah lapisan keamanan agar pola hash tahap pertama tidak mudah dieksploitasi jika suatu saat ditemukan celah pada satu kali SHA-256.',
      'Karena komputer biasa tidak bisa membaca hasil SHA-256 tunggal.',
      'Agar setiap blok otomatis dimulai dengan angka nol.',
    ],
    correctIndex: 1,
    explanation:
      'Benar! Menjalankan SHA-256 dua kali menutup celah teknis tertentu (seperti penyambungan pesan pada hash tunggal) dan memberi batas keamanan ekstra untuk data paling kritis di Bitcoin.',
  },
  {
    id: 'q3',
    question:
      'Apa keuntungan utama Bitcoin memakai HASH160 (SHA-256 lalu RIPEMD-160) saat membuat alamat Bitcoin?',
    options: [
      'Membuat alamat menjadi lebih pendek (20 byte, bukan 32 byte) sehingga lebih hemat ruang penyimpanan di jaringan.',
      'Mempercepat proses mining blok baru.',
      'Memungkinkan pemilik alamat mengembalikan hash menjadi kunci publik aslinya.',
      'Menghilangkan kebutuhan tanda tangan digital saat mengirim Bitcoin.',
    ],
    correctIndex: 0,
    explanation:
      'Betul sekali! Output HASH160 hanya 20 byte (40 karakter hex), jauh lebih ringkas daripada 32 byte. Selain lebih pendek dan nyaman dipakai sebagai alamat, ukuran transaksi di blok juga ikut lebih hemat.',
  },
];
