export interface CoreFunctionNote {
  symbol: string;
  filePath: string;
  githubUrl: string;
  role: string;
}

export interface SpecStandardNote {
  code: string;
  title: string;
  summary: string;
}

export interface ModuleTechnicalNote {
  moduleId: number;
  title: string;
  intro: string;
  coreFunctions: CoreFunctionNote[];
  standards: SpecStandardNote[];
  exactMatches: string[];
  learningAdjustments: string[];
}

export const MODULE_TECHNICAL_NOTES: Record<number, ModuleTechnicalNote> = {
  1: {
    moduleId: 1,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 1 (Fungsi Hash)',
    intro:
      'Setiap perhitungan hash di simulator ini mengikuti spesifikasi kriptografi (ilmu pengacakan data) resmi yang dipakai oleh perangkat lunak Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'CSHA256::Write / Finalize',
        filePath: 'src/crypto/sha256.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/crypto/sha256.cpp',
        role: 'Menjalankan pengacakan 64 putaran kompresi SHA-256 pada blok masukan berukuran 64 byte (512 bit), termasuk penambahan padding (byte penggenap agar pas kelipatan 64 byte).',
      },
      {
        symbol: 'CHash256 / Hash()',
        filePath: 'src/hash.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/hash.h',
        role: 'Menjalankan SHA-256 dua kali berturut-turut (double-SHA256) untuk menghitung TXID (ID Transaksi), Merkle root (akar rangkuman transaksi), dan hash header blok.',
      },
      {
        symbol: 'CHash160 & CRIPEMD160',
        filePath: 'src/hash.h & src/crypto/ripemd160.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/crypto/ripemd160.cpp',
        role: 'Menjalankan SHA-256 terlebih dahulu lalu meringkas hasilnya menjadi 20 byte dengan algoritma RIPEMD-160 untuk bahan pembuatan alamat Bitcoin.',
      },
    ],
    standards: [
      {
        code: 'FIPS 180-4',
        title: 'Secure Hash Standard (SHA-256)',
        summary:
          'Standar resmi yang menetapkan nilai awal 8 register H0–H7, 64 konstanta bilangan prima K0–K63, aturan padding 0x80 + panjang 64-bit, serta operasi bitwise (pergeseran dan pencampuran bit).',
      },
      {
        code: 'ISO/IEC 10118-3',
        title: 'RIPEMD-160 (160-bit Hash)',
        summary:
          'Standar resmi untuk fungsi hash 20-byte yang dipadukan setelah SHA-256 dalam fungsi HASH160 Bitcoin.',
      },
    ],
    exactMatches: [
      'Algoritma padding, 64 konstanta putaran SHA-256, dan RIPEMD-160 dihitung 100% asli tanpa penyederhanaan rumus.',
      'Uji Header Blok Genesis #0 (80 byte) menghasilkan hash 000000000019d668...8ce26f persis seperti catatan resmi blok pertama Bitcoin.',
      'Pembalikan urutan byte dari little-endian (byte terkecil di depan) ke big-endian (tampilan normal block explorer) mengikuti konvensi Bitcoin Core.',
    ],
    learningAdjustments: [
      'Di Bitcoin Core C++, SHA-256 dioptimalkan memakai instruksi prosesor khusus (SHA-NI/AVX2) demi kecepatan jutaan hash per detik; di sini ditulis memakai TypeScript murni agar setiap putarannya bisa diinspeksi di browser.',
    ],
  },
  2: {
    moduleId: 2,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 2 (Kunci & secp256k1)',
    intro:
      'Operasi perkalian titik kurva eliptik di simulator ini menggunakan parameter angka 256-bit resmi kurva secp256k1 yang sama persis dengan pustaka libsecp256k1 milik Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'secp256k1_ec_pubkey_create',
        filePath: 'src/secp256k1.c (libsecp256k1)',
        githubUrl: 'https://github.com/bitcoin-core/secp256k1/blob/master/src/secp256k1.c',
        role: 'Mengalikan skalar (angka bulat) kunci privat 32-byte dengan titik generator G (titik awal standar kurva) untuk menghasilkan titik kunci publik (x, y).',
      },
      {
        symbol: 'secp256k1_ec_pubkey_serialize',
        filePath: 'src/secp256k1.c (libsecp256k1)',
        githubUrl: 'https://github.com/bitcoin-core/secp256k1/blob/master/src/secp256k1.c',
        role: 'Mengemas titik (x, y) menjadi 33 byte format compressed (terkompresi: awalan 0x02 untuk y genap atau 0x03 untuk y ganjil) atau 65 byte uncompressed (awalan 0x04).',
      },
      {
        symbol: 'CKey::GetPubKey & CKey::VerifyPubKey',
        filePath: 'src/key.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/key.cpp',
        role: 'Kelas pembungkus di Bitcoin Core yang memanggil libsecp256k1 untuk menurunkan kunci publik dan memastikan kecocokannya dengan kunci privat.',
      },
    ],
    standards: [
      {
        code: 'SEC 2 (Certicom)',
        title: 'Parameter Kurva Elliptik secp256k1',
        summary:
          'Menetapkan konstanta bilangan prima medan p = 2²⁵⁶ − 2³² − 977, orde grup n (jumlah total titik sah), dan koordinat tepat titik awal G.',
      },
      {
        code: 'BIP 340',
        title: 'x-only Public Keys (Kunci Publik 32-Byte)',
        summary:
          'Menetapkan standar kunci publik tanpa awalan 02/03 untuk Taproot dengan konvensi bahwa koordinat y selalu dipilih yang bernilai genap.',
      },
    ],
    exactMatches: [
      'Aritmetika modular (sisa bagi bilangan raksasa 256-bit), point addition (penjumlahan titik kurva), dan point doubling (penggandaan titik) memakai konstanta p, n, dan G asli SEC 2.',
      'Hasil perhitungan k = 1 dan k = 3 cocok 100% dengan vektor uji resmi BIP 173 dan BIP 340.',
    ],
    learningAdjustments: [
      'Grafik visual interaktif memakai kurva miniatur y² ≡ x³ + 7 (mod 17) agar garis singgung dan pantulannya bisa dilihat mata; kurva asli 256-bit memiliki ~10⁷⁷ titik sehingga tidak mungkin digambar pada bidang 2D.',
      'Implementasi di browser memakai BigInt JavaScript standar (bukan proteksi constant-time untuk mencegah serangan timing side-channel seperti libsecp256k1 C), sehingga khusus untuk belajar dan bukan untuk menyimpan dana asli.',
    ],
  },
  3: {
    moduleId: 3,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 3 (Format Alamat)',
    intro:
      'Seluruh konversi dari kunci publik menjadi empat generasi alamat Bitcoin (Legacy, P2SH, SegWit v0, Taproot v1) mengikuti aturan byte awalan dan algoritma pendeteksi salah ketik (checksum) resmi.',
    coreFunctions: [
      {
        symbol: 'EncodeBase58Check / DecodeBase58Check',
        filePath: 'src/base58.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/base58.cpp',
        role: 'Menambahkan 4 byte checksum (hasil 4 byte awal SHA-256d) di belakang version byte + HASH160 lalu mengodekannya dengan 58 karakter Base58 tanpa huruf yang mirip (0, O, I, l).',
      },
      {
        symbol: 'bech32::Encode & PolyMod',
        filePath: 'src/bech32.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/bech32.cpp',
        role: 'Mengonversi byte 8-bit menjadi kelompok kata 5-bit lalu menghitung 6 karakter checksum aljabar PolyMod memakai konstanta Bech32 (1) atau Bech32m (0x2bc830a3).',
      },
      {
        symbol: 'EncodeDestination / DecodeDestination',
        filePath: 'src/key_io.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/key_io.cpp',
        role: 'Menentukan awalan jaringan (Mainnet: 0x00, 0x05, "bc"; Testnet: 0x6f, 0xc4, "tb") sesuai tipe tujuan transaksi (CTxDestination).',
      },
    ],
    standards: [
      {
        code: 'BIP 13',
        title: 'Address Format for Pay-to-Script-Hash (P2SH)',
        summary: 'Menetapkan awalan 0x05 (huruf "3" di Mainnet) untuk alamat berbasis hash skrip.',
      },
      {
        code: 'BIP 173 & BIP 350',
        title: 'Bech32 & Bech32m (Witness v0 & v1+)',
        summary:
          'BIP 173 menetapkan format bc1q... untuk Native SegWit v0, sedangkan BIP 350 memperbaiki konstanta checksum menjadi Bech32m (bc1p...) untuk Taproot v1.',
      },
      {
        code: 'BIP 341',
        title: 'Taproot Key-Path Tweaking (TapTweak)',
        summary:
          'Menetapkan tagged hash (hash dengan label khusus "TapTweak") untuk menggeser kunci publik internal menjadi output key 32-byte pada alamat bc1p...',
      },
    ],
    exactMatches: [
      'Alamat Legacy (1BgGZ...), SegWit (bc1qw508...), dan Taproot (bc1p2wsl...) yang dihasilkan cocok 100% dengan vektor uji resmi BIP 173, BIP 341, dan BIP 350.',
      'Validasi typo/checksum memverifikasi checksum Base58Check maupun PolyMod Bech32/Bech32m secara penuh.',
    ],
    learningAdjustments: [
      'Pada bagian Taproot, simulator fokus pada jalur key-path murni (tanpa tambahan script tree / Merkle root skrip cadangan) agar alur TapTweak lebih mudah dipahami sebelum masuk ke Modul 7.',
    ],
  },
  4: {
    moduleId: 4,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 4 (Transaksi & UTXO)',
    intro:
      'Pembedah byte (parser) dan penyusun transaksi di modul ini membaca serta menulis format biner wire format (susunan byte mentah untuk dikirim antar node) persis sesuai aturan serialisasi Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'COutPoint, CTxIn, CTxOut, CTransaction',
        filePath: 'src/primitives/transaction.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
        role: 'Mendefinisikan struktur resmi masukan transaksi (TXID lama + indeks output, scriptSig, nSequence) dan keluaran transaksi (nValue 64-bit satoshi + scriptPubKey).',
      },
      {
        symbol: 'SerializeTransaction',
        filePath: 'src/primitives/transaction.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
        role: 'Mengemas komponen transaksi menjadi deretan byte berurutan, menyisipkan marker 0x00 dan flag 0x01 jika memakai format saksi (SegWit), lalu menempatkan Witness Stack sebelum nLockTime.',
      },
      {
        symbol: 'WriteCompactSize / ReadCompactSize',
        filePath: 'src/serialize.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/serialize.h',
        role: 'Menyimpan angka panjang variabel (1 hingga 9 byte) untuk jumlah input, jumlah output, dan panjang skrip agar ukuran transaksi hemat ruang.',
      },
      {
        symbol: 'class Coin',
        filePath: 'src/coins.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/coins.h',
        role: 'Struktur penyimpanan satu entri UTXO aktif di Chainstate (database koin belum terpakai) milik node, lengkap dengan tinggi blok dan penanda coinbase.',
      },
    ],
    standards: [
      {
        code: 'BIP 141 & BIP 144',
        title: 'Segregated Witness (Peer Services & Wire Format)',
        summary:
          'Menetapkan penanda 0x00 0x01, pemisahan blok Witness agar TXID bebas malleability (ubah-bentuk), serta rumus Weight = (Base Bytes × 3) + Total Bytes dan vBytes = ceil(Weight / 4).',
      },
      {
        code: 'BIP 68 & BIP 125',
        title: 'Relative Lock-Time & Opt-in Replace-By-Fee (RBF)',
        summary:
          'Mengatur fungsi field nSequence (0xfffffffd menandakan transaksi boleh diganti dengan biaya lebih tinggi selama masih menunggu di mempool).',
      },
    ],
    exactMatches: [
      'Pembedah byte berhasil memverifikasi byte mentah Transaksi Coinbase Blok Genesis #0 (204 byte) dan menghitung TXID 4a5e1e4b...a33b secara persis.',
      'Klasifikasi scriptPubKey langsung mengenali pola skrip resmi (P2PKH, P2SH, P2WPKH, P2WSH, P2TR, P2PK, OP_RETURN) beserta alamat tujuannya.',
      'Rumus TXID (hash tanpa witness), WTXID (hash dengan witness), Weight (WU), dan vBytes sesuai 100% dengan BIP 141.',
    ],
    learningAdjustments: [
      'Di tab Penyusun Transaksi UTXO, apabila opsi "Sertakan Witness Latihan" diaktifkan, tanda tangan ECDSA DER (71 byte) menggunakan byte kerangka contoh berpola 3044... bukan tanda tangan kriptografis riil, karena pembuatan tanda tangan asli (sighash, ECDSA, dan Schnorr) baru dibedah mendalam di Modul 5 dan 6.',
    ],
  },
  5: {
    moduleId: 5,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 5 (Bitcoin Script & Stack)',
    intro:
      'Mesin eksekusi langkah-demi-langkah pada modul ini meniru perilaku mesin virtual stack Bitcoin Core (EvalScript dan VerifyScript), termasuk pengodean bilangan bulat bertanda CScriptNum, aturan hashing asli, dan penguncian waktu BIP 65.',
    coreFunctions: [
      {
        symbol: 'EvalScript',
        filePath: 'src/script/interpreter.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
        role: 'Membaca deretan byte script dari kiri ke kanan, mengeksekusi setiap opcode pada stack utama (LIFO) dan altstack, serta menerapkan aturan batas CScriptNum, CastToBool, dan OP_EQUALVERIFY.',
      },
      {
        symbol: 'VerifyScript',
        filePath: 'src/script/interpreter.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
        role: 'Menjalankan scriptSig (skrip pembuka) terlebih dahulu lalu meneruskan isi stack-nya ke scriptPubKey (skrip pengunci), dan memastikan stack akhir tepat berisi 1 elemen bernilai TRUE (aturan CLEANSTACK).',
      },
      {
        symbol: 'enum opcodetype & CScriptNum',
        filePath: 'src/script/script.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/script.h',
        role: 'Menetapkan nomor byte resmi setiap opcode (seperti OP_DUP = 0x76, OP_HASH160 = 0xa9, OP_EQUALVERIFY = 0x88, OP_CHECKSIG = 0xac) dan format pengodean angka little-endian bertanda.',
      },
    ],
    standards: [
      {
        code: 'BIP 65',
        title: 'OP_CHECKLOCKTIMEVERIFY (0xb1 / bekas OP_NOP2)',
        summary:
          'Membandingkan angka di puncak stack dengan field nLockTime transaksi tanpa menghapus angka tersebut dari stack (sehingga wajib diikuti OP_DROP).',
      },
      {
        code: 'BIP 147',
        title: 'Dummy Stack Element Malleability (NULLDUMMY)',
        summary:
          'Mewajibkan elemen ekstra yang dikonsumsi oleh bug off-by-one pada OP_CHECKMULTISIG agar selalu bernilai OP_0 (byte kosong), bukan byte sembarang.',
      },
      {
        code: 'BIP 16 & BIP 141',
        title: 'P2SH & SegWit CLEANSTACK',
        summary:
          'Menetapkan standar pengeksekusian skrip tebus (redeemScript) serta kewajiban menyisakan tepat 1 nilai TRUE di stack setelah eksekusi selesai.',
      },
    ],
    exactMatches: [
      'Kode byte hex kompilasi skrip (misalnya P2PKH menjadi 76 a9 14 <20-byte> 88 ac) 100% identik dengan byte di transaksi Bitcoin asli.',
      'Opcode hash (OP_SHA256, OP_HASH256, OP_RIPEMD160, OP_HASH160), manipulasi stack (OP_DUP, OP_SWAP, OP_OVER, OP_ROT, OP_DROP), OP_EQUAL/OP_EQUALVERIFY, OP_CLTV, dan validasi format pubkey secp256k1 berjalan memakai fungsi kriptografi dan logika konsensus asli.',
      'Pengecekan BIP 147 NULLDUMMY pada OP_CHECKMULTISIG serta aturan akhir CLEANSTACK diterapkan secara persis.',
    ],
    learningAdjustments: [
      'Untuk OP_CHECKSIG dan OP_CHECKMULTISIG, simulator memverifikasi titik kurva publik secp256k1 serta struktur pembungkus DER (3044...) secara asli, namun verifikasi matematis tanda tangan terhadap sighash (ringkasan isi transaksi) masih disimulasikan lewat saklar "Simulasi Tanda Tangan Sah/Ditolak" karena kalkulasi sighash dan ECDSA/Schnorr dibahas khusus di Modul 6.',
    ],
  },
  6: {
    moduleId: 6,
    title: 'Referensi libsecp256k1 & Bitcoin Core · Modul 6 (Sighash, ECDSA & Schnorr)',
    intro:
      'Semua perhitungan Sighash (BIP 143 & BIP 341), pembangkitan nonce deterministik RFC 6979, penandatanganan ECDSA Low-S + DER, serta penandatanganan dan verifikasi Schnorr BIP 340 dijalankan secara matematis asli di browser memakai parameter kurva secp256k1 resmi.',
    coreFunctions: [
      {
        symbol: 'secp256k1_ecdsa_sign',
        filePath: 'src/secp256k1.c (libsecp256k1)',
        githubUrl: 'https://github.com/bitcoin-core/secp256k1/blob/master/src/secp256k1.c',
        role: 'Menghitung tanda tangan ECDSA atas digest 32-byte menggunakan pembangkit nonce deterministik RFC 6979 dan normalisasi Low-S (s <= n/2).',
      },
      {
        symbol: 'secp256k1_schnorrsig_sign32',
        filePath: 'src/modules/schnorrsig/main_impl.h (libsecp256k1)',
        githubUrl:
          'https://github.com/bitcoin-core/secp256k1/blob/master/src/modules/schnorrsig/main_impl.h',
        role: 'Menghasilkan tanda tangan Schnorr BIP 340 berukuran tetap 64 byte dengan konvensi koordinat y genap (x-only pubkey) serta tagged hash "BIP0340/aux", "BIP0340/nonce", dan "BIP0340/challenge".',
      },
      {
        symbol: 'SignatureHash & SignatureHashSchnorr',
        filePath: 'src/script/interpreter.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
        role: 'Menyusun preimage digest transaksi untuk SegWit v0 (BIP 143) maupun Taproot (BIP 341 "TapSighash") sesuai kombinasi flag ALL, NONE, SINGLE, dan ANYONECANPAY.',
      },
    ],
    standards: [
      {
        code: 'BIP 340 & BIP 341',
        title: 'Schnorr Signatures & Taproot TapSighash',
        summary:
          'Menetapkan format kunci publik 32-byte, tanda tangan 64-byte tanpa DER, serta penyertaan jumlah satoshi dan scriptPubKey semua input dalam TapSighash.',
      },
      {
        code: 'BIP 143 & BIP 66 / BIP 146',
        title: 'SegWit v0 Sighash, Strict DER & Low-S',
        summary:
          'Mengatasi kompleksitas hashing kuadrat transaksi Legacy serta membasmi transaction malleability lewat aturan Strict DER dan normalisasi Low-S.',
      },
      {
        code: 'RFC 6979',
        title: 'Deterministic Usage of DSA and ECDSA',
        summary:
          'Menghitung nilai nonce rahasia k secara deterministik berbasis HMAC-SHA256 agar k tidak pernah berulang dan kunci privat tidak bocor.',
      },
    ],
    exactMatches: [
      'Uji BIP 340 Test Vector #0 (kunci privat k = 3, pesan 00...00, aux 00...00) menghasilkan x-only pubkey f9308a...36f9 dan tanda tangan e907831f...536c0 yang 100% identik dengan dokumen BIP 340 resmi.',
      'Implementasi HMAC-SHA256 RFC 6979, encoding ASN.1 DER + byte sighash, normalisasi Low-S, serta pembongkaran kunci privat akibat nonce reuse berjalan memakai rumus matematika kurva 256-bit asli.',
      'Preimage dan hash BIP 143 maupun TapSighash BIP 341 dihitung dengan urutan byte little-endian dan CompactSize persis seperti Bitcoin Core.',
    ],
    learningAdjustments: [
      'Implementasi aritmetika BigInt di TypeScript ditujukan untuk belajar di browser sehingga tidak memiliki proteksi constant-time terhadap serangan timing CPU seperti library C libsecp256k1; jangan memakai kunci privat yang menyimpan aset asli.',
    ],
  },
  7: {
    moduleId: 7,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 7 (SegWit & Taproot)',
    intro:
      'Seluruh perhitungan di simulator mengikuti BIP 141 (pemisahan witness dan weight), BIP 341 (Taproot key-path, script-path, dan TapTweak), serta BIP 342 (Tapscript). Byte transaksi disusun ulang di browser lalu diparsing dengan aturan yang sama seperti Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'GetTransactionWeight',
        filePath: 'src/primitives/transaction.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/primitives/transaction.h',
        role: 'Menghitung Weight Unit dengan konstanta WITNESS_SCALE_FACTOR = 4: byte non-witness bernilai 4 WU dan byte witness hanya 1 WU, lalu batas blok 4.000.000 WU.',
      },
      {
        symbol: 'ComputeTaprootOutputKey',
        filePath: 'src/script/taproot.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/taproot.cpp',
        role: 'Menggabungkan kunci internal x-only dan akar MAST lewat tagged hash TapTweak, lalu menjalankan TweakAdd (Q = P + t·G) untuk menghasilkan kunci output 32 byte pada alamat bc1p.',
      },
      {
        symbol: 'VerifyTaprootCommitment',
        filePath: 'src/script/interpreter.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
        role: 'Memverifikasi panjang control block (33 + 32·n byte), leaf version 0xc0, serta mencocokkan kembali TapLeaf/TapBranch dan TapTweak dengan scriptPubKey sebelum Tapscript dijalankan.',
      },
    ],
    standards: [
      {
        code: 'BIP 141',
        title: 'Segregated Witness (Consensus Layer)',
        summary:
          'Menambahkan marker 0x00 dan flag 0x01, memindahkan stack witness keluar dari TXID, serta menetapkan aturan diskon 75% untuk byte witness dan komitmen witness di header blok.',
      },
      {
        code: 'BIP 341',
        title: 'Taproot: SegWit Version 1 Spending Rules',
        summary:
          'Menetapkan jalur key-path (tanda tangan Schnorr atas kunci tweak) dan script-path (TapLeaf, TapBranch, control block), termasuk tagged hash TapLeaf, TapBranch, TapTweak, dan TapSighash.',
      },
      {
        code: 'BIP 342',
        title: 'Tapscript: SegWit Version 1 Scripting',
        summary:
          'Mendefinisikan ulang opcode dan verifikasi kunci x-only saat script-path dipakai, dengan tanda tangan Schnorr 64 byte dan default sighash 0x00 yang setara SIGHASH_ALL tanpa byte tambahan.',
      },
    ],
    exactMatches: [
      'TXID dihitung dari byte non-witness, WTXID dari seluruh byte: parser membuang marker, flag, dan witness sebelum double-SHA256 untuk TXID, persis seperti GetHash/GetWitnessHash di Bitcoin Core.',
      'Rumus weight = baseBytes × 3 + totalBytes dan vByte = ceil(weight / 4) diterapkan langsung pada transaksi buatan, sehingga angka WU identik dengan GetTransactionWeight.',
      'TapLeaf = taggedHash("TapLeaf", 0xc0 || CompactSize(panjang script) || script), TapBranch = taggedHash("TapBranch", hash terurut), dan TapTweak = taggedHash("TapTweak", internalKey || merkleRoot) mengikuti BIP 341 tanpa penyederhanaan.',
      'Alamat bc1p dihasilkan melalui Bech32m witness version 1 dengan checksum BIP 350, sama seperti encodeSegwitAddress pada implementasi Bitcoin Core.',
    ],
    learningAdjustments: [
      'Tanda tangan Schnorr dan ECDSA di simulator memakai byte deterministik contoh berbasis SHA-256, bukan kunci privat asli; tujuannya hanya menunjukkan ukuran dan struktur witness, bukan otorisasi dana sungguhan.',
      'Aritmetika titik kurva (P + t·G) memakai BigInt tanpa proteksi constant-time seperti libsecp256k1, sehingga hanya aman untuk pembelajaran di browser.',
    ],
  },
};
