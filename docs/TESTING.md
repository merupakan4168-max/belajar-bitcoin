# Testing

Seluruh test berjalan dengan Vitest di lingkungan Node (tanpa DOM): unit kripto di `tests/crypto/`, smoke regression di `tests/regression/`, dan fixture resmi di `tests/fixtures/`.

## Prasyarat

Node.js 20+ (disarankan 20.19+). Node 18 tidak didukung Vite 8/Vitest 4 dan akan gagal.

## Install

```bash
bun install --frozen-lockfile
```

Lockfile proyek adalah `bun.lock`; instalasi persis mengikuti lockfile (sama seperti CI). Alternatif bila tidak memakai Bun: `npm install --legacy-peer-deps --no-package-lock`. Perintah di bawah memakai npm untuk menjalankan script.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run lint` | Typecheck TypeScript penuh (`tsc --noEmit`). |
| `npm run typecheck` | Sama dengan `lint`. |
| `npm test` | Jalankan semua test (`vitest run`). Saat ini 19 file, 333 test. |
| `npm run test:watch` | Vitest mode watch untuk pengembangan. |
| `npm run build` | Build produksi (juga memastikan tidak ada error bundling). |

Menjalankan test tertentu:

```bash
npx vitest run tests/crypto/hash.test.ts          # satu file
npx vitest run tests/crypto/signatures.test.ts -t "BIP340"   # filter nama test
```

## Cakupan saat ini

| File test | Isi utama |
| --- | --- |
| `hash.test.ts` | SHA-256/SHA-256d/HASH160, vektor standar, padding, cross-check `node:crypto`, fast vs trace, header Genesis. |
| `sha256-round-details.test.ts` | Turunan Σ0/Σ1/σ0/σ1/Ch/Maj/T1/T2 untuk visualisasi putaran SHA-256 (Fase 2.1 Slice 1), direkonstruksi dari register trace untuk putaran 0, 1, 15, 16, 17, 63. |
| `utxo-set-model.test.ts` | Model evolusi UTXO set Modul 4 (Fase 2.1 Slice 2): kekekalan nilai, kembalian di bawah dust contoh digabung ke fee, penolakan dana kurang. |
| `address-format-model.test.ts` | Model diagram format alamat Modul 3 (Fase 2.1 Slice 3): segmen alamat menyatu persis, scriptPubKey per jenis, roundtrip decode × jaringan. |
| `witness-structure-model.test.ts` | Model struktur witness Modul 7 (Fase 2.1 Slice 4): isi stack per mode, bedah + verifikasi control block, pohon MAST rekursif sama dengan kripto, TXID antar-mode SegWit. |
| `preimage-map-model.test.ts` | Model peta byte preimage Modul 6 (Fase 2.1 Slice 5): segmen atomik BIP 143/BIP 341 menyatu persis ke preimage kripto untuk semua kombinasi flag×ANYONECANPAY, komponen hash tunggal BIP 341, pengaruh mutasi field, nonce RFC 6979 vs BIP 340, ekstensi BIP 342. |
| `validation-pipeline-model.test.ts` | Model peta gerbang validasi blok Modul 10 (Fase 2.1 Slice 6): verdict identik `validateBlockConsensus` existing (kecuali skenario skrip fixture), status gerbang short-circuit, timeline UTXO before/spent/added/discarded, referensi alur Bitcoin Core v28.0. |
| `secp256k1.test.ts` | Validasi scalar 1 ≤ k < n, k=1/2/n−1, poin off-curve, parse kunci publik, decompress. |
| `address.test.ts` | Base58Check, Bech32/Bech32m, klasifikasi jaringan mainnet/testnet/regtest/signet, BIP 173 vektor, round-trip buffer alamat. |
| `tx.test.ts` | Parser transaksi legacy/SegWit, TXID/WTXID, weight, CompactSize kanonis, `validateTransactionStructure`, ambang dust kebijakan. |
| `script.test.ts` | Interpreter stack, CLTV/CSV, ScriptNum minimal, batas stack/script, mode edukasi vs verified ECDSA (terhubung ke `signatures.ts` hanya di test). |
| `signatures.test.ts` | RFC 6979 (bits2octets benar), ECDSA + low-S, parse DER strict, BIP 340 (19 vektor resmi dari `tests/fixtures/bip340-test-vectors.csv`), sighash legacy/BIP 143/BIP 341 + bug SINGLE. |
| `segwitTaproot.test.ts` | Pohon Taproot rekursif BIP 341, vektor wallet resmi (`tests/fixtures/bip341-wallet-test-vectors.json`), verifikasi control block, tamper ditolak. |
| `mempool.test.ts` | RBF opt-in vs full-RBF (Rule 1–6), CPFP multi-parent/child, batas ancestor/descendant. |
| `pow.test.ts` | Genesis `meetsTarget` mode mainnet-limit, nonce+1 gagal, `validateNbits`, retarget clamp, halving. |
| `consensus.test.ts` | Model 3 tahap, `consensusValidated === false`, bukti computed vs fixture, reject codes. |
| `p2p.test.ts` | SipHash-2-4 vektor resmi, Short ID BIP 152 terpin (Genesis), framing v1, AddrMan model. |
| `lightning.test.ts` | BOLT #3 Appendix D/E (generate_from_seed, derivasi kunci), model output, breach, HTLC outcome, reserve. |
| `tests/regression/smoke.test.ts` | Sprint 5: integritas konten 12 modul, smoke crypto jalur utama tiap modul, penjaga statis aksesibilitas & istilah. Lihat `docs/SPRINT5_RELEASE_AUDIT.md`. |

## Cara menambah test vector

1. Ambil nilai dari **sumber primer** (BIP/BOLT/RFC, kode Bitcoin Core, atau fixture resmi yang sudah disimpan di `tests/fixtures/`). Jangan menyalin dari blog/artikel sekunder.
2. Jika ada kemungkinan salah transkripsi, verifikasi silang dengan implementasi independen (mis. skrip Python kecil di `/tmp`) sebelum di-pin di test.
3. Pin nilai lengkap (input + output) dalam test, bukan hanya potongan awalan — potongan mudah lolos padahal salah total.
4. Sertakan kasus invalid/edge: input di luar rentang, panjang salah, checksum rusak, batas atas/bawah (0, n−1, n untuk scalar).
5. Jalankan `npm run lint && npm test && npm run build` sebelum commit.

## CI

GitHub Actions (`.github/workflows/ci.yml`) menjalankan lint, test, dan build pada setiap push dan pull request ke `main` dengan Node 20. Dependensi diinstal persis dari `bun.lock` dengan `bun install --frozen-lockfile` (Bun di-pin 1.4.5) agar hasil CI dapat direproduksi.

## Batasan

Tidak ada modul yang berstatus **integration-tested**: seluruh test berjalan terhadap implementasi TypeScript di repo ini (diverifikasi terhadap vektor resmi yang dipin), bukan terhadap Bitcoin Core asli. Status tiap modul dirinci di [`MODULES.md`](MODULES.md); batasan simulator di [`SIMULATOR_LIMITATIONS.md`](SIMULATOR_LIMITATIONS.md).
