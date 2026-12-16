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
  8: {
    title: 'Antrean yang Dipilih Harga Ruang, Bukan Nominal',
    intro:
      'Mempool bukan antrean siapa cepat dia dapat. Skenario ini menunjukkan bagaimana penambang mengurutkan transaksi dengan sat/vB, lalu dua cara resmi menyelamatkan transaksi yang terjebak.',
    steps: [
      {
        id: 'm8-order',
        title: 'Urutan blok ditentukan fee rate',
        instruction:
          'Di tab Antrean Mempool & Blok, bandingkan Tx A (cepat), Tx F (batch bursa), dan Tx C (parent macet). Perhatikan posisi dan sat/vB masing-masing.',
        observe:
          'Template blok memilih sat/vB tertinggi lebih dulu — nominal kirim tidak ikut menentukan urutan, ukuran vByte-lah yang dihitung.',
      },
      {
        id: 'm8-cap',
        title: 'Kecilkan kapasitas blok simulasi',
        instruction:
          'Masih di tab yang sama, turunkan slider Kapasitas blok simulasi dan lihat statistik Terpakai, Bobot Blok, dan Clearing Rate.',
        observe:
          'Hanya transaksi dengan skor antrean tertinggi yang muat; sisanya tertinggal di mempool — inilah yang terjadi saat jaringan sibuk.',
      },
      {
        id: 'm8-rbf',
        title: 'Bump fee lewat RBF',
        instruction:
          'Buka tab Simulasi RBF (BIP 125), pastikan opt-in RBF aktif, lalu naikkan fee transaksi pengganti hingga memenuhi syarat tambahan fee inkremental.',
        observe:
          'Versi baru membelanjakan input yang sama dengan fee lebih tinggi; transaksi lama tergusur dari mempool tanpa menambah ruang blok.',
      },
      {
        id: 'm8-cpfp',
        title: 'Tarik induk lewat anak (CPFP)',
        instruction:
          'Buka tab Simulasi CPFP, pasangkan Tx G (child berfee tinggi) dari Tx C, lalu naikkan fee child lewat slider yang tersedia.',
        observe:
          'Skor paket parent+child naik bersama: penambang menilai keduanya sebagai satu paket, sehingga Tx C yang macet ikut masuk blok.',
      },
    ],
  },
  9: {
    title: 'Undi Hash Sampai Menembus Target',
    intro:
      'Penambangan terlihat seperti sulap sampai Anda menjalankannya sendiri. Empat percobaan ini memperlihatkan lotre nonce, arti nBits, dan termostat kesulitannya.',
    steps: [
      {
        id: 'm9-lottery',
        title: 'Mulai tambang nonce',
        instruction:
          'Di tab Penambang Header 80-Byte, tekan Mulai Tambang Nonce dan saksikan jumlah percobaan serta hash berubah setiap langkah.',
        observe:
          'Setiap percobaan hanya mengganti nNonce pada header 80 byte lalu meng-hash ulang — tidak ada pola yang bisa ditebak sebelumnya.',
      },
      {
        id: 'm9-genesis',
        title: 'Hash blok Genesis sebagai bukti',
        instruction:
          'Kembalikan nilai header ke bawaan Genesis (nonce 2083236893) dan bandingkan hash-nya yang diawali banyak angka nol dengan target dari nBits 0x1d00ffff.',
        observe:
          'Hash Genesis memenuhi syarat blockHash ≤ target — inilah bukti kerja yang diverifikasi semua orang hanya dengan satu kali hash.',
      },
      {
        id: 'm9-nbits',
        title: 'Dekode nBits menjadi target',
        instruction:
          'Buka tab Dekode nBits → Target 256-bit, lalu bergantian memilih preset Genesis (difficulty 1) dan Sandbox Mudah (0x200fffff).',
        observe:
          'nBits hanyalah target 256-bit dalam format ringkas 4 byte; exponent-nya menentukan seberapa kecil target dan seberapa besar kesulitan.',
      },
      {
        id: 'm9-retarget',
        title: 'Retarget dan halving, dua termostat',
        instruction:
          'Di tab Retarget 2.016 & Halving, ubah waktu rata-rata blok (bawaan 8 menit), lalu geser tinggi subsidi ke 840.000.',
        observe:
          'Target menyesuaikan diri (dijepit maksimal 4×) agar blok tetap ±10 menit; pada 840.000 subsidi berada di era 4, yaitu 3,125 BTC per blok.',
      },
    ],
  },
  10: {
    title: 'Tiga Gerbang Audit Sebelum Saldo Berubah',
    intro:
      'Blok yang lolos PoW belum tentu sah. Skenario ini menjalankan pipeline validasi 3 tahap pada model simulasi ini (bukan validator Bitcoin Core lengkap), mematahkannya dengan preset perangkap, lalu membandingkan fork dan kebijakan mempool.',
    steps: [
      {
        id: 'm10-pipeline',
        title: 'Jalankan preset lolos model simulasi',
        instruction:
          'Di tab Pipeline Validasi 3 Tahap, jalankan preset Lolos Model Simulasi #840.005 dan ikuti hasil CheckBlock, ContextualCheckBlock, lalu ConnectBlock.',
        observe:
          'Ketiga tahap model simulasi lolos: struktur bebas konteks, konteks induk (BIP 34/nLockTime BIP 113/bobot penuh), dan verifikasi UTXO + batas coinbase.',
      },
      {
        id: 'm10-coinbase',
        title: 'Blok perangkap: coinbase +1 satoshi',
        instruction:
          'Pilih preset coinbase yang mengklaim 1 satoshi lebih banyak dari subsidy + fee, lalu jalankan kembali pipelinenya.',
        observe:
          'Blok ditolak di ConnectBlock — satu satoshi berlebih saja melanggar aturan ekonomi konsensus, tak peduli PoW-nya sah.',
      },
      {
        id: 'm10-reorg',
        title: 'Chainwork mengalahkan jumlah blok',
        instruction:
          'Buka tab Fork, nChainWork & Reorg, lalu ubah jumlah/nBits blok cabang B hingga nChainWork-nya melampaui cabang A.',
        observe:
          'Node melakukan reorg: DisconnectBlock memutar balik cabang lama, ConnectBlock menerapkan cabang pemenang — jumlah blok yang lebih sedikit pun bisa menang.',
      },
      {
        id: 'm10-policy',
        title: 'Ditolak mempool ≠ ilegal',
        instruction:
          'Di tab Consensus vs Policy Mempool, bandingkan pelanggaran policy (dust/non-standar) dengan pelanggaran konsensus (mis. signature buruk).',
        observe:
          'Blok berisi pelanggaran policy tetap diterima full node bila konsensusnya sah; pelanggaran konsensus ditolak permanen di mana pun.',
      },
    ],
  },
  11: {
    title: 'Berkenalan Tanpa Direktur Pusat',
    intro:
      'Node Bitcoin menemukan temannya sendiri, menjaga buku alamatnya, dan bertukar data sehemat mungkin. Skenario ini menelusuri keempat proses itu di simulator.',
    steps: [
      {
        id: 'm11-framing',
        title: 'Bedah framing header 24 byte',
        instruction:
          'Di tab Framing 24-Byte & Handshake, pilih command version dan perhatikan rincian Magic, Command, Length, serta Checksum payload-nya.',
        observe:
          'Setiap pesan P2P v1 dibungkus header 24 byte; checksum-nya adalah 4 byte pertama SHA256d(payload), dengan magic berbeda per jaringan.',
      },
      {
        id: 'm11-handshake',
        title: 'Jalankan handshake version/verack',
        instruction:
          'Lanjutkan langkah-langkah handshake di tab yang sama sampai verack terkirim dan sesi dinyatakan terbentuk.',
        observe:
          'Kedua pihak saling menukar versi protokol, layanan (NODE_NETWORK/NODE_WITNESS), dan tinggi blok sebelum data apa pun mengalir.',
      },
      {
        id: 'm11-addrman',
        title: 'Uji anti-Eclipse di AddrMan',
        instruction:
          'Buka tab AddrMan /16 & Slot Peer. Masukkan IP dari ISP yang sama dalam satu /16 (mis. 185.22.99.8) versus subnet berbeda, dan bandingkan tabel NEW/TRIED.',
        observe:
          'Alamat dari /16 yang sama dikelompokkan dalam bucket yang sama — penyewa ribuan IP se-subnet tidak bisa mendominasi buku alamat Anda.',
      },
      {
        id: 'm11-compact',
        title: 'Compact Block: kirim short TXID saja',
        instruction:
          'Di tab Compact Block (BIP 152), naikkan/turunkan jumlah transaksi dan persentase hit mempool, lalu amati ukuran pesan cmpctblock.',
        observe:
          'Node hanya mengirim header 80 byte + short TXID 6 byte per transaksi; penerima meminta yang kurang saja via getblocktxn — hemat hingga ±98%.',
      },
    ],
  },
  12: {
    title: 'Tab Pribadi di Atas Blockchain',
    intro:
      'Lightning tidak mengganti Bitcoin — ia mencatat janji pembayaran di luar rantai dengan pengaman yang sama. Skenario ini membuka kanal, menguji kecurangan, dan meneruskan HTLC multi-hop.',
    steps: [
      {
        id: 'm12-transfer',
        title: 'Transfer off-chain antarstate',
        instruction:
          'Di tab Payment Channel & LN-Penalty, ubah jumlah transfer lalu lakukan satu pembayaran dari Alice ke Bob; perhatikan saldo dan nomor commitment yang berubah.',
        observe:
          'Saldo berpindah di luar rantai: commitment baru menggantikan state lama, dan kunci pencabut (revocation) state lama sudah diserahkan lebih dulu.',
      },
      {
        id: 'm12-penalty',
        title: 'Siaran commitment lama = bangkrut',
        instruction:
          'Masih di tab yang sama, pilih siarkan commitment lama yang menguntungkan penyiar, lalu jalankan penyelesaiannya.',
        observe:
          'Pihak jujur/watchtower memakai revocation key selama jeda to_self_delay untuk menyapu output revocable milik penyiar dari commitment yang disiarkan (bukan otomatis seluruh saldo kanal) — itulah LN-Penalty.',
      },
      {
        id: 'm12-htlc',
        title: 'Lalui rute multi-hop dengan H dan R',
        instruction:
          'Buka tab Rute Multi-Hop HTLC (SHA-256): jalankan fase 1 Buat Invoice (H), 2 Kunci HTLC Maju, lalu 3 Buka R & Cairkan.',
        observe:
          'Setiap hop mengunci dana dengan syarat “tunjukkan R sebelum CLTV”; hanya pembocoran R di hop terakhir yang menggerakkan rantai klaim mundur.',
      },
      {
        id: 'm12-timeout',
        title: 'Timeout mengembalikan dana',
        instruction:
          'Ulangi rute HTLC, tetapi kali ini jalankan fase 4 Simulasi Timeout tanpa membuka R.',
        observe:
          'Lewat batas CLTV, syarat hash kedaluwarsa dan dana otomatis kembali ke pengirim di setiap hop — tidak ada pihak perantara yang bisa menahan dana.',
      },
    ],
  },
};
