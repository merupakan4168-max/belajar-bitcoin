# Batasan Simulator

Halaman ini merinci, untuk setiap simulator, apa yang **benar-benar dihitung** dan apa yang **belum didukung**. Prinsipnya: simulator adalah replika edukasi TypeScript — bukan Bitcoin Core, bukan node jaringan, bukan wallet. Hasil yang “valid” di sini berarti memenuhi aturan model yang dinyatakan, bukan bukti diterima jaringan Bitcoin.

## Modul 1 — HashSimulator

- **Dihitung nyata:** padding SHA-256 per blok 64 byte, kompresi SHA-256 dengan trace per ronde, SHA-256d, HASH160.
- **Belum:** tidak ada klaim kecepatan produksi; efek avalanche ditampilkan sebagai hasil satu percobaan (≈50% secara statistik, bukan selalu tepat 50%).

## Modul 2 — KeyCurveSimulator

- **Dihitung nyata:** `Q = k·G` dengan double-and-add, validasi scalar 1 ≤ k < n, kunci terkompresi, x-only, HASH160.
- **Belum/asumsi:** BigInt JavaScript tidak constant-time; kurva miniatur mod 17 adalah kurva mainan terpisah. Bukan wallet — jangan masukkan kunci asli.

## Modul 3 — AddressSimulator

- **Dihitung nyata:** encoding Base58Check dan Bech32/Bech32m untuk mainnet/testnet/regtest/signet, validasi payload dan round-trip decode.
- **Belum:** tidak semua vektor BIP 173/350 di-pin di test; alamat diturunkan hanya untuk kunci publik terkompresi pada jalur derivasi otomatis.

## Modul 4 — TxSimulator

- **Dihitung nyata:** perakitan transaksi latihan, TXID/WTXID, weight/vByte, CompactSize kanonis, batas MAX_MONEY, ambang dust kebijakan mempool.
- **Belum:** parser **bukan** validator konsensus (tidak memeriksa keberadaan UTXO, tanda tangan, atau aturan blok); `buildPracticeTransaction` belum mendukung input P2TR.

## Modul 5 — ScriptStackSimulator

- **Dihitung nyata:** eksekusi stack (opcode yang didukung terdaftar di panel simulator), CLTV/CSV, batas 1000 elemen stack, 520 byte/elemen, 10.000 byte script.
- **Mode tanda tangan:** *Edukasi* memakai saklar simulasi (menganggap tanda tangan valid). *Verified* memeriksa ECDSA secara kriptografis terhadap hash 32-byte yang dimasukkan pengguna — **bukan** sighash otomatis dari transaksi, dan antarmuka penghubung penuh sengaja belum diklaim.
- **Belum:** bukan replika Bitcoin Core; opcode di luar daftar (termasuk Tapscript) ditolak dengan pesan eksplisit; tidak semua aturan flag eksekusi Core dimodelkan.

## Modul 6 — SignatureSimulator

- **Dihitung nyata:** sighash legacy/BIP 143/BIP 341 (termasuk bug historis SIGHASH_SINGLE legacy), ECDSA dengan RFC 6979 dan normalisasi low-S, Schnorr BIP 340, skenario nonce reuse.
- **Belum/asumsi:** low-S di sini adalah perilaku signer edukasi; konteksnya (syarat konsensus witness BIP 146 vs kebijakan relay legacy) dijelaskan di UI. Bukan libsecp256k1 dan tidak constant-time.

## Modul 7 — SegwitTaprootSimulator

- **Dihitung nyata:** pohon MAST rekursif BIP 341 untuk jumlah leaf dinamis, TapLeaf/TapBranch/TapTweak, output key `bc1p…`, control block, dan verifikasi control block (lipat ulang ke output key).
- **Belum:** eksekusi Tapscript, annex, dan leaf version selain 0xc0 tidak didukung; byte tanda tangan pada witness adalah **demo berlabel**, bukan tanda tangan Schnorr valid; perbandingan biaya memakai transaksi contoh dengan asumsi yang dinyatakan di kalkulator.

## Modul 8 — MempoolFeeSimulator

- **Dihitung nyata:** perakitan blok dari mempool (skor paket fee÷vByte, batas ancestor/descendant), evaluasi RBF opt-in dan full-RBF sebagai kebijakan node (Rule 1–6 termasuk minimum relay fee), CPFP multi-parent/multi-child.
- **Belum:** mempool adalah **kebijakan**, bukan konsensus, dan konfigurasinya berbeda per node — model ini bukan replika kebijakan Bitcoin Core mana pun secara persis.

## Modul 9 — PowMiningSimulator

- **Dihitung nyata:** serialisasi header 80 byte, hash, target nBits, `meetsTarget`, expected hashes, retarget, subsidi halving.
- **Mode:** `mainnet-limit` diperiksa terhadap pow limit asli (preset Genesis memenuhi); `sandbox-demo` memakai target latihan jauh lebih mudah. Lolos sandbox **bukan** bukti memenuhi target mainnet, dan banner mode selalu ditampilkan.
- **Belum:** tidak ada penambangan jaringan sungguhan; expected hashes bersifat probabilistik (bukan jaminan jumlah percobaan).

## Modul 10 — BlockConsensusSimulator

- **Dihitung:** sebagian cek bersifat computed (mis. weight/sigops dari angka pemanggil, coinbase reward dari subsidi+fee, value conservation; PoW/Merkle computed nyata bila header/txid asli diberikan) dan sebagian masih boolean fixture (UTXO, kematangan coinbase, BIP 34, finalitas).
- **Hasil selalu** `consensusValidated: false` — teks UI berbunyi “Lolos Model Simulasi (bukan bukti diterima Bitcoin Core)”.
- **Belum diimplementasikan model ini** (daftarnya juga tampil di UI): eksekusi skrip per transaksi, witness commitment BIP 141, deployment/BIP 9, sigops dan block weight yang dihitung dari serialisasi tx, BIP 68 sequence locks terperinci.

## Modul 11 — P2pNetworkSimulator

- **Dihitung nyata:** framing pesan v1, Short ID BIP 152 dari SipHash-2-4 asli (kunci SHA-256(header‖nonce), input TXID v1/WTXID v2), estimasi collision false-match dari komponen aktual.
- **Belum:** AddrMan adalah **model sederhana**, bukan replika `src/addrman.cpp`; BIP 324 hanya diagram konsep (tidak ada enkripsi V2Transport nyata); tidak terhubung ke jaringan Bitcoin.

## Modul 12 — LightningSimulator

- **Dihitung nyata:** derivasi kunci BOLT #3 (per-commitment secret/point, revocation pubkey/privkey) sesuai Appendix D/E, model output commitment (to_local/to_remote/offered/received HTLC) dengan kondisi CSV/CLTV, evaluasi breach (hanya output revocable pada commitment yang disiarkan yang dapat disapu), outcome HTLC success/timeout dari preimage + tinggi blok, reserve sebagai parameter.
- **Belum:** commitment transaction BOLT #3 lengkap **tidak** dibangun atau ditandatangani; ini bukan node Lightning; HTLC tahap kedua adalah penyederhanaan yang dinyatakan di kondisi output.
