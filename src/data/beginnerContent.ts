export interface BeginnerMyth {
  myth: string;
  truth: string;
}

export interface BeginnerModuleContent {
  storyBody: string;
  storyTakeaway: string;
  takeaways: [string, string, string];
  myths: BeginnerMyth[];
}

/**
 * Lapisan ramah-pemula (Fase A). Konten ini sengaja dipisah dari materi
 * teknis: konsep, simulator, kode asli Bitcoin Core, dan kuis lama
 * tidak diubah sama sekali — komponen ini hanya menambah kartu di
 * awal modul (cerita) dan sebelum kuis (intisari & mitos).
 */
export const MODULE_BEGINNER_CONTENT: Record<number, BeginnerModuleContent> = {
  1: {
    storyBody:
      'Bayangkan setiap pesan dimasukkan ke mesin sidik jari. Pesan yang sama selalu menghasilkan sidik jari yang sama, tetapi mengubah satu huruf saja membuat sidik jarinya berubah total dan tampak acak. Dari sidik jari itu kita bisa memeriksa apakah isi surat berubah, tetapi tidak bisa menulis ulang isi suratnya. Itulah cara kerja hash di Bitcoin: pengenal isi data, bukan isi data itu sendiri.',
    storyTakeaway: 'Hash adalah sidik jari isi data — sama persis untuk data yang sama, berubah total untuk perubahan sekecil apa pun.',
    takeaways: [
      'Input yang sama selalu menghasilkan hash yang sama, di komputer mana pun (deterministik).',
      'Mengubah 1 bit saja di input mengubah sekitar separuh bit output (efek avalanche).',
      'Output selalu berukuran tetap: SHA-256 selalu 32 byte, HASH160 selalu 20 byte, berapa pun panjang datanya.',
    ],
    myths: [
      {
        myth: '“Kalau tahu hash-nya, kita bisa membalik menemukan data aslinya.”',
        truth:
          'Tidak. Hash bersifat satu arah — satu-satunya cara adalah menebak input lalu menghitung hash-nya sampai cocok.',
      },
      {
        myth: '“Perubahan kecil pada data membuat hash berubah sedikit.”',
        truth:
          'Salah. Perubahan 1 karakter saja merombak sekitar separuh hasil hash secara acak, tanpa pola.',
      },
    ],
  },
  2: {
    storyBody:
      'Bayangkan loker di stasiun. Kunci privat adalah PIN rahasia loker Anda yang tidak boleh diceritakan ke siapa pun. Kunci publik adalah nomor lokernya, yang boleh ditempel di papan pengumuman agar orang bisa mengirim barang ke loker yang benar. Petugas membuat nomor loker dari PIN dengan satu rumus langsung; dari nomor loker, PIN-nya tidak bisa ditebak. Di Bitcoin, rumusnya adalah perkalian titik k × G pada kurva secp256k1.',
    storyTakeaway:
      'Kunci privat untuk membuktikan kepemilikan secara rahasia; kunci publik yang boleh dibagikan ke semua orang.',
    takeaways: [
      'Kunci privat adalah satu angka rahasia 256-bit (skalar k, antara 1 dan n−1) yang tidak pernah disiarkan.',
      'Kunci publik Q = k × G dihitung satu arah; membaliknya (ECDLP) tidak praktis bagi komputer modern.',
      'Format terkompresi hanya menyimpan x (32 byte) + 1 byte paritas 02/03 untuk merekonstruksi y — total 33 byte.',
    ],
    myths: [
      {
        myth: '“Kalau kunci publik saya diketahui orang, BTC saya bisa diambil.”',
        truth:
          'Tidak. Membelanjakan dana butuh tanda tangan dari kunci privat; kunci publik saja hanya berguna untuk menerima dan memverifikasi.',
      },
      {
        myth: '“Kunci privat disimpan di dalam aplikasi wallet di HP.”',
        truth:
          'Yang ada di HP adalah alat untuk memakai kunci itu; nilai BTC tercatat di blockchain sebagai UTXO, bukan di dalam HP.',
      },
    ],
  },
  3: {
    storyBody:
      'Bayangkan label pengiriman paket. Alamat rumah yang lengkap terlalu panjang untuk ditulis ulang, jadi kurir memakai label ringkas: kode kota tujuan di depan, isi alamat ringkas di tengah, dan kode pemeriksa di ujung. Satu huruf saja salah ketik, kode pemeriksa langsung tidak cocok dan paket ditolak sebelum berangkat. Alamat Bitcoin bekerja sama: prefix menandai jaringan, payload berisi ringkasan tujuan, dan checksum menolak salah ketik.',
    storyTakeaway:
      'Alamat adalah label tujuan yang terproteksi salah-ketik — bukan rekening yang menyimpan saldo.',
    takeaways: [
      'Alamat membungkus payload (ringkasan kunci/skrip) + penanda format/jaringan + checksum anti-typo.',
      'Empat generasi format: Legacy 1… (Base58Check), P2SH 3… (Base58Check), SegWit v0 bc1q… (Bech32), Taproot bc1p… (Bech32m).',
      'Bech32 dan Bech32m berbeda konstanta checksum-nya, sehingga versi witness tidak tertukar.',
    ],
    myths: [
      {
        myth: '“Salah satu huruf alamat biasanya tidak masalah, dana tetap sampai.”',
        truth:
          'Checksum dirancang untuk menolaknya: wallet memeriksa alamat dan menolak transaksi bila ada satu karakter yang keliru.',
      },
      {
        myth: '“bc1q dan bc1p hanya beda huruf terakhir.”',
        truth:
          'Huruf setelah bc1 menandai versi witness (q = v0 Bech32, p = v1 Bech32m) dan algoritma checksum-nya berbeda.',
      },
    ],
  },
  4: {
    storyBody:
      'Bayangkan dompet berisi pecahan uang kertas. Untuk membayar Rp15.000 padahal hanya punya pecahan Rp50.000, seluruh lembar itu diserahkan lalu kasir membuat pecahan kembalian Rp35.000. Bitcoin memakai cara yang sama: saldo Anda sebenarnya adalah kumpulan pecahan UTXO yang utuh; saat membayar, pecahan yang dipakai hangus dan transaksi mencetak pecahan baru untuk penerima plus kembalian untuk Anda.',
    storyTakeaway:
      'UTXO adalah pecahan nilai yang utuh dan hangus saat dibelanjakan — saldo hanyalah jumlah seluruh pecahan.',
    takeaways: [
      'Wallet menampilkan saldo sebagai jumlah banyak UTXO, bukan satu angka rekening di server.',
      'UTXO dipakai utuh: selisihnya menjadi output penerima, kembalian (change), dan fee penambang.',
      'Tidak ada kolom fee: fee adalah Total Input − Total Output, dibayar dalam satoshi (sat/vB × ukuran transaksi).',
    ],
    myths: [
      {
        myth: '“Saldo 0,75 BTC berarti ada satu koin 0,75 BTC yang utuh.”',
        truth:
          'Bisa jadi itu gabungan beberapa UTXO terpisah, misalnya 0,50 BTC dan 0,25 BTC, yang masing-masing tercatat di blockchain.',
      },
      {
        myth: '“Fee besar karena nilai yang dikirim besar.”',
        truth:
          'Fee ditentukan oleh ukuran data transaksi (vByte) dan harga pasar sat/vB — mengirim lebih banyak dengan ukuran sama tidak membuat fee naik.',
      },
    ],
  },
  5: {
    storyBody:
      'Bayangkan tumpukan piring di dapur. Piring yang terakhir ditaruh di atas adalah yang pertama diambil — prinsip LIFO. Bitcoin Script bekerja seperti kalkulator mini yang membaca instruksi satu per satu: data didorong ke tumpukan (stack), instruksi mengambil data teratas, mengolahnya, dan menaruh hasilnya kembali ke puncak. Di ujungnya, tumpukan harus menyisakan tepat satu nilai yang berarti “syarat terpenuhi”.',
    storyTakeaway:
      'Bitcoin Script adalah daftar instruksi syarat di atas sebuah stack — bukan program dengan variabel dan loop.',
    takeaways: [
      'scriptPubKey pada output lama adalah kunci syaratnya; scriptSig/witness pada input baru menyediakan data pembukanya.',
      'Setiap opcode (1 byte) mengambil data teratas stack, mengolahnya, dan menaruh kembali hasilnya ke puncak.',
      'Transaksi sah hanya jika eksekusi selesai tanpa gagal dan stack akhir tepat berisi 1 TRUE (aturan CLEANSTACK).',
    ],
    myths: [
      {
        myth: '“Bitcoin Script bisa menulis loop dan program aplikasi seperti JavaScript.”',
        truth:
          'Sengaja tidak: Script non-Turing-complete tanpa loop tak terbatas, agar node tidak pernah terjebak menghitung tanpa akhir.',
      },
      {
        myth: '“Stack adalah tempat saldo Bitcoin disimpan.”',
        truth:
          'Stack hanya memori kerja sementara selama satu eksekusi skrip; saldo tetap berada pada UTXO di blockchain.',
      },
    ],
  },
  6: {
    storyBody:
      'Bayangkan Anda menandatangani surat perjanjian. Yang Anda tandatangani sebenarnya adalah ringkasan isi suratnya: penerima, nominal, dan syaratnya. Jika satu angka di surat diubah setelah Anda menandatangani, ringkasannya berubah total dan tanda tangan langsung tidak sah. Di Bitcoin ringkasan itu disebut sighash. Di balik tanda tangan ada angka acak sekali pakai (nonce k) — mengubah nominal pada ringkasan yang sama saat k dipakai dua kali dapat membocorkan kunci privat asli.',
    storyTakeaway:
      'Sighash adalah ringkasan isi transaksi yang ditandatangani; nonce k tidak boleh pernah dipakai ulang.',
    takeaways: [
      'SIGHASH_ALL (bawaan) mengunci semua input dan output; NONE/SINGLE/ANYONECANPAY melonggarkan sebagian komitmennya.',
      'ECDSA memakai pembungkus DER 70–72 byte, sedangkan Schnorr BIP 340 tepat 64 byte dan linear.',
      'Nonce k yang dipakai ulang pada dua tanda tangan berbeda dapat membocorkan kunci privat — itulah sebabnya nonce dibuat deterministik (RFC 6979 / BIP 340).',
    ],
    myths: [
      {
        myth: '“Tanda tangan yang disiarkan membuktikan kunci privat ke semua node.”',
        truth:
          'Tanda tangan hanya membuktikan pemilik kunci privat menyetujui sighash ini; kunci privatnya tidak pernah terungkap.',
      },
      {
        myth: '“Asal kunci privatnya kuat, nonce yang sama boleh dipakai lagi.”',
        truth:
          'Dua persamaan tanda tangan dengan k yang sama dapat diselesaikan siapa pun untuk menghitung kunci privat dalam hitungan milidetik.',
      },
    ],
  },
  7: {
    storyBody:
      'Bayangkan amplop bersegel dengan banyak pilihan syarat di dalamnya. Cara normalnya cukup memakai sidik jari utama — dari luar tampak seperti satu tanda tangan biasa. Jika sidik jari tidak tersedia, Anda membuka amplop dan hanya menunjukkan satu syarat yang dipakai, misalnya “baru bisa dibuka setelah 30 hari” atau “dua dari tiga keluarga setuju”, tanpa membuka syarat lain. SegWit sendiri memisahkan bagian saksi seperti lampiran terpisah, sehingga nomor surat (TXID) tidak berubah saat lampiran ditandatangani ulang.',
    storyTakeaway:
      'Satu alamat bc1p dapat dibelanjakan lewat kunci utama, atau dengan membuka satu syarat script dari pohon MAST.',
    takeaways: [
      'TXID dihitung tanpa witness sehingga stabil; WTXID menghitung seluruh byte termasuk witness dan dapat berubah.',
      'Byte witness hanya berharga 1 WU (diskon 75% dari 4 WU), sehingga vByte transaksi SegWit/Taproot lebih kecil.',
      'Taproot meng-commit seluruh pohon script ke satu output key Q lewat TapTweak; membelanjakan cukup key-path, atau script-path dengan satu TapLeaf + control block.',
    ],
    myths: [
      {
        myth: '“Mengubah tanda tangan witness mengubah TXID transaksi SegWit.”',
        truth:
          'Tidak. TXID sengaja dihitung dari data tanpa witness; yang berubah adalah WTXID, bukan penunjuk UTXO-nya.',
      },
      {
        myth: '“Alamat Taproot memperlihatkan semua syarat script yang dimiliki.”',
        truth:
          'Tidak. Di blockchain hanya tampak satu kunci Q; syarat lain tetap tersembunyi sampai script-path benar-benar dipakai.',
      },
    ],
  },
};
