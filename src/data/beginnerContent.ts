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
  8: {
    storyBody:
      'Bayangkan loket konser dengan jumlah kursi yang tetap setiap malam. Semua penonton mengantre di ruang tunggu (mempool) milik masing-masing node, bukan langsung duduk di aula blockchain. Karena kursi terbatas, panitia memanggil penonton yang menawarkan “uang parkir” per kursi paling tinggi — bukan yang membawa nominal tiket paling besar. Itulah fee rate: penambang memilih transaksi ber-sat/vB tertinggi. Jika antrian terlalu lama, pengirim dapat mengganti tawarannya lewat RBF, atau penerima membuat transaksi anak berfee tinggi (CPFP) agar paket keduanya ditarik bersama.',
    storyTakeaway:
      'Penambang memprioritaskan fee per vByte, bukan nominal koin — dan transaksi macet bisa diselamatkan lewat RBF atau CPFP.',
    takeaways: [
      'Satu blok maksimal 4.000.000 weight unit (≈1.000.000 vByte); ruang inilah yang diperebutkan semua transaksi di mempool.',
      'Fee rate (sat/vB) menentukan prioritas masuk blok: fee dibayar per ukuran data, bukan per nilai yang dikirim.',
      'RBF (pengirim menaikkan fee) dan CPFP (transaksi anak menarik induknya) adalah dua cara resmi menyelamatkan transaksi yang terjebak.',
    ],
    myths: [
      {
        myth: '“Fee mahal karena nilai yang saya kirim besar.”',
        truth:
          'Tidak. Fee = fee rate × ukuran transaksi dalam vByte. Mengirim 100 BTC dengan 1 input kecil biayanya sama dengan mengirim 0,001 BTC berukuran sama.',
      },
      {
        myth: '“Untuk mempercepat transaksi, penerima bisa melakukan RBF.”',
        truth:
          'Tidak. RBF hanya bisa dilakukan pemilik kunci input (pengirim). Penerima yang ingin membantu memakai CPFP: membelanjakan output yang belum terkonfirmasi lewat transaksi anak berfee tinggi.',
      },
    ],
  },
  9: {
    storyBody:
      'Bayangkan undian tanpa henti: setiap peserta menebak angka acak (nonce) pada sebuah kartu ringkas 80 byte, lalu memeriksa apakah hasil hash kartu itu berada di bawah angka batas (target). Tidak ada rumus pintar untuk menebak angka berikutnya — satu-satunya cara adalah mencoba lagi. Ketika angka tembus ditemukan, semua orang cukup memeriksa satu kali untuk memastikan undiannya sah. Setiap 2.016 blok, batas undian disesuaikan otomatis agar hadiah tetap terbit sekitar 10 menit sekali, dan hadiah koin baru dipotong separuh (halving) setiap 210.000 blok.',
    storyTakeaway:
      'Mining adalah lotre hash yang mahal dibuat tetapi instan diverifikasi — cukup sekali CheckProofOfWork untuk memeriksanya.',
    takeaways: [
      'Penambang meng-hash header 80 byte berulang-ulang (SHA-256d) sambil mengganti nonce sampai hasilnya ≤ target 256-bit dari nBits.',
      'Retarget setiap 2.016 blok menjaga ritme ±10 menit per blok, dengan perubahan dibatasi faktor 4× per periode.',
      'Subsidi coinbase mulai 50 BTC dan halving setiap 210.000 blok (geser bit nSubsidy >>= halvings), menuju batas total 21 juta BTC.',
    ],
    myths: [
      {
        myth: '“Penambang memecahkan persamaan matematika yang sulit.”',
        truth:
          'Tidak ada persamaan yang dipecahkan. Ini lotre probabilistik murni: menebak nonce sampai hash kebetulan berada di bawah target — tidak ada jalan pintas algoritmik.',
      },
      {
        myth: '“Mesin penambang paling cepat pasti selalu mendapat blok berikutnya.”',
        truth:
          'Peluang memang sebanding dengan share hashrate, tetapi hasilnya tetap acak per percobaan; mesin tercepat pun hanya memperbesar peluang, bukan menjamin kemenangan.',
      },
    ],
  },
  10: {
    storyBody:
      'Bayangkan barang masuk gudang melewati beberapa petugas pemeriksa bertahap. Petugas gerbang depan memeriksa segel pengiriman lebih dulu saat surat jalan tiba (AcceptBlockHeader). Saat paket blok tiba, petugas struktur mengecek isi paket bebas konteks: jumlah coinbase, akar Merkle, dan ukuran dasar pra-witness (CheckBlock), lalu petugas konteks mencocokkannya dengan riwayat surat jalan induk dan bobot total penuh (ContextualCheckBlock). Terakhir, saat cabang ini dipilih menjadi rak utama, barulah petugas gudang membuka database UTXO: apakah barang yang diklaim ada, relatif timelock-nya jatuh tempo, SigOps Cost dan tanda tangannya sah, dan imbalan coinbase tidak berlebih (ConnectBlock).',
    storyTakeaway:
      'Full node memisahkan audit header, isi bebas konteks, konteks induk, lalu UTXO sebelum saldo mana pun menjadi persisten.',
    takeaways: [
      'CheckBlock memeriksa struktur bebas konteks (Merkle, ukuran pra-witness, legacy SigOps); ContextualCheckBlock mengecek konteks induk (IsFinalTx BIP 113, BIP 34, witness commitment, bobot penuh 4M WU); ConnectBlock mengecek UTXO, BIP 68, SigOps Cost penuh, skrip, dan coinbase.',
      'Rantai pemenang ditentukan nChainWork (akumulasi GetBlockProof), bukan jumlah blok — sehingga reorg memutar blok lama memakai undo data lewat DisconnectBlock lalu menyambung cabang baru via ConnectBlock.',
      'Aturan konsensus berlaku mutlak di seluruh jaringan, sedangkan policy (standardness) hanya preferensi lokal mempool node yang bersangkutan.',
    ],
    myths: [
      {
        myth: '“Rantai dengan blok terbanyak selalu menang saat terjadi fork.”',
        truth:
          'Tidak. Node memilih cabang dengan nChainWork terbesar; cabang yang lebih pendek tetapi ber-target lebih kecil (lebih sulit) dapat mengalahkan yang lebih panjang.',
      },
      {
        myth: '“Transaksi yang ditolak mempool saya berarti ilegal di seluruh jaringan.”',
        truth:
          'Tidak selalu. Banyak penolakan mempool adalah aturan policy lokal (mis. dust atau fee di bawah minRelayTxFee); bila penambang tetap memasukkannya ke blok, full node lain tetap menerima blok itu selama aturan konsensusnya sah.',
      },
    ],
  },
  11: {
    storyBody:
      'Bayangkan pindah ke kota baru tanpa direktori kota. Anda menelepon beberapa agen tepercaya (DNS Seeds) hanya untuk mendapat nomor telepon awal, lalu menyimpan kenalan baru di dua buku alamat: buku “baru didengar” dan buku “pernah berhasil dihubungi” (AddrMan). Agar tidak dikepung satu geng dari subnet yang sama, buku alamat membatasi berapa kenalan dari satu blok /16. Saat berkenalan, Anda saling bertukar kartu nama (handshake version/verack), mengumumkan daftar isi tas sebelum menunjukkannya (inv/getdata), dan untuk blok baru cukup mengirim daftar isi singkat karena sebagian besar isinya sudah lebih dulu Anda dengar lewat mempool (Compact Blocks).',
    storyTakeaway:
      'Node menemukan peer secara terdesentralisasi lewat DNS Seeds dan AddrMan, lalu bertukar data sehemat mungkin antarpeer.',
    takeaways: [
      'AddrMan memisahkan tabel New (1.024 bucket) dan Tried (256 bucket) serta mengelompokkan per /16 untuk meredam Eclipse Attack.',
      'Sesi P2P dibuka dengan handshake version/verack dalam framing header 24 byte; pengumuman inv hanya mengirim ringkasan hash, getdata meminta yang belum dimiliki.',
      'Compact Blocks (BIP 152) mengirim header + short TXID 6 byte, dan Transport v2 (BIP 324) mengenkripsi lalu lintas P2P secara oportunistik.',
    ],
    myths: [
      {
        myth: '“Semua node Bitcoin terhubung ke satu server pusat.”',
        truth:
          'Tidak ada server pengarah pusat. Node adalah peer setara yang menemukan satu sama lain lewat DNS Seeds (hanya untuk bootstrap awal) lalu bertukar alamat langsung peer-to-peer.',
      },
      {
        myth: '“Setiap blok baru dikirim utuh 1,5 MB ke semua peer.”',
        truth:
          'Tidak. Node mengumumkan inv (ringkasan hash) dan peer hanya meminta yang belum dimiliki; dengan Compact Blocks, node cukup mengirim short TXID karena kebanyakan transaksi sudah ada di mempool penerima.',
      },
    ],
  },
  12: {
    storyBody:
      'Bayangkan dua orang langganan kafe yang membuka tab bersama: mereka menitipkan uang jaminan di kasir (funding tx 2-of-2 di blockchain), lalu mencatat utang-piutang di kertas pribadi yang ditandatangani berdua setiap kali ada pembelian. Setiap catatan baru mencabut catatan lama, jadi tidak ada yang bisa membawa kertas lama ke kasir untuk menagih lebih banyak. Untuk membayar orang ketiga yang tidak punya tab bersama, kasir meneruskan catatan lewat perantara dengan kunci rahasia satu kali (HTLC): invoice berisi sidik jari H, dan siapa pun yang membuka R sebelum tenggat menerima dana. Di Lightning, “kertas pribadi” itu adalah commitment transaction yang ditandatangani di luar rantai — blockchain hanya disentuh saat kanal dibuka dan ditutup.',
    storyTakeaway:
      'Lightning memindahkan pembayaran ke luar rantai dengan kunci bersama 2-of-2, tanpa pernah menyerahkan koin ke pihak ketiga.',
    takeaways: [
      'Kanal dibuka dengan funding tx 2-of-2 (1 tx Layer 1); setiap pembayaran adalah commitment transaction baru di luar rantai yang mencabut state lama lewat revocation key.',
      'Menyiar­kan commitment lama yang merugikan lawan memicu LN-Penalty: pihak jujur/watchtower dapat segera menyapu output revocable milik penyiar pada commitment itu selama jeda to_self_delay.',
      'HTLC multi-hop mengunci dana dengan H = SHA256(R) dan CLTV yang menurun per hop, sehingga perantara aman meneruskan pembayaran tanpa kanal langsung.',
    ],
    myths: [
      {
        myth: '“Lightning adalah blockchain terpisah yang mencetak koin/token sendiri.”',
        truth:
          'Tidak. Setiap satoshi di Lightning adalah UTXO Bitcoin asli di Layer 1; kanal hanya mencatat pembagiannya di luar rantai, tanpa token baru dan tanpa blockchain kedua.',
      },
      {
        myth: '“Setiap pembayaran Lightning tercatat satu transaksi di blockchain.”',
        truth:
          'Tidak. Pembayaran hanya memperbarui commitment di luar rantai. Blockchain hanya disentuh saat membuka kanal, menutupnya secara kooperatif/dipaksa, atau menangani sengketa.',
      },
    ],
  },
};
