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
    status: 'active',
    references: ['BIP141', 'BIP341', 'BIP342'],
  },
  {
    id: 8,
    slug: 'mempool-fees',
    title: 'Mempool, Biaya, dan Weight',
    shortTitle: 'Mempool & Weight',
    summary: 'Perhitungan weight unit (WU), vbyte, sat/vB, RBF (BIP125), dan CPFP.',
    status: 'active',
    references: ['BIP125', 'src/txmempool.cpp', 'src/policy/feerate.cpp'],
  },
  {
    id: 9,
    slug: 'pow-mining',
    title: 'Konsensus Proof-of-Work (PoW) dan Penambangan',
    shortTitle: 'PoW & Penambangan',
    summary: 'Header blok 80-byte, konversi nBits ke target 256-bit, pencarian nonce, retarget 2016 blok, dan subsidi halving.',
    status: 'active',
    references: ['src/pow.cpp', 'src/validation.cpp', 'src/primitives/block.h'],
  },
  {
    id: 10,
    slug: 'consensus-validation',
    title: 'Validasi Blok dan Aturan Konsensus',
    shortTitle: 'Validasi & Konsensus',
    summary: 'CheckBlock, ContextualCheckBlock, ConnectBlock, nChainWork, mekanisme reorg, serta aturan konsensus vs kebijakan mempool.',
    status: 'active',
    references: ['src/validation.cpp', 'src/chain.cpp', 'src/consensus/merkle.cpp'],
  },
  {
    id: 11,
    slug: 'p2p-network',
    title: 'Jaringan P2P dan Penemuan Peer',
    shortTitle: 'Jaringan P2P Node',
    summary: 'DNS Seeds, AddrMan /16 anti-Eclipse, framing 24-byte version/verack, inv/getdata, Compact Blocks (BIP 152), dan Transport v2 (BIP 324).',
    status: 'active',
    references: ['BIP 152', 'BIP 155', 'BIP 324', 'src/net.cpp', 'src/addrman.cpp'],
  },
  {
    id: 12,
    slug: 'layer2-lightning',
    title: 'Skalabilitas dan Lapisan Kedua (Lightning Network)',
    shortTitle: 'Lightning & Layer 2',
    summary: 'Payment Channel 2-of-2, Commitment & LN-Penalty, HTLC multi-hop SHA-256/CLTV, BOLT #2/#3/#11, dan Taproot/PTLC.',
    status: 'active',
    references: ['BOLT #2', 'BOLT #3', 'BOLT #11', 'BIP 141', 'BIP 340'],
  },
];
