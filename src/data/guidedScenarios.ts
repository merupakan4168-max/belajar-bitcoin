export interface GuidedScenarioStep {
  id: string;
  title: string;
  instruction: string;
  observe: string;
}

export interface GuidedScenarioContent {
  title: string;
  intro: string;
  steps: GuidedScenarioStep[];
}

export const GUIDED_SCENARIOS: Record<number, GuidedScenarioContent> = {
  1: {
    title: 'Rasakan Efek Avalanche Sendiri',
    intro:
      'Tiga percobaan singkat ini mengubah cara Anda memandang fungsi hash: dari "teks yang diacak" menjadi sidik jari yang tidak bisa dipalsukan.',
    steps: [
      {
        id: 'm1-avalanche',
        title: 'Ubah satu huruf saja',
        instruction:
          'Di simulator, ketik bitcoin, lalu ubah satu huruf terakhirnya menjadi bitcoio dan tekan hitung.',
        observe:
          'Seluruh output SHA-256 berubah total — inilah efek avalanche: perubahan kecil pada input menghasilkan output yang sama sekali berbeda.',
      },
      {
        id: 'm1-vector',
        title: 'Bandingkan dengan vektor uji resmi',
        instruction:
          'Ubah mode input menjadi byte heksadesimal, lalu masukkan 616263 (teks "abc").',
        observe:
          'Hasil SHA-256 untuk "abc" sama persis dengan vektor uji resmi — hash bersifat deterministik di semua perangkat.',
      },
      {
        id: 'm1-double',
        title: 'Hash dua kali (SHA-256d)',
        instruction:
          'Perhatikan jalur SHA-256d di simulator: hasil SHA-256 pertama di-hash sekali lagi.',
        observe:
          'Bitcoin memakai hash ganda untuk TXID dan hash blok, sehingga hasil akhir melewati dua kali proses avalanche.',
      },
      {
        id: 'm1-hash160',
        title: 'Dari SHA-256 ke HASH160',
        instruction:
          'Bandingkan SHA-256 utuh dengan HASH160 (RIPEMD-160 dari SHA-256) pada simulator atau lembar hitung.',
        observe:
          'HASH160 memendekkan 256 bit menjadi 160 bit — cukup sebagai sidik jari kunci publik pada alamat.',
      },
    ],
  },
  2: {
    title: 'Dari Angka Rahasia Menjadi Titik di Kurva',
    intro:
      'Kunci privat hanya sebuah angka. Skenario ini menunjukkan bagaimana angka itu naik ke kurva elliptic dan mengapa tidak bisa diturunkan kembali.',
    steps: [
      {
        id: 'm2-k1',
        title: 'Mulai dari kunci privat 1',
        instruction:
          'Masukkan kunci privat heksadesimal 00…01 (angka 1) di simulator, lalu perhatikan titik publik Q.',
        observe:
          'Q tepat berada di titik generator G itu sendiri, karena 1 × G = G.',
      },
      {
        id: 'm2-k2',
        title: 'Lipatgandakan: kunci = 2',
        instruction: 'Ubah kunci privat menjadi 2 dan jalankan kembali perhitungannya.',
        observe:
          'Q sekarang adalah hasil point doubling: titik G digandakan mengikuti aturan kurva y² = x³ + 7.',
      },
      {
        id: 'm2-big',
        title: 'Saksikan lompatan besar',
        instruction:
          'Masukkan kunci contoh klasik yang panjang dari simulator dan jalankan animasinya.',
        observe:
          'Perhitungannya adalah double-and-add ratusan langkah, tetapi hasilnya deterministik dan tidak dapat dibalik ke kunci privatnya.',
      },
      {
        id: 'm2-compressed',
        title: 'Kompresi kunci publik',
        instruction:
          'Bandingkan kunci publik terkompresi (33 byte, diawali 02/03) dengan bentuk tak-terkompresi (65 byte).',
        observe:
          'Koordinat x ditambah satu bit parity y sudah cukup merekonstruksi titiknya — bentuk kompres inilah yang dipakai alamat modern.',
      },
    ],
  },
  3: {
    title: 'Satu Kunci, Banyak Format Alamat',
    intro:
      'Alamat bukan hal baru setiap kali; ia adalah payload yang dikemas dengan cara berbeda. Buktikan sendiri dengan empat percobaan ini.',
    steps: [
      {
        id: 'm3-many',
        title: 'Satu kunci publik, banyak alamat',
        instruction:
          'Di simulator, biarkan kunci publik tetap, lalu amati alamat yang dihasilkan untuk setiap format.',
        observe:
          'P2PKH, P2SH-P2WPKH, P2WPKH, dan P2TR semuanya berasal dari kunci yang sama — yang berubah hanya pembungkus dan payload-nya.',
      },
      {
        id: 'm3-same-payload',
        title: 'Payload sama, kemasan berbeda',
        instruction:
          'Bandingkan payload 20 byte yang sama pada format Base58Check dan Bech32/Bech32m.',
        observe:
          'Perbedaan alamat murni berasal dari byte versi atau hrp dan cara checksum dihitung, bukan dari isi payload.',
      },
      {
        id: 'm3-testnet',
        title: 'Ganti jaringan ke testnet',
        instruction: 'Alihkan simulator ke jaringan testnet.',
        observe:
          'Alamat berubah awalan (tb1…, m/n…) karena byte versinya berbeda, sedangkan payload tetap sama.',
      },
      {
        id: 'm3-checksum',
        title: 'Uji kekuatan checksum',
        instruction:
          'Salin alamat hasil simulator ke lembar hitung, lalu ubah satu karakter alfanumeriknya.',
        observe:
          'Checksum menolak alamat yang diubah: satu karakter salah berarti alamat tidak valid.',
      },
    ],
  },
  4: {
    title: 'Bangun Transaksi dari Kepingan UTXO',
    intro:
      'Dompet Bitcoin tidak punya saldo; ia punya kepingan. Skenario ini membuat Anda memilih kepingan, membayar fee, dan berurusan dengan kembalian dust.',
    steps: [
      {
        id: 'm4-choose',
        title: 'Pilih koin yang akan dibelanjakan',
        instruction:
          'Centang satu atau dua UTXO di simulator hingga totalnya menutupi jumlah kirim ditambah fee.',
        observe:
          'Transaksi memilih UTXO secara utuh — tidak ada "uang pas" setengah keping; sisanya selalu dibuat output kembalian baru.',
      },
      {
        id: 'm4-fee',
        title: 'Atur jumlah kirim dan fee',
        instruction: 'Turunkan fee secara bertahap di simulator dan perhatikan kembalian yang tersisa.',
        observe:
          'Kembalian menyusut seiring fee naik; fee sebenarnya adalah selisih input dikurangi (output + kembalian).',
      },
      {
        id: 'm4-dust',
        title: 'Kenali kembalian dust',
        instruction:
          'Buat kembalian lebih kecil dari 546 sat — misalnya dengan fee besar atau jumlah kirim besar.',
        observe:
          'Kembalian sebesar itu ditolak jaringan bila dibuat output (dust); di simulator ia hangus menjadi fee tambahan.',
      },
      {
        id: 'm4-rbf',
        title: 'Nyalakan Replace-By-Fee',
        instruction: 'Aktifkan RBF pada transaksi percobaan lalu naikkan fee-nya.',
        observe:
          'Transaksi yang belum terkonfirmasi dapat diganti selama flag sequence-nya mengizinkan (mis. 0xfffffffd).',
      },
    ],
  },
  5: {
    title: 'Baca Stack Seperti Membaca Tumpukan Piring',
    intro:
      'Bitcoin Script berjalan di atas sebuah tumpukan. Jalankan simulator langkah demi langkah dan saksikan nilai bergerak seperti piring di rak.',
    steps: [
      {
        id: 'm5-run',
        title: 'Jalankan script dasar',
        instruction:
          'Jalankan preset bawaan simulator dan ikuti nilai stack berubah pada setiap opcode.',
        observe:
          'Setiap opcode menekan (push) atau mengambil (pop) nilai dari stack secara berurutan.',
      },
      {
        id: 'm5-lifo',
        title: 'LIFO: terakhir masuk, pertama keluar',
        instruction:
          'Perhatikan urutan push lalu pop pada preset yang tersedia di simulator.',
        observe:
          'Nilai yang paling akhir masuklah yang pertama diproses — persis tumpukan piring.',
      },
      {
        id: 'm5-false',
        title: 'Uji kebenaran akhir',
        instruction:
          'Ubah satu angka pada script sampai hasil akhirnya false, lalu jalankan lagi.',
        observe:
          'Eksekusi dinyatakan tidak valid: stack akhir harus berisi TRUE (bukan nol) agar scriptPubKey terpenuhi.',
      },
      {
        id: 'm5-limited',
        title: 'Kenapa script ini terbatas',
        instruction:
          'Cari opcode yang tidak tersedia di simulator (misalnya tidak ada loop atau perulangan tanpa batas).',
        observe:
          'Bitcoin Script sengaja tidak Turing-complete: setiap script pasti berhenti dalam jumlah langkah yang terbatas.',
      },
    ],
  },
  6: {
    title: 'Apa yang Sebenarnya Ditandatangani',
    intro:
      'Tanda tangan bukan membubuhkan tinta pada transaksi mentah. Skenario ini menunjukkan tiga hal yang diikat sighash, dan bencana saat nonce dipakai ulang.',
    steps: [
      {
        id: 'm6-sighash',
        title: 'Sentuh sighash-nya',
        instruction:
          'Di tab Sighash, ubah jumlah kirim sedikit saja dan jalankan ulang perhitungannya.',
        observe:
          'Digest sighash berubah total — tanda tangan lama tidak lagi valid untuk transaksi versi baru.',
      },
      {
        id: 'm6-flags',
        title: 'SIGHASH_ALL vs ANYONECANPAY',
        instruction: 'Bandingkan flag ALL dengan ANYONECANPAY pada tab yang sama.',
        observe:
          'ANYONECANPAY hanya mengikat tanda tangan pada satu input, sehingga output lain masih bisa ditambahkan sesudahnya.',
      },
      {
        id: 'm6-schnorr',
        title: 'ECDSA vs Schnorr',
        instruction: 'Buka tab bandingkan tanda tangan dan jalankan kedua skema untuk pesan yang sama.',
        observe:
          'Keduanya diverifikasi dengan kunci publik, tetapi Schnorr BIP 340 memakai kunci x-only dan mendukung agregasi multi-tanda tangan.',
      },
      {
        id: 'm6-nonce',
        title: 'Jangan pakai ulang nonce k',
        instruction:
          'Di tab nonce reuse, tanda-tangani dua pesan berbeda dengan nilai k yang sama.',
        observe:
          'Dua persamaan untuk satu rahasia membuka kunci privat — sebab itu nonce harus unik dan dibuat aman, misalnya RFC 6979.',
      },
    ],
  },
  7: {
    title: 'Dua Jalan Keluar dari Satu Alamat',
    intro:
      'Alamat Taproot menyembunyikan banyak kemungkinan di balik satu kunci. Skenario ini membandingkan jalur kunci yang ringkas dengan jalur skrip MAST.',
    steps: [
      {
        id: 'm7-malleability',
        title: 'TXID tetap, wtxid berubah',
        instruction:
          'Di tab malleability, ubah witness transaksi (misalnya dengan tamper) lalu bandingkan TXID dan wtxid.',
        observe:
          'TXID tidak ikut berubah karena saksi tidak masuk hitungannya; wtxid berubah — inilah inti pemisahan witness pada SegWit.',
      },
      {
        id: 'm7-keypath',
        title: 'Key-path: jalur paling hemat',
        instruction: 'Di tab bandingkan, aktifkan mode P2TR key-path.',
        observe:
          'Witness hanya berisi satu tanda tangan Schnorr 64 byte — seluruh skrip MAST sama sekali tidak terlihat di blockchain.',
      },
      {
        id: 'm7-scriptpath',
        title: 'Script-path: buka satu daun',
        instruction:
          'Beralih ke P2TR script-path dan gunakan daun TapScript yang berbeda.',
        observe:
          'Hanya daun yang dipakai, beserta control block-nya, yang terungkap; daun lain tetap tersembunyi di dalam tweak alamat.',
      },
      {
        id: 'm7-same-address',
        title: 'Alamat tidak ikut berubah',
        instruction: 'Bandingkan alamat bc1p… yang dihasilkan pada kedua mode.',
        observe:
          'Kedua jalur bermuara ke output key Q yang sama — pengirim tidak tahu jalur mana yang nantinya Anda pakai.',
      },
    ],
  },
};
