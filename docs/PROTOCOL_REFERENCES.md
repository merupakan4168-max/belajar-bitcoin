# Referensi Protokol

Daftar sumber primer yang menjadi acuan implementasi. Revisi yang dipakai adalah versi yang dapat diakses dari sumber resmi berikut saat pengerjaan (diunduh/diakses Desember 2026 untuk fixture dan spesifikasi; kode Bitcoin Core dirujuk sebagai konteks, bukan disalin). Prinsip proyek: klaim teknis harus bisa ditelusur ke sumber di tabel ini.

## BIP (Bitcoin Improvement Proposals)

Sumber resmi: https://github.com/bitcoin/bips

| Dokumen | Bagian yang diimplementasikan | Dipakai di |
| --- | --- | --- |
| BIP 65 `bip-0065.mediawiki` | OP_CHECKLOCKTIMEVERIFY (CLTV) | Modul 5 (`script.ts`) |
| BIP 112 `bip-0112.mediawiki` | OP_CHECKSEQUENCEVERIFY (CSV), sequence locks | Modul 5 |
| BIP 125 `bip-0125.mediawiki` | Aturan RBF (signaling, fee absolut/inkremental, kandidat maks 100) | Modul 8 (`mempool.ts`) |
| BIP 141 `bip-0141.mediawiki` | Pemisahan witness, TXID vs WTXID, weight, sighash BIP 143, dust witness | Modul 4, 6, 7 |
| BIP 143 `bip-0143.mediawiki` | Preimage sighash SegWit v0 | Modul 6 (`signatures.ts`) |
| BIP 146 `bip-0146.mediawiki` | SCRIPT_VERIFY_LOW_S sebagai syarat konsensus witness | Modul 6 |
| BIP 152 `bip-0152.mediawiki` | Compact Blocks: Short ID 6 byte dari SipHash-2-4, kunci SHA-256(header‖nonce LE), v1=TXID/v2=WTXID, `getblocktxn` | Modul 11 (`p2p.ts`) |
| BIP 155 `bip-0155.mediawiki` | Format alamat untuk relay (getaddrv2) — konteks | Modul 11 |
| BIP 173 `bip-0173.mediawiki` | Bech32, HRP, segwit address v0, test vectors | Modul 3 (`address.ts`) |
| BIP 324 `bip-0324.mediawiki` | Transport v2 (V2Transport) — **hanya konsep/diagram di simulator, tidak dienkripsi** | Modul 11 |
| BIP 340 `bip-0340` + `test-vectors.csv` | Tanda tangan Schnorr: tagged hash, lift-x, negasi nonce/kunci genap | Modul 6; fixture `tests/fixtures/bip340-test-vectors.csv` |
| BIP 341 `bip-0341.mediawiki` + `wallet-test-vectors.json` | Taproot: TapLeaf/TapBranch/TapTweak, pohon rekursif, control block, key-path vs script-path, TapSighash | Modul 6, 7; fixture `tests/fixtures/bip341-wallet-test-vectors.json` |
| BIP 342 `bip-0342.mediawiki` | Tapscript (opcode baru, sighash Tapscript) — **tidak dieksekusi di simulator** | Modul 7 (konteks) |
| BIP 350 `bip-0350.mediawiki` | Bech32m untuk witness v1+ (Taproot) | Modul 3, 7 |

## BOLT (Lightning Network)

Sumber resmi: https://github.com/lightning/bolts

| Dokumen | Bagian yang diimplementasikan | Dipakai di |
| --- | --- | --- |
| BOLT #2 `02-peer-protocol.md` | Reserve sebagai parameter negosiasi kanal (bukan konstanta universal) | Modul 12 (`lightning.ts`, kalkulator) |
| BOLT #3 `03-transactions.md`, Appendix D/E | `generate_from_seed`, derivasi per-commitment point, `localpubkey`, `revocationpubkey` dan kunci privat terkait; format skrip to_local (`OP_IF/ELSE/CSV`) sebagai model | Modul 12; test `lightning.test.ts` |
| BOLT #11 `11-payment-encoding.md` | Invoice — konteks saja | Modul 12 |

## RFC dan standar kriptografi

| Dokumen | Bagian yang dipakai | Dipakai di |
| --- | --- | --- |
| RFC 6979 | Deterministic ECDSA nonce (HMAC-SHA256), termasuk `bits2octets` yang benar | Modul 6 (`signatures.ts`) |
| FIPS 180-4 | SHA-256 (padding, konstanta K, IV) | Modul 1 (`hash.ts`) |
| RIPEMD-160 (spec. Dobbertin dkk.) | Separuh HASH160 | Modul 1 |
| SEC 2 (`sec2v2.pdf`) | Parameter secp256k1 (p, n, G) | Modul 2 (`secp256k1.ts`) |
| SipHash-2-4 (Aumasson–Bernstein, 2012) + test vectors resmi (`vectors.h`, diunduh dari https://github.com/veorq/SipHash) | Fungsi hash berkey 128-bit untuk Short ID BIP 152 | Modul 11 (`p2p.ts`); 64 vektor terverifikasi, 11 dipin di test |

## Kode sumber Bitcoin Core (konteks pembanding)

Sumber: https://github.com/bitcoin/bitcoin — dirujuk untuk nama fungsi, file, dan perilaku (bukan disalin). Cuplikan kode asli yang ditampilkan di UI berasal dari file-file ini.

| File | Relevan untuk modul |
| --- | --- |
| `src/hash.h`, `src/crypto/sha256.cpp`, `src/crypto/ripemd160.cpp` | 1 |
| `src/key.cpp`, `src/pubkey.cpp` | 2 |
| `src/key_io.cpp` | 3 |
| `src/primitives/transaction.h`, `src/coins.h` | 4 |
| `src/script/interpreter.cpp`, `src/script/script.h`, `src/script/standard.cpp` | 5, 6 |
| `src/txmempool.cpp`, `src/policy/feerate.cpp` | 8 |
| `src/pow.cpp`, `src/primitives/block.h`, `src/validation.cpp` | 9, 10 |
| `src/chain.cpp`, `src/consensus/merkle.cpp` | 10 |
| `src/net.cpp`, `src/net_processing.cpp`, `src/addrman.cpp`, `src/blockencodings.cpp` | 11 |
| `src/primitives/transaction.h` (GetTransactionWeight), `src/script/taproot.cpp`, `src/script/interpreter.cpp` (VerifyTaprootCommitment) | 7 |

## Catatan revisi

- Fixture BIP 340 (`bip340-test-vectors.csv`) dan BIP 341 wallet (`bip341-wallet-test-vectors.json`) disimpan apa adanya di `tests/fixtures/` agar test dapat dijalankan offline dan perubahan upstream mudah terlihat lewat diff.
- Bila BIP/BOLT direvisi, perbarui tabel ini dan pin vektor barunya di test; jangan mengubah nilai terpin tanpa sumber baru.
