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
  8: {
    moduleId: 8,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 8 (Mempool, Biaya & Weight)',
    intro:
      'Logika pemilihan blok, perhitungan fee rate sat/kvB, validasi 5 aturan BIP 125 Replace-By-Fee, dan skor paket ancestor CPFP mengikuti implementasi resmi Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'CFeeRate::GetFee',
        filePath: 'src/policy/feerate.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/policy/feerate.cpp',
        role: 'Menghitung biaya satoshi dari ukuran transaksi (vByte) dan laju biaya per 1.000 vByte (sat/kvB), memastikan transaksi kecil ber-rate > 0 tidak bernilai 0 satoshi.',
      },
      {
        symbol: 'IsRBFOptIn & PaysForRBF',
        filePath: 'src/policy/rbf.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/policy/rbf.cpp',
        role: 'Memverifikasi sinyal opt-in nSequence <= 0xfffffffd (BIP 125 Rule 1) serta memastikan biaya pengganti menutup total fee transaksi yang digusur ditambah incremental relay fee.',
      },
      {
        symbol: 'CTxMemPoolEntry & BlockAssembler::addPackageTxs',
        filePath: 'src/txmempool.cpp & src/node/miner.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/txmempool.cpp',
        role: 'Melacak gabungan biaya dan ukuran seluruh induk belum terkonfirmasi (GetModFeesWithAncestors / GetSizeWithAncestors) agar CPFP dapat menaikkan prioritas paket transaksi.',
      },
    ],
    standards: [
      {
        code: 'BIP 125',
        title: 'Opt-in Full Replace-by-Fee Signaling',
        summary:
          'Menetapkan lima syarat resmi agar node mempool menerima penggantian transaksi yang belum terkonfirmasi, termasuk batas maksimal 100 transaksi terganti.',
      },
      {
        code: 'BIP 141',
        title: 'MAX_BLOCK_WEIGHT = 4.000.000 WU',
        summary:
          'Menetapkan batas kapasitas blok sebesar 4 juta Weight Unit (1 juta vByte) yang menjadi dasar persaingan fee rate di mempool.',
      },
    ],
    exactMatches: [
      'Rumus CFeeRate, batas MAX_BIP125_RBF_SEQUENCE = 0xfffffffd, maksimal 100 transaksi tergusur, serta pembulatan incremental relay fee per vByte mengikuti src/policy/rbf.cpp dan src/policy/feerate.cpp.',
      'Pemilihan kandidat blok pada simulator memakai skor paket ancestor dinamis: (total fee rantai induk) dibagi (total vByte rantai induk) sebagaimana logika BlockAssembler.',
    ],
    learningAdjustments: [
      'Tab Antrean Mempool memakai kapasitas mini-blok (400–1.600 vB) agar persaingan ruang blok dan efek CPFP dapat diamati dengan 6–7 transaksi tanpa harus membuat ribuan transaksi simulasi.',
    ],
  },
  9: {
    moduleId: 9,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 9 (Konsensus PoW & Penambangan)',
    intro:
      'Semua verifikasi header blok 80-byte, konversi format padat nBits (SetCompact / GetCompact), penyesuaian kesulitan 2.016 blok dengan pembatasan 4×, serta perhitungan subsidi halving mengikuti kode sumber asli Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'CheckProofOfWork & CBlockHeader',
        filePath: 'src/pow.cpp & src/primitives/block.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/pow.cpp',
        role: 'Memvalidasi bahwa nBits bukan bilangan negatif/overflow maupun melebihi powLimit, lalu memastikan double-SHA256 header blok 80-byte bernilai <= target 256-bit.',
      },
      {
        symbol: 'arith_uint256::SetCompact / GetCompact',
        filePath: 'src/arith_uint256.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/arith_uint256.cpp',
        role: 'Mengubah field nBits 32-bit menjadi bilangan bulat 256-bit (mantisa × 256^(eksponen − 3)) beserta pengecekan flag tanda negatif dan bit overflow.',
      },
      {
        symbol: 'CalculateNextWorkRequired',
        filePath: 'src/pow.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/pow.cpp',
        role: 'Menghitung target baru setiap 2.016 blok berdasarkan rasio waktu aktual terhadap target 1.209.600 detik (2 minggu), dengan batas clamp [1/4×, 4×].',
      },
      {
        symbol: 'GetBlockSubsidy',
        filePath: 'src/validation.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/validation.cpp',
        role: 'Menghitung imbalan blok baru dalam satuan satoshi memakai pergeseran bit bulat (50 * COIN) >> halvings dan mengembalikannya ke 0 setelah 64 kali halving.',
      },
    ],
    standards: [
      {
        code: 'Consensus PoW',
        title: '80-Byte Block Header & SHA-256d Target Check',
        summary:
          'Setiap header berisi 6 field little-endian (4B nVersion, 32B hashPrevBlock, 32B hashMerkleRoot, 4B nTime, 4B nBits, 4B nNonce) yang di-hash dua kali lalu dibandingkan sebagai uint256.',
      },
      {
        code: 'Difficulty Retarget',
        title: 'Epoch 2.016 Blok (nTargetTimespan = 1.209.600s)',
        summary:
          'Aturan Satoshi yang memakai selisih waktu blok n − 2016 hingga n − 1 (off-by-one 2.015 interval historis) dengan pembatasan perubahan maksimal 4× per epoch.',
      },
    ],
    exactMatches: [
      'Verifikasi Blok Genesis #0 pada simulator menggunakan 80 byte header asli (timestamp 1231006505, nBits 0x1d00ffff, nonce 2083236893) dan menghasilkan hash persis 000000000019d668...8ce26f.',
      'Fungsi SetCompact/GetCompact, batas clamp [302.400, 4.838.400] detik pada CalculateNextWorkRequired, dan operasi right-shift integer pada GetBlockSubsidy identik dengan Bitcoin Core.',
    ],
    learningAdjustments: [
      'Pada tab Penambangan Live di browser, mesin penambang menyediakan preset target Sandbox (nBits seperti 0x200fffff atau 0x1f0fffff) agar blok sah bisa ditemukan CPU browser dalam hitungan milidetik hingga detik, sementara target Mainnet modern membutuhkan miliaran triliun hash per detik oleh perangkat ASIC.',
    ],
  },
  10: {
    moduleId: 10,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 10 (Validasi Blok & Konsensus)',
    intro:
      'Pipeline audit blok tiga tahap (CheckBlock, ContextualCheckBlock, ConnectBlock), perhitungan Merkle root dengan deteksi mutasi CVE-2012-2459, serta pemilihan rantai terbaik berbasis nChainWork mengacu langsung pada kode sumber Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'AcceptBlockHeader, CheckBlock & ContextualCheckBlock',
        filePath: 'src/validation.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/v28.0/src/validation.cpp',
        role: 'Memisahkan cek header (PoW, nBits, nTime > MTP), cek bebas konteks (Merkle root, ukuran pra-witness TX_NO_WITNESS, 1 coinbase, legacy SigOps), dan cek kontekstual induk (IsFinalTx nLockTime + BIP 113, BIP 34, witness commitment BIP 141, serta bobot penuh GetBlockWeight <= 4.000.000 WU).',
      },
      {
        symbol: 'Chainstate::ConnectBlock & ActivateBestChain',
        filePath: 'src/validation.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/v28.0/src/validation.cpp',
        role: 'Di dalam loop transaksi: memvalidasi input terhadap CCoinsViewCache (CheckTxInputs), menguji BIP 68 SequenceLocks, menghitung GetTransactionSigOpCost <= 80.000, memanggil CheckInputScripts (eksekusi sinkron saat CCheckQueue::HasThreads() false / pvChecks == nullptr, atau masukkan ke vChecks untuk control.Add saat HasThreads() true), lalu menjalankan UpdateCoins di cache sementara (termasuk coinbase i=0). Setelah loop: menegakkan batas reward coinbase (bad-cb-amount), menunggu control.Wait(), lalu menulis undo data (WriteUndoDataForBlock) untuk DisconnectBlock saat reorg sebelum flush via ConnectTip.',
      },
      {
        symbol: 'BlockMerkleRoot',
        filePath: 'src/consensus/merkle.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/consensus/merkle.cpp',
        role: 'Menghitung akar Merkle dari daftar TXID dan menandai flag mutated apabila ditemukan pasangan node identik berdampingan (mitigasi CVE-2012-2459).',
      },
      {
        symbol: 'GetBlockProof',
        filePath: 'src/chain.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/chain.cpp',
        role: 'Menghitung ekspektasi jumlah hash per blok (~target / (target + 1)) + 1 untuk diakumulasikan ke nChainWork tiap blok.',
      },
    ],
    standards: [
      {
        code: 'BIP 34 & BIP 113',
        title: 'Coinbase Block Height & Median-Time-Past',
        summary:
          'Menetapkan kewajiban menyisipkan tinggi blok di awal scriptSig coinbase (BIP 34) serta menjadikan median 11 blok terakhir sebagai batas waktu konsensus (BIP 113).',
      },
      {
        code: 'CVE-2012-2459',
        title: 'Merkle Tree Duplicate-Hash Mutation Guard',
        summary:
          'Mencegah penyerang membuat dua blok berbeda dengan Merkle root identik lewat duplikasi transaksi terakhir sebelum di-hash.',
      },
    ],
    exactMatches: [
      'BlockMerkleRoot dijalankan memakai SHA-256d asli beserta deteksi node kembar berdampingan (mutated = true) persis seperti src/consensus/merkle.cpp.',
      'Rumus GetBlockProof (~bnTarget / (bnTarget + 1)) + 1 memakai aritmetika BigInt 256-bit yang identik dengan src/chain.cpp.',
      'Konstanta MAX_BLOCK_WEIGHT (4.000.000 WU), MAX_BLOCK_SIGOPS_COST (80.000), COINBASE_MATURITY (100), dan kode penolakan BlockValidationState mengikuti Bitcoin Core.',
    ],
    learningAdjustments: [
      'Pada tab Pipeline Validasi, kondisi UTXO set dan transaksi dalam blok disimulasikan melalui parameter interaktif agar berbagai jenis penolakan (inflasi coinbase, maturitas < 100 blok, mutasi Merkle, MTP terlalu tua) dapat diuji instan di browser tanpa mengunduh blockchain 600+ GB.',
    ],
  },
  11: {
    moduleId: 11,
    title: 'Referensi Bitcoin Core & Standar Resmi · Modul 11 (Jaringan P2P & Penemuan Peer)',
    intro:
      'Format framing pesan P2P v1 24-byte (magic bytes + checksum SHA-256d), pemetaan bucket AddrMan berbasis subnet /16, alokasi 10 outbound + 115 inbound, penghematan bandwidth BIP 152 Compact Blocks, serta spesifikasi Transport v2 BIP 324 merujuk kode sumber Bitcoin Core; di simulator ini AddrMan adalah model sederhana dan BIP 324 hanya konsep diagram (lihat docs/SIMULATOR_LIMITATIONS.md).',
    coreFunctions: [
      {
        symbol: 'V1Transport::SerializeMessage & CMessageHeader',
        filePath: 'src/net.cpp & src/protocol.h',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/net.cpp',
        role: 'Membungkus payload P2P dengan header 24 byte: magic bytes jaringan (0xf9beb4d9 Mainnet), 12 byte ASCII command, 4 byte panjang payload LE, dan 4 byte awal SHA-256d(payload).',
      },
      {
        symbol: 'CAddrMan::GetNewBucket / GetTriedBucket',
        filePath: 'src/addrman.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/addrman.cpp',
        role: 'Mengelompokkan IP calon peer ke dalam 1.024 bucket New dan 256 bucket Tried memakai kunci rahasia node + grup subnet /16 untuk menangkal Eclipse Attack.',
      },
      {
        symbol: 'CBlockHeaderAndShortTxIDs',
        filePath: 'src/blockencodings.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/blockencodings.cpp',
        role: 'Mengemas blok baru menjadi header 80-byte + daftar short TXID 6-byte berbasis SipHash-2-4 (BIP 152) guna memangkas bandwidth propagasi blok.',
      },
      {
        symbol: 'V2Transport (ElligatorSwift + ChaCha20-Poly1305)',
        filePath: 'src/net.cpp & src/bip324.cpp',
        githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/bip324.cpp',
        role: 'Menyediakan enkripsi oportunistik antar peer modern tanpa sertifikat terpusat sesuai BIP 324.',
      },
    ],
    standards: [
      {
        code: 'BIP 152 & BIP 155',
        title: 'Compact Block Relay & addrv2 Peer Addresses',
        summary:
          'BIP 152 menurunkan ukuran propagasi blok hingga ~98%, sementara BIP 155 memperluas format pesan addr untuk alamat Tor v3 dan I2P.',
      },
      {
        code: 'BIP 324',
        title: 'Version 2 P2P Encrypted Transport Protocol',
        summary:
          'Mengenkripsi dan menyamarkan seluruh lalu lintas P2P Bitcoin agar tahan penyadapan pasif dan serangan manipulasi paket.',
      },
    ],
    exactMatches: [
      'Magic bytes (Mainnet 0xf9beb4d9, Testnet3 0x0b110907, Signet 0x0a03cf40), panjang field header 24 byte, dan checksum 4 byte pertama SHA-256d(payload) dihitung 100% asli.',
      'Konstanta pembagian koneksi Bitcoin Core (8 outbound full-relay + 2 block-relay-only + 115 inbound = 125 total) dan parameter ukuran BIP 152 sesuai kode resmi.',
    ],
    learningAdjustments: [
      'Pemetaan bucket AddrMan pada simulator memakai SHA-256 atas subnet /16 dan alamat IP agar deterministik di browser (menggantikan hash SipHash/CHashWriter dengan nKey lokal di runtime Bitcoin Core).',
    ],
  },
  12: {
    moduleId: 12,
    title: 'Referensi Spesifikasi BOLT & Bitcoin Core · Modul 12 (Lightning & Layer 2)',
    intro:
      'Mekanisme Payment Channel 2-of-2, Commitment Transaction yang dapat dicabut (LN-Penalty), HTLC berbasis SHA-256 + penurunan CLTV, serta evolusi Simple Taproot Channel mengikuti spesifikasi resmi Lightning BOLTs serta primitif Script/SegWit/Taproot Bitcoin Core.',
    coreFunctions: [
      {
        symbol: 'BOLT #2 (Channel Establishment & Reserve)',
        filePath: '02-peer-protocol.md',
        githubUrl: 'https://github.com/lightning/bolts/blob/master/02-peer-protocol.md',
        role: 'Mengatur protokol open_channel, accept_channel, funding_created, serta kewajiban menahan channel_reserve_satoshis (1%) guna mencegah kecurangan saldo nol.',
      },
      {
        symbol: 'BOLT #3 (to_local CSV & Revocation Script)',
        filePath: '03-transactions.md',
        githubUrl: 'https://github.com/lightning/bolts/blob/master/03-transactions.md',
        role: 'Mendefinisikan skrip asimetris OP_IF <revocationpubkey> OP_ELSE <to_self_delay> OP_CSV OP_DROP <local_delayedpubkey> OP_ENDIF OP_CHECKSIG sebagai fondasi LN-Penalty.',
      },
      {
        symbol: 'BOLT #3 / #4 (HTLC & Sphinx Onion Routing)',
        filePath: '03-transactions.md & 04-onion-routing.md',
        githubUrl: 'https://github.com/lightning/bolts/blob/master/04-onion-routing.md',
        role: 'Mengikat pembayaran multi-hop terhadap payment_hash = SHA256(preimage) dengan pengurangan cltv_expiry_delta per hop secara atomik.',
      },
      {
        symbol: 'BIP 340 / 341 & Simple Taproot Channels',
        filePath: '02-peer-protocol.md & BIP 341',
        githubUrl: 'https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki',
        role: 'Menggantikan output P2WSH multisig 2-of-2 menjadi alamat Taproot bc1p memakai MuSig2 sehingga penutupan kooperatif (~111 vB) menyatu dengan transaksi reguler.',
      },
    ],
    standards: [
      {
        code: 'BOLT #2 & #3',
        title: 'Lightning Network Channel & Transaction Formats',
        summary:
          'Menetapkan format Commitment Transaction, skrip pencabutan state lama, serta kontrak HTLC di atas SegWit Bitcoin.',
      },
      {
        code: 'BOLT #11 & PTLC',
        title: 'Lightning Invoices & Taproot Point Time-Locked Contracts',
        summary:
          'BOLT #11 membakukan invoice Bech32 (lnbc...), sedangkan PTLC memanfaatkan adaptor signature Schnorr untuk mencegah korelasi hash antar hop.',
      },
    ],
    exactMatches: [
      'Payment Hash H = SHA256(R) dan Commitment Revocation Hash pada simulator dihitung menggunakan implementasi SHA-256 asli (FIPS 180-4) di browser.',
      'Kewajiban channel_reserve_satoshis 1%, arah penurunan batas blok CLTV per hop, dan ukuran transaksi SegWit/Taproot mengikuti BOLT #2 dan #3.',
    ],
    learningAdjustments: [
      'Simulator mengabstraksikan pembuatan tanda tangan MuSig2/ECDSA antar-peer dan penyiaran raw tx hex lengkap agar perilaku state machine kanal, LN-Penalty Watchtower, serta alur HTLC multi-hop dapat diuji secara langsung.',
    ],
  },
};
