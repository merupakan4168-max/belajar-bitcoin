export interface AddressPreset {
  id: string;
  label: string;
  shortDesc: string;
  compressedPubkeyHex: string;
  expectedLegacy?: string;
  expectedSegwitMain?: string;
  expectedSegwitTest?: string;
  expectedTaprootMain?: string;
  explanation: string;
}

export const MODULE3_PRESETS: AddressPreset[] = [
  {
    id: 'k1-bip173',
    label: 'PubKey k = 1 (Vektor Uji BIP 173)',
    shortDesc: 'Kunci publik dari titik G — cocok dengan contoh resmi BIP 173 & Puzzle #1',
    compressedPubkeyHex: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798',
    expectedLegacy: '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH',
    expectedSegwitMain: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    expectedSegwitTest: 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx',
    explanation:
      'Satu kunci publik terkompresi ini bisa dikemas menjadi 4 format alamat berbeda: Legacy (1BgGZ...), Nested SegWit P2SH (3JvL6...), Native SegWit (bc1qw508...), dan Taproot (bc1p...).',
  },
  {
    id: 'bip341-taproot',
    label: 'Vektor Uji Taproot (BIP 341 / BIP 350)',
    shortDesc: 'Contoh resmi internalPubkey dari dokumen spesifikasi Taproot',
    compressedPubkeyHex: '02d6889cb081036e0faefa3a35157ad71086b123b2b144b649798b494c300a961d',
    expectedTaprootMain: 'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5',
    explanation:
      'Pada alamat Taproot (BIP 341), internal pubkey tidak langsung di-hash menjadi 20 byte. Ia digeser dengan TapTweak terlebih dahulu menjadi tweaked pubkey 32 byte, lalu dikodekan dengan Bech32m (BIP 350) menghasilkan bc1p2wsl...',
  },
  {
    id: 'k2-pubkey',
    label: 'PubKey k = 2 (Titik 2G)',
    shortDesc: 'Kunci publik latihan dari modul sebelumnya',
    compressedPubkeyHex: '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5',
    explanation:
      'Anda bisa membandingkan bagaimana kunci publik 33 byte ini berubah menjadi 4 format alamat saat tombol Jaringan Utama (Mainnet) atau Jaringan Uji (Testnet) diganti.',
  },
  {
    id: 'k3-bip340',
    label: 'PubKey k = 3 (BIP 340)',
    shortDesc: 'Kunci publik dengan koordinat y ganjil (awalan 03)',
    compressedPubkeyHex: '03f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9',
    explanation:
      'Kunci publik ini diawali 03 (koordinat y ganjil). Untuk alamat Taproot, aturan BIP 340/341 selalu mengambil koordinat x saja dengan y genap sebelum melakukan TapTweak.',
  },
];

export interface CodeExampleM3 {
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

export const MODULE3_CODE_EXAMPLES: CodeExampleM3[] = [
  {
    id: 'base58-cpp',
    title: 'Membuat Alamat Legacy & P2SH dengan Checksum (Base58Check)',
    plainGuide:
      'Perhatikan bagaimana Bitcoin Core mengambil 4 byte pertama dari double-SHA256 lalu menempelkannya ke bagian belakang data sebelum diubah ke Base58.',
    filePath: 'src/base58.cpp',
    functionName: 'EncodeBase58Check',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/base58.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `std::string EncodeBase58Check(std::span<const unsigned char> input)
{
    // add 4-byte hash check to the end
    std::vector<unsigned char> vch(input.begin(), input.end());
    uint256 hash = Hash(vch);
    vch.insert(vch.end(), hash.data(), hash.data() + 4);
    return EncodeBase58(vch);
}`,
    originalSummary:
      'Fungsi Hash(vch) di Bitcoin Core menghitung SHA-256 dua kali (CHash256). Empat byte pertamanya berfungsi sebagai pengaman salah ketik (checksum).',
    simplifiedCode: `// Versi ringkas Base58Check: versionByte + payload + 4 byte checksum
const data = concat([versionByte], payload20);
const checksum4 = sha256d(data).slice(0, 4);
const gabungan = concat(data, checksum4);

// Ubah seluruh byte menjadi huruf/angka Base58 (tanpa 0, O, I, l)
return encodeBase58(gabungan);`,
    simplifiedSummary:
      'Jika ada 1 huruf saja yang salah ketik saat menyalin alamat, 4 byte checksum tidak akan cocok dengan hasil hitung ulang penerima sehingga wallet langsung menolak.',
  },
  {
    id: 'bech32-cpp',
    title: 'Membuat Alamat SegWit & Taproot (Bech32 / Bech32m)',
    plainGuide:
      'Fungsi Encode memakai konstanta yang berbeda antara SegWit v0 (Bech32) dan Taproot v1 (Bech32m) supaya keduanya tidak tertukar.',
    filePath: 'src/bech32.cpp',
    functionName: 'bech32::Encode, PolyMod',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/bech32.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `std::string Encode(Encoding encoding, const std::string& hrp, const data& values) {
    // First ensure that the HRP is all lowercase...
    for (const char& c : hrp) assert(c < 'A' || c > 'Z');

    auto enc = PreparePolynomialCoefficients(hrp, values);
    uint32_t residue = PolyMod(enc) ^ EncodingConstant(encoding);
    // EncodingConstant: 1 untuk BECH32, 0x2bc830a3 untuk BECH32M
    // ... konversi residue menjadi 6 karakter checksum di ujung alamat
}`,
    originalSummary:
      'PolyMod menghitung checksum aljabar khusus yang bisa mendeteksi hingga beberapa kesalahan ketik sekaligus bahkan memberi tahu posisi huruf yang salah.',
    simplifiedCode: `// Versi ringkas pemilihan standar Bech32 vs Bech32m
const encodingConst = witnessVersion === 0
  ? 1            // BIP 173 (SegWit v0: bc1q...)
  : 0x2bc830a3;  // BIP 350 (Taproot v1: bc1p...)

const words5Bit = convertBits(programBytes, 8, 5, true);
const residue = polymod([...expandHrp(hrp), witnessVersion, ...words5Bit, 0,0,0,0,0,0]) ^ encodingConst;`,
    simplifiedSummary:
      'Huruf ke-4 setelah "bc1" menandakan versinya: "q" berarti witness versi 0 (SegWit), sedangkan "p" berarti witness versi 1 (Taproot).',
  },
  {
    id: 'key-io-cpp',
    title: 'Menentukan Format Alamat dari Jenis Tujuan (EncodeDestination)',
    plainGuide:
      'Di file key_io.cpp inilah Bitcoin Core menggabungkan semuanya: memilih 0x00 untuk Legacy, 0x05 untuk P2SH, atau Bech32/Bech32m untuk SegWit dan Taproot.',
    filePath: 'src/key_io.cpp',
    functionName: 'EncodeDestination',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/key_io.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `// Di src/key_io.cpp, DestinationEncoder menangani tiap jenis CTxDestination:
// - PKHash (P2PKH): EncodeBase58Check dengan prefix PUBKEY_ADDRESS (0x00)
// - ScriptHash (P2SH): EncodeBase58Check dengan prefix SCRIPT_ADDRESS (0x05)
// - WitnessV0KeyHash (P2WPKH): bech32::Encode(BECH32, hrp, {0, ...5bit_data})
// - WitnessV1Taproot (P2TR): bech32::Encode(BECH32M, hrp, {1, ...5bit_data})
std::string EncodeDestination(const CTxDestination& dest)
{
    return std::visit(DestinationEncoder(Params()), dest);
}`,
    originalSummary:
      'Catatan: cuplikan ringkasan di atas merangkum pola DestinationEncoder di src/key_io.cpp (detail implementasi penuh menggunakan struct visitor per tipe CTxDestination).',
    simplifiedCode: `// Peta prefix alamat Bitcoin (Mainnet vs Testnet)
// Legacy P2PKH : 0x00 -> awalan '1'  (Testnet 0x6f -> 'm'/'n')
// P2SH         : 0x05 -> awalan '3'  (Testnet 0xc4 -> '2')
// SegWit v0    : HRP 'bc', ver 0 -> 'bc1q...' (Bech32)
// Taproot v1   : HRP 'bc', ver 1 -> 'bc1p...' (Bech32m)`,
    simplifiedSummary:
      'Satu kunci publik yang sama bisa dikemas ke keempat tipe alamat di atas karena masing-masing hanya berbeda di bagian pembungkus (prefix & encoding) dan aturan belanjanya.',
  },
];

export interface QuizQuestionM3 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE3_QUIZ: QuizQuestionM3[] = [
  {
    id: 'm3-q1',
    question:
      'Mengapa alamat Bitcoin Legacy (Base58Check) sengaja tidak menggunakan huruf O kapital, I kapital, l kecil, dan angka 0?',
    options: [
      'Karena komputer zaman dulu belum punya tombol huruf tersebut.',
      'Untuk menghindari salah baca oleh mata manusia (seperti tertukar antara 0 dengan O, atau I dengan l) saat menyalin atau menulis alamat.',
      'Karena angka 0 dilarang di dalam fungsi hash SHA-256.',
      'Supaya alamat Legacy panjangnya selalu sama dengan alamat Taproot.',
    ],
    correctIndex: 1,
    explanation:
      'Tepat! Base58 menghapus 4 karakter yang mirip secara visual (0, O, I, l) serta simbol + dan / agar manusia lebih aman saat membaca dan menyalin alamat secara manual.',
  },
  {
    id: 'm3-q2',
    question:
      'Apa keuntungan utama alamat Native SegWit (bc1q...) dibanding alamat Legacy (1...)?',
    options: [
      'Alamat bc1q hanya terdiri dari huruf kecil sehingga lebih efisien di kode QR, memakai checksum Bech32 yang lebih kuat mendeteksi salah ketik, dan biaya transaksinya lebih murah.',
      'Alamat bc1q menyembunyikan jumlah Bitcoin yang dikirim dari seluruh node.',
      'Alamat bc1q bisa mengirim Bitcoin tanpa memerlukan kunci privat sama sekali.',
      'Alamat bc1q tidak memiliki checksum sehingga proses pembuatannya lebih cepat.',
    ],
    correctIndex: 0,
    explanation:
      'Benar! Bech32 dirancang khusus untuk SegWit: huruf kecil semua (ramah QR code dan bebas salah kaprah besar/kecil), bisa mendeteksi typo dengan akurat, dan skrip belanjanya lebih ringan sehingga hemat fee.',
  },
  {
    id: 'm3-q3',
    question:
      'Apa perbedaan utama di dalam isi data alamat Taproot (bc1p...) dibanding Native SegWit v0 (bc1q...)?',
    options: [
      'Taproot memakai HASH160 (20 byte) dan Bech32, sedangkan SegWit v0 memakai 32 byte.',
      'Taproot memakai witness versi 1 dengan standar Bech32m, serta menyimpan kunci publik 32 byte (tweaked pubkey) langsung tanpa diringkas ke 20 byte.',
      'Taproot memakai Base58Check yang diawali angka 3.',
      'Taproot tidak memiliki perbedaan teknis apa pun selain huruf q diganti p.',
    ],
    correctIndex: 1,
    explanation:
      'Betul sekali! Alamat Taproot (bc1p...) menggunakan standar Bech32m (BIP 350) pada witness versi 1 dan menampung 32 byte output key (setelah proses TapTweak BIP 341), memungkinkan tanda tangan Schnorr serta fitur smart script yang efisien.',
  },
];
