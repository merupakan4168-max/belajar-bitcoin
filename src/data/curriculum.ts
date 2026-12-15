export type ModuleStatus = 'active' | 'upcoming';

export interface CurriculumModule {
  id: number;
  slug: string;
  title: string;
  shortTitle: string;
  summary: string;
  status: ModuleStatus;
  references: string[];
}

export const CURRICULUM_MODULES: CurriculumModule[] = [
  {
    id: 1,
    slug: 'hash',
    title: 'SHA-256, SHA-256d, dan HASH160',
    shortTitle: 'Fungsi Hash Bitcoin',
    summary: 'Sidik jari kriptografis satu arah untuk ID transaksi, header blok, dan ringkasan kunci publik.',
    status: 'active',
    references: ['src/hash.h', 'src/crypto/sha256.cpp', 'src/crypto/ripemd160.cpp'],
  },
  {
    id: 2,
    slug: 'keys',
    title: 'Kunci Privat, Kunci Publik, dan secp256k1',
    shortTitle: 'Kunci & Kurva Elliptik',
    summary: 'Perkalian titik kurva eliptik, format terkompresi 33-byte, dan pembuktian kepemilikan.',
    status: 'active',
    references: ['libsecp256k1', 'src/key.cpp', 'src/pubkey.cpp'],
  },
  {
    id: 3,
    slug: 'addresses',
    title: 'Alamat: Legacy, P2SH, SegWit, dan Taproot',
    shortTitle: 'Format Alamat',
    summary: 'Base58Check, Bech32 (BIP173), serta Bech32m (BIP350) beserta mekanisme checksum-nya.',
    status: 'active',
    references: ['BIP173', 'BIP350', 'src/key_io.cpp'],
  },
  {
    id: 4,
    slug: 'utxo-tx',
    title: 'Transaksi dan Model UTXO',
    shortTitle: 'Transaksi & UTXO',
    summary: 'Membedah byte transaksi mentah: version, vin, vout, compactSize, dan locktime.',
    status: 'active',
    references: ['src/primitives/transaction.h', 'src/coins.h'],
  },
  {
    id: 5,
    slug: 'script',
    title: 'Bitcoin Script dan Eksekusi Stack',
    shortTitle: 'Mesin Stack Script',
    summary: 'Menjalankan opcode langkah demi langkah pada mesin stack non-Turing-complete Bitcoin.',
    status: 'active',
    references: ['src/script/interpreter.cpp', 'src/script/script.h'],
  },
  {
    id: 6,
    slug: 'signatures',
    title: 'Tanda Tangan: Sighash, ECDSA, dan Schnorr',
    shortTitle: 'Sighash & Tanda Tangan',
    summary: 'Cara transaksi ditandatangani (BIP143, BIP340, BIP341) tanpa membocorkan kunci privat.',
    status: 'active',
    references: ['BIP340', 'BIP341', 'src/script/interpreter.cpp'],
  },
  {
    id: 7,
    slug: 'segwit-taproot',
    title: 'SegWit dan Taproot',
    shortTitle: 'SegWit & Taproot',
    summary: 'Pemisahan saksi (witness), penyelesaian masalah malleability, key-path, dan script-path MAST.',
    status: 'upcoming',
    references: ['BIP141', 'BIP341', 'BIP342'],
  },
  {
    id: 8,
    slug: 'mempool-fees',
    title: 'Mempool, Biaya, dan Weight',
    shortTitle: 'Mempool & Weight',
    summary: 'Perhitungan weight unit (WU), vbyte, sat/vB, RBF (BIP125), dan CPFP.',
    status: 'upcoming',
    references: ['BIP125', 'src/txmempool.cpp', 'src/policy/feerate.cpp'],
  },
  {
    id: 9,
    slug: 'merkle-blocks',
    title: 'Merkle Tree dan Struktur Blok',
    shortTitle: 'Merkle Tree & Blok',
    summary: 'Header blok 80-byte, pembangunan Merkle root, dan pembuktian SPV (Merkle branch).',
    status: 'upcoming',
    references: ['src/consensus/merkle.cpp', 'src/primitives/block.h'],
  },
  {
    id: 10,
    slug: 'pow-halving',
    title: 'Proof-of-Work, Kesulitan, dan Halving',
    shortTitle: 'Proof-of-Work & Target',
    summary: 'Konversi field nBits menjadi target 256-bit, retarget tiap 2016 blok, dan jadwal subsidi.',
    status: 'upcoming',
    references: ['src/pow.cpp', 'src/validation.cpp'],
  },
  {
    id: 11,
    slug: 'consensus-reorg',
    title: 'Validasi Blok, Chainwork, dan Reorg',
    shortTitle: 'Chainwork & Reorg',
    summary: 'Aturan konsensus penuh, pemilihan rantai berdasar akumulasi kerja terbesar, dan reorganisasi.',
    status: 'upcoming',
    references: ['src/validation.cpp', 'src/chain.h'],
  },
  {
    id: 12,
    slug: 'p2p-network',
    title: 'Jaringan P2P Antar Node',
    shortTitle: 'Protokol P2P Node',
    summary: 'Handshake version/verack, penyebaran inv/getdata, compact blocks (BIP152), dan transport v2.',
    status: 'upcoming',
    references: ['BIP152', 'BIP324', 'src/net_processing.cpp'],
  },
];
