# Rencana Audit, Perbaikan, dan Implementasi --- Laboratorium Bitcoin

**Repositori:** https://github.com/merupakan4168-max/belajar-bitcoin\
**Website:** https://belajar-bitcoin-one.vercel.app/\
**Dokumen:** Rencana teknis untuk pengembangan 12 modul\
**Status:** Rekomendasi berdasarkan peninjauan kode dan konten
repositori publik. Belum merupakan hasil pengujian runtime menyeluruh.

------------------------------------------------------------------------

## 1. Tujuan dokumen

Dokumen ini mengubah hasil audit menjadi pekerjaan implementasi yang
dapat diberikan kepada AI coding agent atau developer.

Tujuan akhirnya:

1.  Materi setiap modul akurat terhadap spesifikasi Bitcoin.
2.  Simulasi membedakan proses edukatif dari implementasi protokol
    sesungguhnya.
3.  Algoritma penting memiliki test vector dan automated test.
4.  Perubahan tidak merusak modul lain.
5.  Pengguna memahami batasan setiap simulator.
6.  Dokumentasi proyek menjelaskan arsitektur, sumber spesifikasi, dan
    cara menguji aplikasi.

### Prinsip wajib

-   **Jangan mengklaim kompatibel dengan Bitcoin Core** jika
    implementasinya hanya pendekatan edukatif.
-   Bedakan **consensus rules**, **mempool policy**, dan **wallet
    behavior**.
-   Gunakan spesifikasi BIP/BOLT dan test vector resmi sebagai acuan.
-   Jangan mengubah hasil algoritma hanya agar cocok dengan tampilan
    simulator.
-   Untuk fitur yang belum lengkap, tampilkan label batasan secara
    eksplisit.
-   Jangan pernah meminta pengguna memasukkan private key atau seed yang
    menyimpan dana sungguhan.

------------------------------------------------------------------------

## 2. Kondisi awal dan batas audit

Audit sebelumnya meninjau struktur aplikasi, konten modul, dan sejumlah
implementasi di `src/`. Temuan di bawah adalah titik awal kerja, bukan
jaminan bahwa seluruh file atau seluruh jalur eksekusi sudah diperiksa.

### Temuan lintas proyek

  -----------------------------------------------------------------------
  Area                    Temuan awal             Tindakan
  ----------------------- ----------------------- -----------------------
  Hashing                 `sha256()` memanggil    Pisahkan jalur cepat
                          `sha256WithTrace()`     dan jalur trace

  Test                    Belum terlihat test     Tambahkan automated
                          suite/script test yang  test
                          memadai                 

  Lazy loading            Sebagian simulator      Audit bundle dan
                          lazy-loaded, glossary   lazy-load komponen
                          masih statis            berat

  README                  Masih generik           Tulis dokumentasi
                                                  proyek yang spesifik

  Akurasi                 Ada beberapa simulator  Labeli mode edukatif
                          yang disederhanakan     dan batasannya

  Progress                Progress/kuis memakai   Jelaskan bahwa data
                          `localStorage`          lokal pada
                                                  browser/perangkat
  -----------------------------------------------------------------------

### Catatan tentang klaim

Beberapa bagian yang ditemukan perlu diperlakukan sebagai **simulasi**,
bukan validator protokol lengkap. Contohnya:

-   `OP_CHECKSIG` pada Script simulator menggunakan flag
    `context.simulateValidSig`, bukan selalu memverifikasi signature
    terhadap sighash transaksi.
-   Short ID Compact Block pada P2P simulator pernah dibentuk dari
    SHA-256d contoh, sedangkan BIP 152 memakai SipHash-2-4 dengan kunci
    yang diturunkan dari block header dan nonce.
-   Model revocation Lightning dan penyitaan saldo perlu diperbaiki agar
    tidak memberi kesan bahwa seluruh saldo kanal otomatis disita.
-   Mining simulator menggunakan target sandbox untuk menghindari
    browser bekerja terlalu berat; hal tersebut harus dinyatakan kepada
    pengguna.
-   Evaluasi RBF perlu membedakan Opt-in RBF dari Full-RBF dan
    menjelaskan bahwa kebijakan mempool bukan aturan konsensus.

------------------------------------------------------------------------

## 3. Arsitektur target yang disarankan

Pisahkan setiap modul menjadi tiga lapisan yang terlihat jelas bagi
pengguna:

### A. Konsep

Penjelasan intuitif, istilah, diagram, contoh, dan tujuan mekanisme.

### B. Simulasi edukatif

Model yang disederhanakan agar mudah dipelajari. Semua asumsi, batasan,
dan bagian yang disimulasikan harus dinyatakan.

### C. Implementasi protokol

Algoritma yang mengikuti spesifikasi tertentu, disertai:

-   Referensi BIP/BOLT.
-   Versi atau revisi spesifikasi yang digunakan.
-   Test vector resmi.
-   Pengujian edge case.
-   Pernyataan eksplisit mengenai bagian yang belum didukung.

Jangan menyatukan ketiga lapisan tersebut dalam satu label "validasi
Bitcoin".

### Istilah UI yang konsisten

Gunakan label berikut:

-   **Edukasi:** model sederhana untuk memahami konsep.
-   **Implementasi parsial:** beberapa aturan protokol sudah diterapkan,
    tetapi belum lengkap.
-   **Uji vektor:** hasil dibandingkan dengan test vector spesifikasi.
-   **Bukan validator Bitcoin Core:** tidak menjamin transaksi/blok
    diterima node Bitcoin Core.
-   **Kebijakan node:** dapat berbeda dari aturan konsensus.

------------------------------------------------------------------------

## 4. Rencana perbaikan per modul

# Modul 1 --- SHA-256, SHA-256d, HASH160

**File utama:** `src/crypto/hash.ts`\
**Prioritas:** Tinggi --- performa dan kejelasan konsep.

### Temuan

Fungsi `sha256(inputBytes)` memanggil `sha256WithTrace(inputBytes)` lalu
mengambil `digestBytes`. Jalur hash biasa dengan demikian ikut membangun
data trace yang hanya dibutuhkan oleh visualisasi.

### Penerapan

1.  Pisahkan implementasi inti kompresi SHA-256 dari pembuat trace.
2.  Buat API hasil ringkas, misalnya `sha256Fast(inputBytes)`.
3.  Pertahankan `sha256WithTrace(inputBytes)` untuk UI pembelajaran.
4.  Pastikan kedua API menggunakan primitive inti yang sama agar tidak
    terjadi perbedaan hasil.
5.  Gunakan jalur cepat pada mining, transaksi, Merkle Tree, dan semua
    operasi internal yang tidak menampilkan trace.
6.  Gunakan jalur trace hanya ketika pengguna membuka detail proses
    hash.
7.  Dokumentasikan perbedaan TXID dan WTXID:
    -   TXID: hash transaksi tanpa witness serialization.
    -   WTXID: hash transaksi dengan witness serialization.
8.  Perjelas bahwa avalanche effect adalah sifat statistik; perubahan
    input tidak menjamin tepat 50% bit output berubah.

### Pengujian wajib

-   SHA-256 dari string kosong.
-   SHA-256 dari `abc`.
-   Vektor panjang lebih dari satu blok.
-   Vektor padding tepat pada batas blok.
-   SHA-256d.
-   HASH160.
-   Hash header Genesis Block.
-   Bandingkan `sha256Fast()` dan `sha256WithTrace()` untuk seluruh
    vektor.

### Kriteria selesai

-   Hasil kedua jalur identik untuk semua test vector.
-   Jalur cepat tidak membangun array trace.
-   Simulator mining tidak memakai fungsi trace.
-   UI menjelaskan bahwa avalanche effect bukan angka deterministik 50%.

------------------------------------------------------------------------

# Modul 2 --- Private Key, Public Key, secp256k1

**File utama:** `src/crypto/secp256k1.ts`\
**Prioritas:** Tinggi --- ketepatan matematika dan batas keamanan.

### Temuan

Operasi kurva menggunakan JavaScript `BigInt`. Pendekatan ini sesuai
untuk demonstrasi, tetapi tidak menjamin constant-time execution seperti
library kriptografi yang dirancang untuk penggunaan produksi.

### Penerapan

1.  Pisahkan contoh kurva miniatur dari secp256k1 asli.
2.  Beri label jelas pada setiap parameter kurva yang digunakan.
3.  Tambahkan validasi private key:
    -   Harus berupa integer.
    -   Harus lebih besar dari nol.
    -   Harus lebih kecil dari order kurva `n`.
4.  Tambahkan validasi public key:
    -   Format compressed/uncompressed.
    -   Koordinat berada pada rentang field.
    -   Titik benar-benar berada pada kurva.
    -   Titik bukan titik tak hingga untuk public key biasa.
5.  Jelaskan proses scalar multiplication `Q = dG`.
6.  Jelaskan bahwa keamanan berasal dari sulitnya menyelesaikan Elliptic
    Curve Discrete Logarithm Problem secara komputasional.
7.  Beri peringatan bahwa kode edukatif berbasis BigInt bukan wallet
    atau sistem penyimpanan private key.
8.  Jangan menyimpan private key contoh di `localStorage`, log,
    analytics, atau URL.

### Pengujian wajib

-   Private key `0` ditolak.
-   Private key `n` ditolak.
-   Private key `1` menghasilkan generator `G`.
-   Public key compressed dan uncompressed mewakili titik yang sama.
-   Public key di luar kurva ditolak.
-   Uji beberapa vektor secp256k1 dari sumber tepercaya.

### Kriteria selesai

-   Batas validitas private key dan public key diuji.
-   UI membedakan kurva miniatur dan kurva asli.
-   Tidak ada klaim keamanan produksi untuk implementasi edukatif.

------------------------------------------------------------------------

# Modul 3 --- Format Alamat Bitcoin

**File utama:** `src/crypto/address.ts`\
**Prioritas:** Tinggi --- validasi encoding dan jaringan.

### Temuan

Modul sudah membahas P2PKH, P2SH, SegWit, Bech32, Bech32m, dan Taproot.
Perlu dipastikan bahwa tiap jenis output menggunakan payload yang benar
dan parameter jaringan yang sesuai.

### Penerapan

1.  Gunakan konfigurasi jaringan eksplisit:
    -   Mainnet.
    -   Testnet.
    -   Regtest.
    -   Jika didukung, signet.
2.  Jangan menanam prefix mainnet langsung di fungsi parser generik.
3.  Bedakan payload:
    -   P2PKH: HASH160(public key).
    -   P2SH: HASH160(redeem script).
    -   P2WPKH: HASH160(public key).
    -   P2WSH: SHA256(witness script).
    -   P2TR: output key x-only hasil TapTweak.
4.  Validasi checksum Bech32 dan Bech32m.
5.  Validasi witness version dan panjang witness program.
6.  Jelaskan bahwa alamat adalah representasi tujuan pembayaran, bukan
    identitas akun atau public key secara universal.
7.  Tampilkan scriptPubKey yang terkait dengan alamat.

### Pengujian wajib

-   Test vector BIP 173.
-   Test vector BIP 350.
-   Alamat valid dan checksum rusak.
-   HRP mainnet dan testnet.
-   Witness version yang tidak didukung.
-   Panjang witness program tidak valid.
-   Round-trip encode/decode.

### Kriteria selesai

-   Alamat tidak salah jaringan.
-   Semua tipe output memakai payload yang sesuai.
-   Error checksum dan format ditampilkan secara spesifik.

------------------------------------------------------------------------

# Modul 4 --- Transaction dan UTXO

**File utama:** `src/crypto/tx.ts`\
**File pendukung:** konten dan simulator Modul 4\
**Prioritas:** Sangat tinggi.

### Temuan

Parser transaksi sudah menguraikan struktur penting, tetapi parser bukan
validator konsensus. Klasifikasi alamat juga harus menerima konfigurasi
jaringan. Dust threshold tidak boleh diperlakukan sebagai aturan
konsensus universal.

### Penerapan

1.  Pisahkan fungsi:
    -   `parseRawTransaction()`: parsing serialization.
    -   `decodeTransaction()`: menyajikan data hasil parsing.
    -   `validateTransactionStructure()`: memeriksa struktur dasar.
    -   `validateTransactionConsensus()`: hanya jika benar-benar
        menerapkan aturan konsensus yang diperlukan.
2.  Tambahkan pemeriksaan CompactSize:
    -   Encoding kanonis.
    -   Batas panjang.
    -   Pencegahan overflow.
3.  Validasi jumlah input/output dan batas ukuran data.
4.  Validasi nilai output terhadap rentang `MAX_MONEY` dan jumlah total
    output.
5.  Bedakan TXID dan WTXID.
6.  Hitung base size, total size, weight, dan vsize dengan benar.
7.  Pisahkan pemeriksaan dust sebagai **mempool policy**.
8.  Jadikan dust threshold bergantung pada output type dan dust relay
    fee.
9.  Jelaskan UTXO sebagai output transaksi yang belum dibelanjakan;
    input transaksi mereferensikan outpoint sebelumnya.
10. Tambahkan skenario double-spend, input tidak ditemukan, nilai
    input/output, fee, dan change.
11. Klasifikasi scriptPubKey harus menerima parameter jaringan.

### Pengujian wajib

-   Transaksi legacy tanpa witness.
-   Transaksi SegWit.
-   TXID berbeda dari WTXID pada transaksi yang memiliki witness.
-   CompactSize kanonis dan non-kanonis.
-   Output bernilai nol dan nilai di luar rentang.
-   Total output melebihi batas uang.
-   Input ganda.
-   Dust threshold untuk beberapa tipe output.
-   Transaksi dengan serialization malformed.

### Kriteria selesai

-   Parser tidak mengklaim sebagai validator penuh.
-   Network parameter eksplisit.
-   Dust ditandai sebagai policy, bukan consensus.
-   Semua perhitungan fee/weight memiliki test vector.

------------------------------------------------------------------------

# Modul 5 --- Bitcoin Script

**File utama:** `src/crypto/script.ts`\
**Prioritas:** Kritis.

### Temuan

`OP_CHECKSIG` menggunakan `context.simulateValidSig` setelah pemeriksaan
format public key dan signature. Ini adalah simulasi, bukan verifikasi
tanda tangan lengkap terhadap sighash transaksi.

### Penerapan

1.  Pisahkan dua mode:
    -   `educational`: hasil signature dapat disimulasikan dengan
        kontrol UI.
    -   `verified`: hasil signature berasal dari verifier kriptografi
        sesungguhnya.
2.  Untuk mode verified, hubungkan Script dengan implementasi signature
    dan sighash Modul 6.
3.  Pastikan sighash dihitung sesuai jenis transaksi:
    -   Legacy.
    -   SegWit v0.
    -   Taproot/Tapscript.
4.  Dokumentasikan opcode yang didukung dan tidak didukung.
5.  Implementasikan atau jelaskan batasan:
    -   Stack limits.
    -   Script size.
    -   Element size.
    -   Minimal push/number encoding.
    -   Conditional execution.
    -   Disabled/reserved opcodes.
    -   Signature encoding.
6.  Pastikan semantik `OP_CHECKSIG` dan `OP_CHECKSIGVERIFY` benar.
7.  Uji CLTV dan CSV terhadap transaction context yang sesuai.
8.  Jangan menyebut interpreter sebagai replika Bitcoin Core kecuali
    aturan konsensus yang relevan benar-benar cocok.

### Pengujian wajib

-   Script sederhana yang berhasil dan gagal.
-   Stack underflow.
-   Negative zero / CastToBool.
-   Minimal ScriptNum.
-   CLTV dengan locktime type yang tidak cocok.
-   CSV dengan sequence disable flag/type/mask.
-   Signature valid dan invalid terhadap sighash.
-   Script yang melampaui batas.

### Kriteria selesai

-   UI menunjukkan apakah signature benar-benar diverifikasi atau
    disimulasikan.
-   Daftar opcode yang didukung dapat dilihat pengguna.
-   Error memiliki nama dan penjelasan yang konsisten.

------------------------------------------------------------------------

# Modul 6 --- ECDSA, Schnorr, Signature, Sighash

**File utama:** `src/crypto/signatures.ts`\
**Prioritas:** Kritis.

### Temuan

Modul telah mencakup ECDSA, RFC 6979, Low-S, Schnorr BIP 340, tagged
hash, dan sighash. Audit awal menemukan bahwa `generateRfc6979Nonce()`
perlu diperiksa terhadap proses `bits2octets` RFC 6979.

### Penerapan

1.  Implementasikan konversi `bits2octets` sesuai RFC 6979.
2.  Periksa proses HMAC state update untuk RFC 6979 secara menyeluruh.
3.  Jangan hanya menguji satu signature contoh.
4.  Tambahkan seluruh vektor uji BIP 340.
5.  Validasi:
    -   Nilai `r` dan `s`.
    -   Range scalar.
    -   Public key.
    -   Signature length.
    -   Invalid message/signature.
6.  Jelaskan konteks Low-S secara tepat; jangan menyajikannya sebagai
    aturan universal tanpa membedakan consensus dan policy.
7.  Pisahkan sighash legacy, SegWit v0, dan Taproot.
8.  Dokumentasikan sighash flag yang didukung.
9.  Hubungkan verifier signature ke Modul 5 hanya setelah antarmuka dan
    test vector stabil.

### Pengujian wajib

-   RFC 6979 test vectors.
-   ECDSA valid/invalid.
-   Low-S dan high-S behavior sesuai konteks.
-   BIP 340 valid/invalid vectors.
-   Perubahan satu bit pesan membuat verifikasi gagal.
-   Sighash flags yang didukung.
-   Boundary scalar dan invalid public key.

### Kriteria selesai

-   RFC 6979 cocok dengan test vector.
-   BIP 340 cocok dengan test vector resmi.
-   Jenis sighash dan keterbatasannya dijelaskan.
-   Tidak ada klaim constant-time atau production-grade untuk BigInt.

------------------------------------------------------------------------

# Modul 7 --- SegWit dan Taproot

**File utama:** `src/crypto/segwitTaproot.ts`\
**Prioritas:** Sangat tinggi.

### Temuan

Perhitungan weight dan TapTweak sudah menjadi fondasi yang baik.
Pemilihan leaf script-path yang masih tetap pada index tertentu dan
signature demo perlu diperjelas atau dilengkapi.

### Penerapan

1.  Implementasikan pemilihan leaf secara dinamis.
2.  Bangun Merkle tree dari daftar leaf aktual.
3.  Hitung TapLeaf hash dan TapBranch hash dengan tagged hash yang
    tepat.
4.  Bangun control block sesuai leaf version, parity output key, dan
    Merkle path.
5.  Verifikasi control block terhadap output key.
6.  Pisahkan key-path spend dan script-path spend.
7.  Bedakan demo witness dengan witness yang benar-benar valid.
8.  Tambahkan validasi annex dan elemen witness sesuai cakupan yang
    dipilih.
9.  Dokumentasikan aturan sighash Taproot dan batas implementasi.

### Pengujian wajib

-   BIP 141 weight/vsize vectors.
-   BIP 341 Taproot vectors.
-   BIP 342 Tapscript vectors jika Tapscript didukung.
-   Single-leaf dan multi-leaf tree.
-   Control block valid dan tidak valid.
-   TapTweak valid dan invalid.
-   Key-path dan script-path.

### Kriteria selesai

-   Leaf tidak dipilih secara hardcoded.
-   Control block dapat diverifikasi.
-   Demo signature diberi label.
-   Hasil cocok dengan test vector resmi.

------------------------------------------------------------------------

# Modul 8 --- Mempool, Fee, RBF, CPFP

**File utama:** `src/crypto/mempool.ts`\
**Prioritas:** Kritis.

### Temuan

Model RBF perlu membedakan Opt-in RBF historis dengan Full-RBF. Mempool
policy bukan consensus. Evaluasi replacement tidak boleh hanya
membandingkan fee rate terhadap satu transaksi original jika ingin
mengklaim merepresentasikan kebijakan node secara lebih lengkap.

### Penerapan

1.  Sediakan pilihan mode:
    -   Opt-in RBF.
    -   Full-RBF.
    -   Model kebijakan node yang dapat dikonfigurasi.
2.  Tampilkan versi kebijakan atau asumsi yang dipakai simulator.
3.  Modelkan konflik langsung dan descendants.
4.  Periksa fee replacement terhadap seluruh aturan replacement yang
    relevan dalam kebijakan yang dipilih.
5.  Masukkan incremental relay fee dan minimum relay fee sebagai
    parameter.
6.  Perbaiki CPFP agar dapat menghitung package dengan beberapa parent
    dan child.
7.  Hitung package feerate dari total fee dibagi total vsize.
8.  Bedakan fee rate transaksi individual dan package feerate.
9.  Dust threshold tetap berada di lapisan policy.
10. Jelaskan bahwa node dapat memiliki konfigurasi dan kebijakan mempool
    berbeda.

### Pengujian wajib

-   Opt-in RBF signaling.
-   Full-RBF mode.
-   Replacement dengan fee terlalu rendah.
-   Replacement yang tidak memenuhi incremental relay fee.
-   Konflik dengan beberapa transaksi.
-   Descendant limit model.
-   CPFP package dengan satu dan beberapa parent.
-   Fee rate dan vsize boundary.

### Kriteria selesai

-   Mode RBF terlihat di UI.
-   Policy tidak disebut consensus.
-   Fee/package fee dihitung dari keseluruhan package yang dipilih.
-   Setiap asumsi simulator ditampilkan.

------------------------------------------------------------------------

# Modul 9 --- Proof-of-Work dan Mining

**File utama:** `src/crypto/pow.ts`\
**Komponen:** `src/components/module9/PowMiningSimulator.tsx`\
**Prioritas:** Tinggi.

### Temuan

Mining simulator menggunakan batas target sandbox agar browser tidak
melakukan brute force mainnet yang tidak realistis. Ini keputusan UX
yang masuk akal, tetapi perlu ditampilkan sebagai mode simulasi.

### Penerapan

1.  Pisahkan:
    -   Mining demo dengan target mudah.
    -   Pemeriksaan PoW header dengan target yang diberikan.
    -   Validasi contextual difficulty jika cakupannya tersedia.
2.  Tampilkan label "sandbox target" pada mode mining demo.
3.  Tampilkan expected hashes sebagai nilai probabilistik, bukan jaminan
    jumlah percobaan.
4.  Validasi nBits:
    -   Compact target.
    -   Sign bit.
    -   Overflow.
    -   Zero target.
    -   Pow limit.
5.  Pastikan serialisasi header selalu tepat 80 byte.
6.  Pastikan endianness hash/target dijelaskan dengan benar.
7.  Retarget harus memperhitungkan batas perubahan dan parameter
    jaringan yang dipilih.
8.  Jelaskan bahwa retarget tidak cukup hanya mengambil selisih waktu
    sembarang; konteks periode dan aturan jaringan penting.
9.  Subsidy dan halving harus menggunakan tinggi blok, bukan tanggal
    kalender.

### Pengujian wajib

-   Genesis Block header.
-   Target nBits valid/invalid.
-   Compact target overflow.
-   Hash di bawah dan di atas target.
-   Header serialization 80 byte.
-   Retarget boundary.
-   Pow limit mainnet/testnet/regtest sesuai cakupan.
-   Halving height.

### Kriteria selesai

-   Pengguna tahu saat menjalankan mining sandbox.
-   nBits parser diuji dengan kasus batas.
-   Header selalu tepat 80 byte.
-   Retarget dan subsidy memiliki test vector.

------------------------------------------------------------------------

# Modul 10 --- Block Validation dan Consensus

**File utama:** `src/crypto/consensus.ts`\
**Prioritas:** Kritis.

### Temuan

Validator saat ini merupakan model edukatif dari tahapan pemeriksaan
blok. Input seperti `headerPowValid` dan transaksi contoh yang
disederhanakan tidak setara dengan validasi Bitcoin Core.

### Penerapan

Pisahkan validator menjadi tiga kelompok:

#### 1. Structural validation

-   Struktur block header.
-   Jumlah transaksi.
-   Merkle root.
-   Duplicate transaction checks.
-   Block weight.
-   Coinbase placement.
-   Witness commitment jika relevan.

#### 2. Contextual validation

-   Previous block.
-   Timestamp dan median-time-past.
-   Expected difficulty.
-   Block version dan deployment rules.
-   Height dan subsidy context.

#### 3. State validation

-   UTXO lookup.
-   Input availability.
-   Double-spend.
-   Script validation.
-   Coinbase maturity.
-   Input/output value.
-   Fee dan coinbase reward.

4.  Hasil setiap tahap harus menyatakan pemeriksaan yang benar-benar
    dilakukan.
5.  Jika suatu tahap hanya menggunakan boolean atau fixture, UI harus
    menyebutnya sebagai input simulasi.
6.  Jangan memberikan status "blok valid menurut Bitcoin" jika state
    validation atau aturan kontekstual belum lengkap.
7.  Tambahkan skenario reorg dan chain selection hanya sebagai bagian
    terpisah jika dapat dijelaskan dengan benar.

### Pengujian wajib

-   Genesis Block.
-   Merkle root valid dan invalid.
-   Coinbase placement.
-   Duplicate transaction.
-   Block weight limit.
-   Invalid PoW.
-   Invalid previous block.
-   Timestamp/context rules.
-   Coinbase reward melebihi batas.
-   Double-spend.
-   Script failure.
-   UTXO tidak ditemukan.

### Kriteria selesai

-   Hasil validator menyebut tahap yang sudah dan belum diperiksa.
-   UI tidak menyamakan demo dengan Bitcoin Core.
-   Test case positif dan negatif tersedia.

------------------------------------------------------------------------

# Modul 11 --- P2P Network

**File utama:** `src/crypto/p2p.ts`\
**Komponen:** `src/components/module11/P2pNetworkSimulator.tsx`\
**Prioritas:** Kritis.

### Temuan

Fungsi Compact Block menggunakan SHA-256d atas string contoh untuk
menghasilkan Short ID. BIP 152 menggunakan SipHash-2-4 dengan kunci yang
diturunkan dari block header dan nonce Compact Block.

AddrMan dan BIP 324 juga perlu diberi label sesuai cakupan implementasi.

### Penerapan

1.  Implementasikan SipHash-2-4 dengan test vector resmi/tepercaya.
2.  Turunkan kunci Short ID dari block header dan nonce sesuai BIP 152.
3.  Gunakan TXID atau WTXID sesuai mode relay dan negosiasi peer.
4.  Buat Short ID 6 byte sesuai spesifikasi.
5.  Tampilkan collision risk dan proses `getblocktxn`/`blocktxn`.
6.  Hitung bandwidth Compact Block dengan asumsi yang eksplisit:
    -   Header.
    -   Prefilled transactions.
    -   Short IDs.
    -   Missing transaction requests/responses.
    -   Overhead pesan.
7.  Jangan menyatakan penghematan tetap 98%; hasil bergantung pada
    transaksi yang sudah dimiliki peer dan ukuran blok.
8.  Labeli AddrMan sebagai model sederhana jika belum mereplikasi
    algoritma Bitcoin Core.
9.  Jika BIP 324 belum diterapkan, tampilkan sebagai konsep/diagram,
    bukan implementasi enkripsi nyata.
10. Jelaskan bahwa transport v2 memiliki handshake dan framing khusus;
    jangan menyamakan dengan sekadar mengenkripsi payload V1.

### Pengujian wajib

-   P2P V1 message header 24 byte.
-   Network magic.
-   Command padding.
-   Payload length.
-   Checksum.
-   SipHash test vectors.
-   BIP 152 short ID vectors.
-   Collision/missing transaction scenario.
-   Compact Block bandwidth scenario.
-   AddrMan bucket deterministic fixtures jika diklaim sebagai
    implementasi.

### Kriteria selesai

-   Short ID berasal dari SipHash-2-4.
-   Kunci dibentuk sesuai BIP 152.
-   Persentase penghematan tidak hardcoded.
-   BIP 324 diberi label konseptual jika belum diimplementasikan.

------------------------------------------------------------------------

# Modul 12 --- Lightning Network

**File utama:** `src/crypto/lightning.ts`\
**Prioritas:** Kritis.

### Temuan

Model `deriveCommitmentRevocationHash()` yang menggabungkan commitment
index dan saldo bukan derivasi revocation secret/key Lightning yang
sesungguhnya.

Model `evaluateChannelBreach()` yang menyatakan seluruh saldo kanal
disita juga terlalu menyederhanakan mekanisme punishment. Output
`to_local`, `to_remote`, dan HTLC memiliki kondisi pengeluaran yang
berbeda.

### Penerapan

1.  Pisahkan model edukatif dari implementasi BOLT.
2.  Implementasikan derivasi key/secret sesuai BOLT #3 jika ingin
    mengklaim kesesuaian.
3.  Pisahkan output commitment:
    -   `to_local`.
    -   `to_remote`.
    -   Offered HTLC.
    -   Received HTLC.
4.  Modelkan revocation path dan delayed output sesuai script/sequence.
5.  Modelkan justice transaction berdasarkan output yang dapat direbut,
    bukan otomatis seluruh saldo.
6.  Jelaskan bahwa hasil breach bergantung pada commitment transaction
    yang dicabut, output yang tersisa, dan kondisi spend.
7.  Modelkan HTLC success/timeout dengan CLTV dan preimage/hashlock.
8.  Jelaskan channel reserve sebagai parameter/ketentuan negosiasi,
    bukan angka universal yang selalu 1%.
9.  Pisahkan cooperative close dan force close.
10. Jika watchtower ditampilkan, jelaskan data appointment dan batas
    cakupan simulasi.
11. Tambahkan routing fee, CLTV delta, dan multi-hop route hanya dengan
    asumsi yang jelas.
12. Hindari label "LN-PENALTY menyita 100% kanal" kecuali skenario yang
    ditunjukkan memang membuktikan jumlah output yang dapat direbut.

### Pengujian wajib

-   BOLT #3 key derivation vectors.
-   Commitment transaction fixture.
-   Revocation key/script fixture.
-   `to_local` spend sebelum dan sesudah CSV delay.
-   HTLC success path.
-   HTLC timeout path.
-   Preimage valid dan invalid.
-   Cooperative close.
-   Force close.
-   Justice transaction untuk output yang relevan.

### Kriteria selesai

-   Revocation derivation sesuai spesifikasi atau diberi label edukatif.
-   Tidak ada klaim penyitaan 100% yang tidak didukung.
-   Jenis output dan jalur spend dibedakan.
-   Skenario HTLC dan timeout diuji.

------------------------------------------------------------------------

## 5. Pekerjaan lintas modul

### A. Automated test

Tambahkan test runner yang sesuai dengan stack proyek (misalnya Vitest
jika kompatibel dengan Vite). Sebelum memilih, periksa konfigurasi
TypeScript, Vite, dan package manager yang benar-benar dipakai.

Usulan struktur:

``` text
src/
  crypto/
    hash.ts
    ...
tests/
  crypto/
    hash.test.ts
    secp256k1.test.ts
    address.test.ts
    transaction.test.ts
    script.test.ts
    signatures.test.ts
    segwitTaproot.test.ts
    mempool.test.ts
    pow.test.ts
    consensus.test.ts
    p2p.test.ts
    lightning.test.ts
```

Tambahkan script package:

``` json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  }
}
```

Sesuaikan dengan konfigurasi aktual. Jangan menimpa scripts yang sudah
ada.

### B. Test vector dan fixture

Simpan test vector terpisah dari implementasi. Setiap fixture harus
menyertakan sumber dan versi spesifikasi.

Contoh:

``` text
tests/
  vectors/
    bip173.json
    bip340.json
    bip341.json
    bip352.json
    rfc6979.json
    bolt3.json
```

Nama di atas hanya contoh struktur. Pastikan hanya menambahkan vector
yang benar-benar tersedia dari spesifikasi yang relevan.

### C. Continuous integration

Pada setiap pull request, jalankan:

1.  Install dependencies dari lockfile.
2.  Lint.
3.  Typecheck.
4.  Unit tests.
5.  Production build.

Jangan gabungkan perubahan algoritma besar dengan refactor UI besar
dalam satu pull request.

### D. Performance dan lazy loading

-   Ukur ukuran bundle sebelum dan sesudah perubahan.
-   Periksa komponen glossary yang masih statis di `App.tsx`.
-   Lazy-load komponen berat jika tidak dibutuhkan pada first render.
-   Pastikan loading state dan error boundary tersedia.
-   Jangan melakukan optimasi sebelum ada baseline pengukuran.

### E. Progress dan penyimpanan

Progress dan hasil kuis yang disimpan di `localStorage` bersifat lokal
pada browser/perangkat.

UI perlu menjelaskan bahwa: - Data tidak otomatis tersinkron lintas
perangkat. - Menghapus data browser dapat menghapus progress. - Jangan
menyimpan rahasia atau private key di sana.

### F. Aksesibilitas dan UX

-   Semua kontrol simulator dapat dioperasikan dengan keyboard.
-   Label input jelas dan memiliki pesan error.
-   Hasil hash dan data teknis dapat disalin.
-   Gunakan format angka/satuan yang konsisten.
-   Tampilkan satuan sat, BTC, byte, vbyte, weight unit, dan block
    height secara eksplisit.
-   Beri reset state yang dapat diprediksi.
-   Jangan menyembunyikan asumsi penting di tooltip yang sulit
    ditemukan.

------------------------------------------------------------------------

## 6. Struktur dokumentasi yang disarankan

Perbarui README dan tambahkan:

``` text
docs/
  ARCHITECTURE.md
  MODULES.md
  TESTING.md
  PROTOCOL_REFERENCES.md
  SIMULATOR_LIMITATIONS.md
  CONTRIBUTING.md
```

Isi minimum:

### `ARCHITECTURE.md`

-   Stack aplikasi.
-   Alur komponen.
-   Lapisan data, UI, dan crypto.
-   Cara menambah modul.
-   Cara menghindari circular dependency.

### `MODULES.md`

-   Tujuan 12 modul.
-   Prasyarat belajar.
-   File implementasi.
-   Status implementasi.
-   Keterkaitan antar modul.

### `TESTING.md`

-   Cara install.
-   Cara menjalankan lint/typecheck/test/build.
-   Cara menambah test vector.
-   Cara menjalankan test tertentu.

### `PROTOCOL_REFERENCES.md`

-   Daftar BIP/BOLT/RFC.
-   Link sumber primer.
-   Versi atau revisi yang dipakai.
-   Bagian spesifikasi yang diimplementasikan.

### `SIMULATOR_LIMITATIONS.md`

Untuk setiap simulator: - Apa yang disimulasikan. - Apa yang benar-benar
dihitung. - Apa yang belum didukung. - Asumsi yang dipakai. - Mengapa
hasilnya tidak boleh dianggap sebagai validasi Bitcoin Core jika memang
belum lengkap.

------------------------------------------------------------------------

## 7. Urutan pengerjaan dan prioritas

Jangan mengerjakan seluruh 12 modul sekaligus. Gunakan tahapan kecil
agar hasil dapat diuji.

### Sprint 0 --- Baseline dan pengamanan

-   [ ] Catat branch dan commit awal.
-   [ ] Pastikan working tree bersih.
-   [ ] Jalankan install dari lockfile.
-   [ ] Jalankan lint, typecheck, build.
-   [ ] Catat error awal.
-   [ ] Tambahkan test runner dan satu test smoke.
-   [ ] Catat ukuran bundle awal.
-   [ ] Buat branch khusus pekerjaan.

**Hasil sprint:** baseline yang dapat diulang.

### Sprint 1 --- Kebenaran dasar kriptografi

-   [ ] Modul 1: hash fast vs trace.
-   [ ] Modul 2: validasi scalar dan point.
-   [ ] Modul 3: network-aware address.
-   [ ] Modul 6: RFC 6979 dan BIP 340 test vectors.

**Hasil sprint:** fondasi kriptografi teruji.

### Sprint 2 --- Transaksi dan Script

-   [ ] Modul 4: parser, TXID/WTXID, weight, policy.
-   [ ] Modul 5: educational vs verified signature.
-   [ ] Modul 7: Taproot leaf/control block.

**Hasil sprint:** alur transaksi dan spend lebih konsisten.

### Sprint 3 --- Mempool, mining, consensus

-   [ ] Modul 8: RBF/CPFP policy model.
-   [ ] Modul 9: nBits, header, sandbox labels.
-   [ ] Modul 10: lapisan validasi blok dan batasan validator.

**Hasil sprint:** simulasi validasi dan kebijakan lebih akurat.

### Sprint 4 --- P2P dan Lightning

-   [ ] Modul 11: SipHash dan BIP 152.
-   [ ] Modul 12: revocation, HTLC, commitment output.
-   [ ] Perbaiki label BIP 324 dan batasan AddrMan.

**Hasil sprint:** dua modul jaringan paling kompleks memiliki model yang
lebih dapat dipertanggungjawabkan.

### Sprint 5 --- Kualitas rilis

-   [ ] Lazy loading dan bundle.
-   [ ] Aksesibilitas.
-   [ ] Dokumentasi.
-   [ ] CI.
-   [ ] Regression test seluruh modul.
-   [ ] Smoke test di desktop dan mobile.
-   [ ] Audit istilah consensus/policy/wallet.

**Hasil sprint:** kandidat rilis.

------------------------------------------------------------------------

## 8. Prompt siap pakai untuk AI coding agent

Gunakan prompt berikut satu per satu. Jangan meminta agent memperbaiki
semua modul dalam satu operasi besar.

### Prompt 0 --- Baseline repository

``` text
Kamu bertindak sebagai senior Bitcoin protocol engineer dan senior TypeScript engineer.

Repository: https://github.com/merupakan4168-max/belajar-bitcoin

Sebelum mengubah kode:
1. Periksa package manager dan lockfile.
2. Periksa scripts package.json.
3. Jalankan lint, typecheck jika tersedia, test jika tersedia, dan production build.
4. Catat hasil baseline tanpa memperbaiki kode dahulu.
5. Petakan file implementasi untuk 12 modul.
6. Identifikasi test framework yang paling cocok dengan konfigurasi Vite yang ada.

Jangan mengubah algoritma atau UI pada tahap ini.
Laporkan file yang diperiksa, perintah yang dijalankan, hasil, dan risiko.
```

### Prompt 1 --- Test infrastructure

``` text
Tambahkan automated test infrastructure yang cocok dengan repository Vite + React + TypeScript ini.

Persyaratan:
- Jangan menghapus atau menimpa scripts yang sudah ada.
- Tambahkan test, test:watch, dan typecheck jika sesuai.
- Buat struktur tests/crypto.
- Tambahkan smoke test pertama untuk fungsi hash yang sudah ada.
- Pastikan test berjalan di CI/headless.
- Jalankan lint, typecheck, test, dan build setelah perubahan.

Jangan mengubah algoritma produksi selain refactor minimal yang benar-benar diperlukan untuk testability.
Laporkan file berubah, perintah, hasil, dan keterbatasan.
```

### Prompt 2 --- Modul 1

``` text
Perbaiki Modul 1 sesuai docs/rencana-audit-laboratorium-bitcoin.md.

Fokus:
- Pisahkan jalur SHA-256 cepat dan jalur SHA-256 dengan trace.
- Pastikan keduanya berbagi implementasi inti dan menghasilkan digest identik.
- Gunakan jalur cepat pada operasi internal yang tidak membutuhkan trace.
- Pertahankan trace untuk visualisasi.
- Tambahkan test vector SHA-256, SHA-256d, HASH160, padding, dan Genesis Block.
- Perbaiki penjelasan TXID/WTXID dan avalanche effect.

Jangan mengubah API publik tanpa memperbarui seluruh pemanggil.
Jalankan seluruh test dan build.
```

### Prompt 3 --- Modul 2 dan 3

``` text
Audit dan perbaiki Modul 2 (secp256k1) dan Modul 3 (Bitcoin addresses).

Fokus:
- Validasi private scalar 1 <= d < n.
- Validasi public point berada pada kurva.
- Jelaskan batas keamanan BigInt dan non-constant-time.
- Tambahkan konfigurasi network eksplisit.
- Pastikan P2PKH, P2SH, P2WPKH, P2WSH, dan P2TR memakai payload yang tepat.
- Validasi Bech32/Bech32m, HRP, witness version, dan panjang witness program.
- Tambahkan test vector resmi yang relevan.

Pisahkan perubahan Modul 2 dan Modul 3 jika perlu agar review mudah.
Jangan menyatakan implementasi production-grade.
```

### Prompt 4 --- Modul 4 dan 5

``` text
Perbaiki Modul 4 (transaction/UTXO) dan Modul 5 (Bitcoin Script).

Modul 4:
- Pisahkan parser, decoder, structural validation, dan klaim consensus validation.
- Validasi CompactSize, nilai output, total output, TXID/WTXID, weight, vsize.
- Buat address classification network-aware.
- Pisahkan dust sebagai mempool policy, bukan consensus.

Modul 5:
- Pisahkan mode educational signature dan verified signature.
- Jika OP_CHECKSIG belum melakukan verifikasi sighash nyata, UI harus menyatakannya.
- Hubungkan ke verifier Modul 6 hanya setelah test tersedia.
- Uji stack, ScriptNum, CastToBool, CLTV, CSV, dan error cases.

Jangan mengklaim seluruh interpreter setara Bitcoin Core.
Tambahkan test dan dokumentasikan opcode yang belum didukung.
```

### Prompt 5 --- Modul 6 dan 7

``` text
Perbaiki Modul 6 (ECDSA/Schnorr/sighash) dan Modul 7 (SegWit/Taproot).

Modul 6:
- Audit RFC 6979, termasuk bits2octets.
- Cocokkan dengan test vectors RFC 6979.
- Cocokkan Schnorr dengan BIP 340 vectors.
- Bedakan sighash legacy, SegWit v0, dan Taproot.
- Dokumentasikan Low-S sesuai konteks consensus/policy.

Modul 7:
- Buat TapLeaf/TapBranch tree dinamis.
- Implementasikan control block dan verifikasinya jika didukung.
- Pisahkan key-path dan script-path.
- Bedakan demo witness dari witness yang diverifikasi.
- Cocokkan dengan BIP 141/BIP 341/BIP 342 vectors sesuai cakupan.

Jangan menambahkan klaim dukungan fitur yang belum diuji.
```

### Prompt 6 --- Modul 8, 9, dan 10

``` text
Perbaiki Modul 8 (mempool), Modul 9 (PoW/mining), dan Modul 10 (consensus).

Modul 8:
- Bedakan Opt-in RBF dan Full-RBF.
- Jadikan aturan sebagai configurable mempool policy.
- Perbaiki conflict/descendant model dan CPFP package feerate.
- Jangan menyebut policy sebagai consensus.

Modul 9:
- Beri label target sandbox.
- Uji header 80 byte, nBits, target, endianness, retarget, halving.
- Pisahkan demo mining dari validasi PoW.

Modul 10:
- Pisahkan structural, contextual, dan state validation.
- Jangan menerima boolean simulasi sebagai bukti validasi protokol.
- Jelaskan tahap yang belum diimplementasikan.
- Tambahkan test positif dan negatif.

Jaga scope perubahan tetap kecil dan jalankan regression tests.
```

### Prompt 7 --- Modul 11

``` text
Perbaiki Modul 11 P2P Network.

Fokus utama:
- Implementasikan SipHash-2-4.
- Turunkan key Short ID sesuai BIP 152 dari block header dan nonce.
- Gunakan TXID/WTXID sesuai mode Compact Block.
- Buat Short ID 6 byte yang benar.
- Modelkan prefilled transactions dan missing transaction recovery.
- Hitung penghematan bandwidth dari komponen aktual, bukan persentase tetap.
- Labeli AddrMan sebagai model sederhana jika belum identik Bitcoin Core.
- Labeli BIP 324 sebagai konsep jika transport v2 belum benar-benar diimplementasikan.

Tambahkan test vectors dan sumber spesifikasi.
Jangan mengganti algoritma dengan hash lain untuk sekadar menghasilkan output 6 byte.
```

### Prompt 8 --- Modul 12

``` text
Perbaiki Modul 12 Lightning Network dengan mengacu pada BOLT #2 dan BOLT #3.

Fokus:
- Audit derivasi commitment/revocation.
- Jangan gunakan hash dari string commitment index + saldo sebagai revocation derivation protokol.
- Pisahkan output to_local, to_remote, offered HTLC, received HTLC.
- Modelkan CLTV/CSV, HTLC success/timeout, dan revocation spend.
- Jangan menyatakan seluruh saldo kanal otomatis disita.
- Pisahkan cooperative close dan force close.
- Jelaskan reserve sebagai parameter/negosiasi, bukan angka universal.
- Beri label educational jika implementasi BOLT lengkap belum tersedia.

Tambahkan test fixtures berdasarkan spesifikasi resmi.
Jangan membuat klaim kompatibilitas Lightning node jika belum diuji.
```

### Prompt 9 --- Dokumentasi dan rilis

``` text
Lengkapi dokumentasi proyek Laboratorium Bitcoin.

Buat:
- README proyek yang spesifik.
- docs/ARCHITECTURE.md
- docs/MODULES.md
- docs/TESTING.md
- docs/PROTOCOL_REFERENCES.md
- docs/SIMULATOR_LIMITATIONS.md
- docs/CONTRIBUTING.md

Setiap modul harus mencantumkan:
- Tujuan belajar.
- File sumber.
- Spesifikasi yang menjadi acuan.
- Status: edukasi / implementasi parsial / uji vektor.
- Batasan.
- Cara menjalankan test.

Tambahkan CI untuk lint, typecheck, test, dan build jika platform repository mendukung.
Jangan mengklaim semua modul setara Bitcoin Core.
```

------------------------------------------------------------------------

## 9. Definition of Done --- standar sebelum rilis

Sebuah modul belum dianggap selesai hanya karena UI tampil atau build
berhasil.

Checklist minimum:

-   [ ] Penjelasan konsep diperiksa.
-   [ ] Semua klaim teknis punya sumber primer.
-   [ ] Consensus, policy, dan wallet behavior dibedakan.
-   [ ] Simulator menyebut asumsi dan batasan.
-   [ ] Fungsi inti memiliki unit test.
-   [ ] Test vector resmi digunakan jika tersedia.
-   [ ] Ada test untuk input invalid dan edge case.
-   [ ] Tidak ada private key nyata yang diminta/disimpan.
-   [ ] UI tetap berfungsi di mobile.
-   [ ] Lint, typecheck, test, dan build lulus.
-   [ ] Dokumentasi diperbarui.
-   [ ] Perubahan ditinjau sebelum merge.

### Status rilis yang disarankan

Gunakan label per modul, bukan satu label global yang terlalu luas:

-   **Draft:** materi atau implementasi belum lengkap.
-   **Educational:** simulasi konsep, bukan implementasi protokol.
-   **Partial:** sebagian aturan protokol sudah diimplementasikan.
-   **Vector-tested:** cocok dengan test vector yang dicantumkan.
-   **Integration-tested:** diuji terhadap implementasi eksternal atau
    node pada skenario yang dijelaskan.

------------------------------------------------------------------------

## 10. Referensi primer

Gunakan sumber berikut sebagai titik awal. Pastikan versi/revisi yang
dipakai dicatat saat implementasi.

### Bitcoin Core

-   Repository: https://github.com/bitcoin/bitcoin
-   Developer reference: https://developer.bitcoin.org/reference/
-   Bitcoin Core functional tests:
    https://github.com/bitcoin/bitcoin/tree/master/test/functional
-   Bitcoin Core unit tests:
    https://github.com/bitcoin/bitcoin/tree/master/src/test

### Bitcoin Improvement Proposals

-   BIP repository: https://github.com/bitcoin/bips
-   BIP 32 --- Hierarchical Deterministic Wallets
-   BIP 141 --- Segregated Witness
-   BIP 143 --- SegWit Signature Verification
-   BIP 173 --- Bech32
-   BIP 174 --- PSBT
-   BIP 125 --- Opt-in Full Replace-by-Fee Signaling
-   BIP 152 --- Compact Block Relay
-   BIP 173 dan BIP 350 --- Address encoding
-   BIP 340 --- Schnorr Signatures
-   BIP 341 --- Taproot
-   BIP 342 --- Tapscript
-   BIP 324 --- Encrypted P2P Transport

### Lightning

-   BOLT specifications: https://github.com/lightning/bolts
-   BOLT #2 --- Peer Protocol for Channel Management
-   BOLT #3 --- Bitcoin Transaction and Script Formats
-   BOLT #4 --- Onion Routing Protocol
-   BOLT #7 --- P2P Node and Channel Discovery

### RFC

-   RFC 6979 --- Deterministic DSA and ECDSA
-   https://www.rfc-editor.org/rfc/rfc6979

------------------------------------------------------------------------

## 11. Rekomendasi paling penting

Jika waktu dan sumber daya terbatas, kerjakan dalam urutan berikut:

1.  Tambahkan automated test dan baseline terlebih dahulu.
2.  Perbaiki klaim dan simulasi Modul 5, 10, 11, dan 12.
3.  Perbaiki RFC 6979, Taproot, dan RBF.
4.  Perkuat parser transaksi dan pemisahan policy/consensus.
5.  Optimalkan hash dan lazy loading.
6.  Lengkapi dokumentasi dan CI.

**Jangan memulai dengan redesign UI.** Prioritas utama platform ini
adalah ketepatan materi dan hasil simulasi. Setelah fondasi teknis
stabil, barulah peningkatan visual dan pengalaman belajar dilakukan.

------------------------------------------------------------------------

## 12. Instruksi penggunaan dokumen

1.  Simpan dokumen ini di root repository sebagai
    `RENCANA_AUDIT_DAN_PERBAIKAN.md` atau di folder `docs/`.
2.  Berikan satu prompt sprint kepada AI coding agent pada satu waktu.
3.  Minta agent membuat branch atau commit terpisah.
4.  Minta laporan file yang berubah dan test yang dijalankan.
5.  Tinjau diff sebelum merge.
6.  Jangan menerima klaim "sudah sesuai Bitcoin Core" tanpa test vector
    atau integration test yang mendukung.

Dokumen ini adalah rencana kerja teknis. Implementasi aktual harus
diverifikasi terhadap versi Bitcoin Core, BIP, dan BOLT yang dipilih
sebagai acuan.
