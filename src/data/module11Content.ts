export interface CodeExampleM11 {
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

export const MODULE11_CODE_EXAMPLES: CodeExampleM11[] = [
  {
    id: 'v1-header',
    title: 'Menyusun Header Pesan P2P 24-Byte & Checksum SHA-256d (V1Transport)',
    plainGuide:
      'Penjelasan sederhana: Pada protokol P2P v1, setiap pesan diawali header tepat 24 byte: 4 byte magic jaringan (0xf9beb4d9 di Mainnet), 12 byte nama perintah zero-padded, 4 byte panjang payload little-endian, dan 4 byte pertama dari SHA-256d(payload) sebagai pendeteksi korupsi data.',
    filePath: 'src/net.cpp',
    functionName: 'V1Transport::SerializeMessage',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/net.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `CMessageHeader hdr(Params().MessageStart(), msg.m_type.c_str(), msg.m_data.size());
uint256 hash = Hash(msg.m_data);
memcpy(hdr.pchChecksum, hash.begin(), CMessageHeader::CHECKSUM_SIZE); // 4 byte

// Urutan wire 24-byte:
// [4B pchMessageStart][12B pchCommand][4B nMessageSize][4B pchChecksum]`,
    simplifiedCode: `// src/crypto/p2p.ts
const hashRes = sha256d(payloadBytes);
const checksumBytes = hashRes.secondPass.digestBytes.slice(0, 4);

// [4B magicHex][12B commandHex12][4B lengthHex4Le][4B checksumHex4][payloadHex]
return {
  magicHex: NETWORK_MAGICS[network].magicHex,
  commandHex12: bytesToHex(cmdBytes12),
  lengthHex4Le: bytesToHex(lengthBytes4Le),
  checksumHex4: bytesToHex(checksumBytes),
};`,
    originalSummary:
      'Magic bytes berbeda antar jaringan (Mainnet 0xf9beb4d9, Testnet3 0x0b110907, Signet 0x0a03cf40) agar node salah jaringan langsung terputus saat handshake.',
    simplifiedSummary:
      'Implementasi TypeScript menghitung checksum 4-byte SHA-256d secara real time untuk setiap perintah dan payload.',
  },
  {
    id: 'addrman-bucket',
    title: 'Penempatan IP ke Bucket AddrMan Berbasis Subnet /16 (CAddrMan::GetNewBucket)',
    plainGuide:
      'Penjelasan sederhana: Untuk mencegah Eclipse Attack (satu pihak memonopoli semua IP peer di buku alamat node), Bitcoin Core memetakan alamat peer berdasarkan awalan grup /16 dan kunci rahasia lokal node ke dalam 1.024 bucket New atau 256 bucket Tried.',
    filePath: 'src/addrman.cpp',
    functionName: 'AddrInfo::GetNewBucket',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/addrman.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `int AddrInfo::GetNewBucket(const uint256& nKey, const CNetAddr& src) const
{
    std::vector<unsigned char> vchSourceGroupKey = src.GetGroup(asmap);
    uint64_t hash1 = (CHashWriter(SER_GETHASH, 0) << nKey << GetGroup(asmap) << vchSourceGroupKey)
                         .GetCheapHash();
    uint64_t hash2 = (CHashWriter(SER_GETHASH, 0) << nKey << vchSourceGroupKey
                         << (hash1 % ADDRMAN_NEW_BUCKETS_PER_SOURCE_GROUP))
                         .GetCheapHash();
    return hash2 % ADDRMAN_NEW_BUCKET_COUNT; // 1024 bucket
}`,
    simplifiedCode: `// src/crypto/p2p.ts
const subnetGroup = \`\${parts[0]}.\${parts[1]}.0.0/16\`;
const bucketCount = table === 'NEW' ? 1024 : 256;
const digest = sha256(utf8ToBytes(\`\${nodeSecretSalt}:\${table}:\${subnetGroup}:\${ip}\`));
const bucketIndex = new DataView(digest.buffer).getUint32(0, true) % bucketCount;`,
    originalSummary:
      'Penggunaan nKey rahasia memastikan penyerang luar tidak bisa menebak alamat mana yang akan menimpa slot peer lain di tabel AddrMan.',
    simplifiedSummary:
      'Simulator memperlihatkan bagaimana dua IP dari blok /16 yang sama diarahkan dalam ruang grup terbatas agar keragaman subnet terjaga.',
  },
  {
    id: 'compact-block',
    title: 'Menyebarkan Blok dengan Short TXID 6-Byte (BIP 152 Compact Block)',
    plainGuide:
      'Penjelasan sederhana: Saat blok baru ditemukan, pengirim membangun short TXID berukuran 6 byte per transaksi memakai SipHash-2-4 + nonce acak agar peer yang sudah punya transaksi di mempool dapat merakit ulang blok penuh tanpa mengunduh ulang megabyte data.',
    filePath: 'src/blockencodings.cpp',
    functionName: 'CBlockHeaderAndShortTxIDs',
    githubUrl: 'https://github.com/bitcoin/bitcoin/blob/master/src/blockencodings.cpp',
    languageNote: 'C++ (Bitcoin Core)',
    originalCode: `// Hanya mengirim header 80B, nonce 64-bit, daftar shortid 6-byte,
// dan transaksi prefilled (minimal coinbase di indeks 0):
uint64_t shortid = SipHashUint256(shorttxidk0, shorttxidk1, tx->GetWitnessHash())
                   & 0xffffffffffffULL; // 48-bit (6 byte)`,
    simplifiedCode: `// src/crypto/p2p.ts
const shortIdsCount = Math.max(0, txCount - 1);
const cmpctBytes = 80 + 8 + 3 + shortIdsCount * 6 + prefilledCoinbaseBytes;
const missingCount = Math.round((shortIdsCount * (100 - mempoolHitPercent)) / 100);
const totalCompactBytes = cmpctBytes + (missingCount > 0 ? 24 + missingCount * (avgTxBytes + 2) : 0);`,
    originalSummary:
      'High-bandwidth compact blocks (sendcmpct version 2) dikirim segera sebelum pengirim selesai memvalidasi isi transaksi, memangkas waktu propagasi global.',
    simplifiedSummary:
      'Perhitungan simulator menaksir ukuran pesan cmpctblock serta round-trip tambahan getblocktxn/blocktxn berdasarkan tingkat kecocokan mempool.',
  },
];

export interface QuizQuestionM11 {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE11_QUIZ: QuizQuestionM11[] = [
  {
    id: 'm11-q1',
    question:
      'Mengapa Bitcoin Core membagi 10 koneksi outbound default menjadi 8 full-relay dan 2 block-relay-only?',
    options: [
      'Agar 2 koneksi block-relay-only merahasiakan topologinya dari penyadapan mempool/addr sehingga sangat menyulitkan serangan isolasi (Eclipse Attack)',
      'Karena 2 koneksi block-relay-only bertugas melakukan mining solo untuk node',
      'Karena protokol P2P tidak mengizinkan lebih dari 8 peer menerima transaksi',
      'Untuk membatasi kapasitas blok di bawah 1 MB',
    ],
    correctIndex: 0,
    explanation:
      'Dua koneksi block-relay-only tidak pernah bertukar transaksi mempool maupun alamat addr, sehingga pihak luar sulit memetakan kepada siapa node Anda terhubung—menjadi benteng utama anti-Eclipse Attack.',
  },
  {
    id: 'm11-q2',
    question:
      'Bagaimana cara Compact Block Relay (BIP 152) mengurangi bandwidth pengiriman blok baru dari ~1,5 MB menjadi sekitar ~18 KB?',
    options: [
      'Dengan mengompres tanda tangan Schnorr memakai algoritma ZIP sebelum dikirim',
      'Dengan mengganti data transaksi penuh menjadi short TXID berukuran 6 byte per transaksi karena sebagian besar transaksi sudah ada di mempool penerima',
      'Dengan hanya mengirim transaksi coinbase dan membuang transaksi pengguna lainnya',
      'Dengan meminta node penerima mengunduh ulang blok dari DNS Seed',
    ],
    correctIndex: 1,
    explanation:
      'Karena peer biasanya sudah memiliki 95–99% transaksi di mempool-nya, pesan cmpctblock cukup mengirim header 80-byte, coinbase, dan short TXID 6-byte. Transaksi yang belum ada saja yang diminta lewat getblocktxn.',
  },
  {
    id: 'm11-q3',
    question:
      'Apa keunggulan utama Transport v2 (BIP 324) dibanding protokol P2P v1 klasik di Bitcoin Core?',
    options: [
      'Menghapus kebutuhan header blok 80-byte dalam penambangan PoW',
      'Mengubah ukuran blok maksimal menjadi 8 MB',
      'Mengenkripsi seluruh lalu lintas pesan peer-to-peer memakai ElligatorSwift + ChaCha20-Poly1305 agar paket terlihat acak dan tahan penyadapan/manipulasi ISP',
      'Menggantikan semua alamat IPv4 dengan server cloud terpusat',
    ],
    correctIndex: 2,
    explanation:
      'Protokol P2P v1 klasik mengirim header magic bytes dan isi transaksi dalam teks polos. BIP 324 mengenkripsi seluruh aliran TCP secara oportunistik sehingga pihak ketiga tidak dapat membaca atau memodifikasi pesan peer tanpa terdeteksi.',
  },
];
