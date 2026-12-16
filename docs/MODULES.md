# Modul

Daftar 12 modul kurikulum (`src/data/curriculum.ts`). Label status mengikuti *Definition of Done* di dokumen audit: **Educational** (simulasi konsep), **Partial** (sebagian aturan protokol diimplementasikan), **Vector-tested** (cocok dengan test vector yang dicantumkan). Tidak ada modul yang berlabel *Integration-tested* terhadap node/Bitcoin Core — tidak ada klaim kesetaraan dengan Bitcoin Core.

Test untuk semua modul dijalankan dengan `npm test` (Vitest). Untuk satu modul: `npx vitest run tests/crypto/<file>.test.ts`.

---

## Modul 1 — SHA-256, SHA-256d, dan HASH160

- **Tujuan:** memahami pesan → padding → blok 64 byte → kompresi SHA-256, SHA-256d, HASH160 (RIPEMD-160∘SHA-256), dan efek avalanche sebagai sifat statistik.
- **Prasyarat:** tidak ada (modul pertama).
- **File:** `src/crypto/hash.ts`; simulator `HashSimulator.tsx`, `HashFlowAnimation.tsx`, `ByteHexVisualizer.tsx`; kalkulator `src/calculators/module1.ts`; test `tests/crypto/hash.test.ts`.
- **Spesifikasi:** FIPS 180-4 SHA-256, RIPEMD-160; pemakaian Bitcoin di `src/hash.h`, `src/crypto/sha256.cpp`, `src/crypto/ripemd160.cpp`.
- **Status:** Vector-tested (vektor standar SHA-256 untuk panjang 0/3/1.000.000, cross-check `node:crypto`, header Genesis, jalur fast vs trace identik).
- **Batasan:** implementasi murni edukatif; tidak ada klaim kecepatan produksi.

## Modul 2 — Kunci Privat, Kunci Publik, dan secp256k1

- **Tujuan:** `Q = k·G`, double-and-add, kunci terkompresi/tidak terkompresi, x-only, dan validasi scalar 1 ≤ k < n.
- **Prasyarat:** Modul 1.
- **File:** `src/crypto/secp256k1.ts`; simulator `KeyCurveSimulator.tsx`, `CurveJumpAnimation.tsx`; kalkulator `src/calculators/module2.ts`; test `tests/crypto/secp256k1.test.ts`.
- **Spesifikasi:** SEC 2 (kurva secp256k1), `src/key.cpp`, `src/pubkey.cpp`, libsecp256k1.
- **Status:** Vector-tested (k=1 → G, k=2, k=n−1 → −G; titik off-curve ditolak).
- **Batasan:** BigInt JavaScript **tidak constant-time**; bukan wallet; jangan masukkan kunci/seed asli.

## Modul 3 — Alamat: Legacy, P2SH, SegWit, dan Taproot

- **Tujuan:** payload, checksum, Base58Check vs Bech32/Bech32m, dan perbedaan jaringan (mainnet/testnet/regtest/signet).
- **Prasyarat:** Modul 1–2.
- **File:** `src/crypto/address.ts`; simulator `AddressSimulator.tsx`, `AddressEncodingAnimation.tsx`; kalkulator `src/calculators/module3.ts`; test `tests/crypto/address.test.ts`.
- **Spesifikasi:** BIP 173 (Bech32), BIP 350 (Bech32m), `src/key_io.cpp`.
- **Status:** Partial — format teruji vektor BIP 173 yang sah (P2WPKH/P2WSH) dan klasifikasi jaringan eksplisit.
- **Batasan:** `deriveAllBitcoinAddresses` hanya untuk kunci publik terkompresi; tidak semua alamat BIP 173/350 di-pin sebagai test vektor.

## Modul 4 — Transaksi dan Model UTXO

- **Tujuan:** membelanjakan UTXO, change, fee rate, dust, TXID, dan serialisasi transaksi (CompactSize kanonis).
- **Prasyarat:** Modul 1–3.
- **File:** `src/crypto/tx.ts`; simulator `TxSimulator.tsx`, `UtxoFlowAnimation.tsx`; kalkulator `src/calculators/module4.ts`; test `tests/crypto/tx.test.ts`.
- **Spesifikasi:** `src/primitives/transaction.h`, `src/coins.h`; ambang dust mengikuti kebijakan mempool Bitcoin Core (bukan konsensus).
- **Status:** Partial — parser teruji (weight/TXID/WTXID/CompactSize), tetapi **bukan validator konsensus** (tidak memeriksa UTXO/tanda tangan/aturan blok).
- **Batasan:** `buildPracticeTransaction` mendukung P2WPKH/P2PKH (bukan P2TR); dust adalah kebijakan relay.

## Modul 5 — Bitcoin Script dan Eksekusi Stack

- **Tujuan:** model stack LIFO, opcode, eksekusi bersyarat, CLTV/CSV, dan batas stack/script.
- **Prasyarat:** Modul 4.
- **File:** `src/crypto/script.ts`; simulator `ScriptStackSimulator.tsx`; (tidak ada kalkulator — simulator stack sendiri berfungsi sebagai kalkulator eksekusi); test `tests/crypto/script.test.ts`.
- **Spesifikasi:** `src/script/interpreter.cpp`, `src/script/script.h`; BIP 65 (CLTV), BIP 112 (CSV).
- **Status:** Partial — dua mode tanda tangan: edukasi (saklar simulasi) dan verified ECDSA nyata terhadap hash 32-byte yang dimasukkan pengguna.
- **Batasan:** mode verified memakai hash manual, bukan sighash otomatis dari transaksi; bukan replika Bitcoin Core; Tapscript tidak didukung.

## Modul 6 — Tanda Tangan: Sighash, ECDSA, dan Schnorr

- **Tujuan:** preimage sighash (legacy/BIP 143/BIP 341), ECDSA + RFC 6979 + low-S, Schnorr BIP 340, dan bahaya nonce reuse.
- **Prasyarat:** Modul 2, 4.
- **File:** `src/crypto/signatures.ts`; simulator `SignatureSimulator.tsx`; kalkulator `src/calculators/module6.ts`; test `tests/crypto/signatures.test.ts`.
- **Spesifikasi:** RFC 6979, BIP 340 (vektor resmi), BIP 341 (TapSighash), BIP 146 (low-S witness), `src/script/interpreter.cpp`.
- **Status:** Vector-tested — 19 vektor BIP 340 resmi (8 sign + 11 verify), pin RFC 6979/ECDSA independen, sighash legacy termasuk kasus bug SINGLE.
- **Batasan:** BigInt tidak constant-time; signer selalu low-S; verifikasi ECDSA murni matematis menerima high-S (konteks konsensus-vs-policy dijelaskan di UI).

## Modul 7 — SegWit dan Taproot

- **Tujuan:** pemisahan witness, TXID vs WTXID, weight/vByte, key-path vs script-path, pohon MAST (TapLeaf/TapBranch/TapTweak), control block.
- **Prasyarat:** Modul 4, 6.
- **File:** `src/crypto/segwitTaproot.ts`; simulator `SegwitTaprootSimulator.tsx`; kalkulator `src/calculators/module7.ts`; test `tests/crypto/segwitTaproot.test.ts`.
- **Spesifikasi:** BIP 141, BIP 341 (termasuk wallet test vectors), BIP 342 (Tapscript — hanya sebagai konteks).
- **Status:** Partial — derivasi output key dan control block teruji vektor wallet BIP 341; pohon dibangun rekursif sesuai BIP 341.
- **Batasan:** eksekusi Tapscript dan annex **tidak didukung**; leaf version selain 0xc0 (mis. 0xfa) di luar cakupan; byte tanda tangan witness simulator adalah demo berlabel, bukan tanda tangan valid.

## Modul 8 — Mempool, Biaya, dan Weight

- **Tujuan:** mempool sebagai kebijakan (bukan konsensus), fee rate paket, RBF BIP 125 vs Full-RBF, CPFP multi-parent/child, batas ancestor/descendant.
- **Prasyarat:** Modul 4.
- **File:** `src/crypto/mempool.ts`; simulator `MempoolFeeSimulator.tsx`; kalkulator `src/calculators/module8.ts`; test `tests/crypto/mempool.test.ts`.
- **Spesifikasi:** BIP 125; `src/txmempool.cpp`, `src/policy/feerate.cpp` (sebagai konteks kebijakan).
- **Status:** Partial — model kebijakan edukasi dengan mode node configurable dan Rule 1–6 yang teruji.
- **Batasan:** bukan replika Bitcoin Core; konfigurasi per node berbeda; skor paket selalu fee total ÷ vByte total.

## Modul 9 — Konsensus Proof-of-Work (PoW) dan Penambangan

- **Tujuan:** header 80 byte, nBits/target, expected hashes, retarget 2016 blok, halving subsidi.
- **Prasyarat:** Modul 1.
- **File:** `src/crypto/pow.ts`; simulator `PowMiningSimulator.tsx`; kalkulator `src/calculators/module9.ts`; test `tests/crypto/pow.test.ts`.
- **Spesifikasi:** `src/pow.cpp`, `src/validation.cpp`, `src/primitives/block.h`.
- **Status:** Partial — PoW dihitung nyata dengan dua mode eksplisit: `mainnet-limit` dan `sandbox-demo` (target latihan jauh lebih mudah; lolos sandbox bukan validasi mainnet).
- **Batasan:** tidak melakukan penambangan jaringan sungguhan; expected hashes bersifat probabilistik.

## Modul 10 — Validasi Blok dan Aturan Konsensus

- **Tujuan:** tiga tahap `CheckBlock` (structural), `ContextualCheckBlock` (contextual), `ConnectBlock` (state), dan beda bukti kemputasi vs fixture.
- **Prasyarat:** Modul 4, 9.
- **File:** `src/crypto/consensus.ts`; simulator `BlockConsensusSimulator.tsx`; kalkulator `src/calculators/module10.ts`; test `tests/crypto/consensus.test.ts`.
- **Spesifikasi:** `src/validation.cpp`, `src/chain.cpp`, `src/consensus/merkle.cpp`.
- **Status:** Educational — model simulasi edukasi. `consensusValidated` selalu `false`; hasil hanya berarti “lolos model simulasi” bila data header/txid asli diberikan (maka PoW/Merkle computed).
- **Batasan:** eksekusi skrip per tx, witness commitment BIP 141, deployment/BIP 9, sigops/weight dari serialisasi, dan BIP 68 terperinci belum diimplementasikan (daftarnya tampil di UI).

## Modul 11 — Jaringan P2P dan Penemuan Peer

- **Tujuan:** framing pesan v1, handshake, AddrMan, dan Compact Blocks BIP 152 dengan Short ID SipHash-2-4.
- **Prasyarat:** Modul 1, 9.
- **File:** `src/crypto/p2p.ts`; simulator `P2pNetworkSimulator.tsx`; kalkulator `src/calculators/module11.ts`; test `tests/crypto/p2p.test.ts`.
- **Spesifikasi:** BIP 152 (Short ID = SipHash-2-4 dengan kunci dari SHA-256(header‖nonce)), BIP 155, BIP 324 (konsep); `src/net.cpp`, `src/addrman.cpp`.
- **Status:** Partial — SipHash-2-4 teruji 64 vektor resmi; Short ID terhitung nyata (TXID v1/WTXID v2).
- **Batasan:** AddrMan adalah model sederhana (bukan replika `src/addrman.cpp`); BIP 324 hanya diagram konsep, tidak ada enkripsi nyata; tidak terhubung ke jaringan Bitcoin sungguhan.

## Modul 12 — Skalabilitas dan Lapisan Kedua (Lightning Network)

- **Tujuan:** kanal pembayaran, commitment transaction, revokasi BOLT #3, HTLC success/timeout, cooperative vs force close, reserve sebagai parameter negosiasi.
- **Prasyarat:** Modul 4, 6, 7.
- **File:** `src/crypto/lightning.ts`; simulator `LightningSimulator.tsx`; kalkulator `src/calculators/module12.ts`; test `tests/crypto/lightning.test.ts`.
- **Spesifikasi:** BOLT #2 (reserve), BOLT #3 (Appendices D/E — derivasi kunci), BOLT #11 (invoices, sebagai konteks).
- **Status:** Partial — derivasi kunci BOLT #3 teruji vektor Appendix D/E; model output commitment dan evaluasi breach/HTLC dihitung dari model tersebut.
- **Batasan:** simulator **tidak** membangun/menandatangani commitment transaction BOLT #3 lengkap dan bukan node Lightning; penalty hanya menyapu output revocable pada commitment yang disiarkan (bukan seluruh kanal).

## Keterkaitan antar modul

Alur belajarnya berurutan: hash (1) → kunci (2) → alamat (3) → transaksi/UTXO (4) → script (5) → tanda tangan (6) → SegWit/Taproot (7) → mempool (8) → PoW (9) → validasi blok (10) → jaringan P2P (11) → Lightning (12). Setiap modul memakai hasil modul sebelumnya (mis. sighash Modul 6 dipakai verifikasi Modul 5; weight Modul 7 dipakai fee Modul 4/8; header Modul 9 dipakai Short ID Modul 11).
