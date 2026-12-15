export interface CodeExampleM6 {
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

export const MODULE6_CODE_EXAMPLES: CodeExampleM6[] = [
  {
    id: 'ecdsa-sign',
    title: 'Penandatanganan ECDSA Deterministik (RFC 6979) & Normalisasi Low-S',
    plainGuide:
      'Penjelasan sederhana: Fungsi secp256k1_ecdsa_sign menerima hash 32-byte transaksi (bukan transaksi mentahnya), membangkitkan angka acak rahasia k secara deterministik lewat RFC 6979 agar k tidak pernah kembar, lalu memaksa nilai s berada di paruh bawah kurva (Low-S) supaya pihak luar tidak bisa membalik tanda tangan (malleability).',
    filePath: 'src/secp256k1.c (libsecp256k1)',
    functionName: 'secp256k1_ecdsa_sign',
    githubUrl: 'https://github.com/bitcoin-core/secp256k1/blob/master/src/secp256k1.c',
    languageNote: 'C (libsecp256k1)',
    originalCode: `int secp256k1_ecdsa_sign(const secp256k1_context* ctx,
                         secp256k1_ecdsa_signature *signature,
                         const unsigned char *msghash32,
                         const unsigned char *seckey,
                         secp256k1_nonce_function noncefp,
                         const void* noncedata) {
    secp256k1_scalar r, s;
    secp256k1_scalar sec, non, msg;
    int ret = 0;
    /* ... muat seckey & msghash32 ... */
    if (noncefp == NULL) {
        noncefp = secp256k1_nonce_function_default; /* RFC 6979 */
    }
    while (1) {
        ret = noncefp(nonce32, msghash32, seckey, NULL, (void*)noncedata, count);
        if (!ret) break;
        secp256k1_scalar_set_b32(&non, nonce32, &overflow);
        if (!overflow && !secp256k1_scalar_is_zero(&non)) {
            if (secp256k1_ecdsa_sig_sign(&ctx->ecmult_gen_ctx, &r, &s, &sec, &msg, &non, NULL)) {
                break;
            }
        }
        count++;
    }
    secp256k1_ecdsa_signature_save(signature, &r, &s); /* otomatis Low-S */
    return ret;
}`,
    simplifiedCode: `// Implementasi TypeScript asli di src/crypto/signatures.ts
const k = generateRfc6979Nonce(privBytes, msgHash32); // HMAC-SHA256 deterministik
const R = pointMul(k, SECP256K1_G);
const r = mod(R.x, SECP256K1_N);
const z = mod(bytesToBigInt(msgHash32), SECP256K1_N);
const sRaw = mod(modInv(k, SECP256K1_N) * (z + r * d), SECP256K1_N);

// Normalisasi Low-S (BIP 62 / BIP 146)
const sLow = sRaw > SECP256K1_N / 2n ? SECP256K1_N - sRaw : sRaw;`,
    originalSummary:
      'Di libsecp256k1 asli, seluruh perkalian skalar dilakukan dengan aritmetika constant-time dan penghapusan memori (secp256k1_memclear) agar tidak bocor lewat analisis waktu/daya CPU.',
    simplifiedSummary:
      'Versi TypeScript di atas menjalankan rumus matematika kurva eliptik 256-bit dan RFC 6979 yang identik secara matematis sehingga hasilnya dapat diverifikasi langsung oleh node Bitcoin.',
  },
  {
    id: 'schnorr-sign',
    title: 'Tanda Tangan Schnorr BIP 340 (64 Byte Tanpa DER)',
    plainGuide:
      'Penjelasan sederhana: Fungsi secp256k1_schnorrsig_sign32 memaksa titik pubkey P dan titik nonce R selalu memiliki koordinat y genap (dengan menegasi kunci privat atau k bila y ganjil), mencampur data acak tambahan aux_rand32 ke tag hash "BIP0340/nonce", lalu menghitung persamaan linear s = k + e·d (mod n) tanpa pembagian invers modular.',
    filePath: 'src/modules/schnorrsig/main_impl.h (libsecp256k1)',
    functionName: 'secp256k1_schnorrsig_sign32',
    githubUrl:
      'https://github.com/bitcoin-core/secp256k1/blob/master/src/modules/schnorrsig/main_impl.h',
    languageNote: 'C (libsecp256k1)',
    originalCode: `/* Ringkasan alur secp256k1_schnorrsig_sign32 (BIP 340) */
secp256k1_ec_pubkey_xonly_serialize(...); // pastikan y(P) genap, negasi d jika ganjil
secp256k1_nonce_function_bip340(nonce32, msg32, seckey, px32, algo16, aux_rand32);
// R = k' * G -> negasi k bila y(R) ganjil agar R punya y genap
// e = H_tagged("BIP0340/challenge", R.x || P.x || msg32) mod n
// s = (k + e * d) mod n
// Output sig64 = R.x (32 byte) || s (32 byte)`,
    simplifiedCode: `// Implementasi tepat BIP 340 di src/crypto/signatures.ts
const P = pointMul(dInput, SECP256K1_G);
const d = (P.y & 1n) === 0n ? dInput : SECP256K1_N - dInput;
const t = xorBytes(bigIntToBytes32(d), taggedHash('BIP0340/aux', auxRand32));
const kPrime = mod(bytesToBigInt(taggedHash('BIP0340/nonce', concatBytes(t, pxBytes, msg32))), n);
const R = pointMul(kPrime, SECP256K1_G);
const k = (R.y & 1n) === 0n ? kPrime : n - kPrime;
const e = mod(bytesToBigInt(taggedHash('BIP0340/challenge', concatBytes(rxBytes, pxBytes, msg32))), n);
const s = mod(k + e * d, n);`,
    originalSummary:
      'Schnorr BIP 340 selalu berukuran tepat 64 byte (atau 65 byte jika flag sighash != 0x00), menghilangkan overhead encoding DER (70–72 byte), dan persamaan linear s = k + e·d memungkinkan penggabungan tanda tangan (MuSig2).',
    simplifiedSummary:
      'Kode TypeScript ini cocok 100% byte-demi-byte dengan Vektor Uji Resmi #0 BIP 340 (d=3, msg=00..00 -> sig e907831f...536c0).',
  },
  {
    id: 'tap-sighash',
    title: 'Menghitung Ringkasan Transaksi Taproot (SignatureHashSchnorr)',
    plainGuide:
      'Penjelasan sederhana: Sebelum ditandatangani, seluruh isi transaksi yang relevan diringkas menjadi 32 byte digest bernama sighash. Pada Taproot (BIP 341), fungsi SignatureHashSchnorr memakai tagged hash "TapSighash" dan ikut mengunci jumlah satoshi serta scriptPubKey semua input agar hardware wallet kebal dari penipuan fee tersembunyi.',
    filePath: 'src/script/interpreter.cpp',
    functionName: 'SignatureHashSchnorr',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/script/interpreter.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `template <typename T>
bool SignatureHashSchnorr(uint256& hash_out,
                          ScriptExecutionData& execdata,
                          const T& tx_to,
                          uint32_t in_pos,
                          uint8_t hash_type,
                          SigVersion sigversion,
                          const PrecomputedTransactionData& cache,
                          MissingDataBehavior mdb)
{
    HashWriter ss = HASHER_TAPSIGHASH;
    ss << uint8_t{0}; // Epoch 0x00
    ss << hash_type;
    ss << tx_to.version;
    ss << tx_to.nLockTime;
    if ((hash_type & SIGHASH_ANYONECANPAY) == 0) {
        ss << cache.m_prevouts_single_hash;
        ss << cache.m_spent_amounts_single_hash;
        ss << cache.m_spent_scripts_single_hash;
        ss << cache.m_sequences_single_hash;
    }
    if ((hash_type & SIGHASH_OUTPUT_MASK) == SIGHASH_ALL) {
        ss << cache.m_outputs_single_hash;
    }
    /* ... spend_type & input_index ... */
    hash_out = ss.GetSHA256();
    return true;
}`,
    simplifiedCode: `// Perhitungan TapSighash (BIP 341) di src/crypto/signatures.ts
const parts = [0x00, sighashTypeByte, nVersionLE, nLocktimeLE];
if (!anyoneCanPay) {
  parts.push(shaPrevouts, shaAmounts, shaScriptPubKeys, shaSequences);
}
if (baseFlag === 'DEFAULT' || baseFlag === 'ALL') {
  parts.push(shaOutputs);
}
parts.push(spendType, anyoneCanPay ? singleInputDetails : inputIndexLE);
const sighash = taggedHash('TapSighash', concatBytes(...parts));`,
    originalSummary:
      'Bitcoin Core menyimpan hasil hash input dan output bersama di PrecomputedTransactionData sehingga transaksi beratus-ratus input hanya di-hash satu kali (kompleksitas O(n), bukan kuadrat O(n²)).',
    simplifiedSummary:
      'Simulator Sighash di modul ini memecah setiap field preimage secara visual agar Anda bisa melihat bagian transaksi mana yang terbuka vs terkunci saat flag diubah.',
  },
];

export interface QuizQuestionM6 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE6_QUIZ: QuizQuestionM6[] = [
  {
    id: 'm6-q1',
    question:
      'Apa yang sebenarnya ditandatangani oleh kunci privat pengirim saat membuat transaksi Bitcoin (ECDSA maupun Schnorr)?',
    options: [
      'Alamat Bitcoin penerima secara langsung tanpa melibatkan nilai transaksi',
      'Hash 32-byte dari rangkuman struktur transaksi yang disebut sighash (ditentukan oleh flag seperti SIGHASH_ALL atau SIGHASH_NONE)',
      'Seed phrase 12 kata milik pengirim yang dienkripsi dengan AES-256',
      'Seluruh isi blockchain dari Blok Genesis sampai blok terbaru',
    ],
    correctIndex: 1,
    explanation:
      'Tanda tangan selalu mengikat digest 32-byte bernama sighash. Dengan flag standar SIGHASH_ALL (atau SIGHASH_DEFAULT pada Taproot), seluruh input, output tujuan, dan nilai satoshi ikut masuk ke sighash sehingga tidak dapat diubah di jalan.',
  },
  {
    id: 'm6-q2',
    question:
      'Mengapa standar RFC 6979 (pada ECDSA) dan aturan nonce BIP 340 (pada Schnorr) sangat krusial terkait nilai rahasia k (nonce)?',
    options: [
      'Agar ukuran file dompet menjadi setengah kali lebih kecil',
      'Karena jika angka acak k yang sama sampai dipakai dua kali untuk dua pesan berbeda, siapa pun dapat menghitung dan mencuri kunci privat asli dari kedua tanda tangan tersebut secara aljabar',
      'Supaya tanda tangan hanya berlaku selama 10 menit di mempool',
      'Karena node Bitcoin hanya menerima nilai k berupa bilangan genap kelipatan 100',
    ],
    correctIndex: 1,
    explanation:
      'Baik pada ECDSA maupun Schnorr, dua tanda tangan berbeda yang memakai nonce k identik menghasilkan nilai r (R.x) sama, yang memungkinkan penyerang menyelesaikan persamaan linear untuk membongkar nilai k dan langsung memperoleh kunci privat d.',
  },
  {
    id: 'm6-q3',
    question:
      'Apa keunggulan teknis utama skema Schnorr (BIP 340) pada Taproot dibandingkan skema ECDSA lama?',
    options: [
      'Schnorr berukuran tetap 64 byte (tanpa encoding DER) dan bersifat linear sehingga beberapa kunci serta tanda tangan dapat digabung menjadi satu kunci & satu tanda tangan (MuSig2) serta mendukung verifikasi batch',
      'Schnorr meniadakan penggunaan kurva eliptik secp256k1 dan menggantinya dengan RSA 2048-bit',
      'Schnorr otomatis mengenkripsi jumlah satoshi transaksi agar tidak terlihat di block explorer',
      'Schnorr mengizinkan pengiriman koin tanpa memerlukan kunci privat sama sekali',
    ],
    correctIndex: 0,
    explanation:
      'Persamaan Schnorr s = k + e·d bersifat linear (penjumlahan biasa tanpa invers modular k⁻¹), menghasilkan 64 byte ringkas (atau 65 byte jika sighash non-default), mendukung tanda tangan multisig agregat yang tampak seperti transaksi tunggal di blockchain, serta bisa diverifikasi massal (batch verification).',
  },
];
