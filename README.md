# Laboratorium Bitcoin — Belajar Cara Kerja Bitcoin

Website pembelajaran interaktif berbahasa Indonesia tentang cara kerja Bitcoin: dari fungsi hash dan kunci secp256k1, alamat, transaksi/UTXO, Script, tanda tangan, SegWit/Taproot, mempool, proof-of-work, validasi blok, jaringan P2P, sampai Lightning Network.

Setiap modul dilengkapi penjelasan konsep, simulator yang menghitung data nyata (bukan sekadar animasi), lembar hitung langkah-demi-langkah, perbandingan kode asli Bitcoin Core vs versi edukatif, glosarium, kuis dengan progres tersimpan, skenario terpandu, cerita 30 detik, dan tooltip istilah. Seluruh kripto dihitung di browser dengan TypeScript murni.

- **Produksi:** https://belajar-bitcoin-one.vercel.app/
- **Repository:** https://github.com/merupakan4168-max/belajar-bitcoin
- **Dokumen audit yang menjadi acuan perbaikan:** [`docs/RENCANA_AUDIT_DAN_PERBAIKAN.md`](docs/RENCANA_AUDIT_DAN_PERBAIKAN.md)

> **Sifat proyek:** materi edukasi. Implementasinya adalah replika pembelajaran (BigInt JavaScript), **bukan** Bitcoin Core, bukan wallet, dan **tidak constant-time**. Jangan pernah memasukkan private key/seed asli ke halamannya. Batasan per simulator dirinci di [`docs/SIMULATOR_LIMITATIONS.md`](docs/SIMULATOR_LIMITATIONS.md).

## Menjalankan secara lokal

**Prasyarat:** Node.js 20+ (Vite 8 dan Vitest 4 membutuhkan Node ≥ 20; Node 18 akan gagal saat build).

```bash
bun install --frozen-lockfile
npm run dev        # server pengembangan (Vite + endpoint TTS lokal)
```

Lalu buka URL yang ditampilkan terminal (umumnya http://localhost:5173 atau :3000 sesuai output server).

Lockfile proyek adalah `bun.lock`; instalasi memakai `--frozen-lockfile` agar persis mengikuti lockfile (sama seperti CI). Alternatif bila tidak memakai Bun: `npm install --legacy-peer-deps --no-package-lock`.

### Script yang tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan `server.ts` (Express + Vite). Endpoint `POST /api/tts` hanya tersedia lokal. |
| `npm run build` | Build produksi ke `dist/` (termasuk service worker PWA). |
| `npm run preview` | Pratinjau hasil build produksi. |
| `npm run lint` | Typecheck TypeScript (`tsc --noEmit`). |
| `npm run typecheck` | Alias dari `lint`. |
| `npm test` | Menjalankan seluruh unit test kripto (Vitest). |
| `npm run test:watch` | Vitest dalam mode watch. |

## Fitur utama

- **12 modul kurikulum** aktif (hash → Lightning), semuanya bisa dibuka dari peta kurikulum.
- **Pusat Belajar:** dashboard progres kuis + skenario per modul, dan Mode Ulasan (flashcards glosarium + latihan soal yang pernah salah), tersimpan di `localStorage`.
- **Pencarian glosarium global** (`Ctrl+K` atau `/`): 116 istilah dari 12 modul, dengan filter per modul dan navigasi keyboard.
- **Lapisan pemula:** Cerita 30 Detik, kotak Intisari & Mitos, tooltip istilah inline, dan Skenario Terpandu di setiap modul.
- **Lembar hitung** di modul 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12 yang menampilkan langkah perhitungan secara eksplisit.
- **Mode Sandbox Terpadu** dan **PWA** (dapat diinstal dan dibuka offline setelah kunjungan pertama).

## Struktur proyek

```
src/
  crypto/        Fungsi kripto murni (hash, secp256k1, alamat, tx, script,
                 signatures, segwitTaproot, mempool, pow, consensus, p2p, lightning)
  calculators/   Definisi lembar hitung per modul (compute() murni)
  data/          Kurikulum, konten per modul, glosarium, catatan teknis, skenario
  components/    UI per modul (src/components/module1..12) + komponen bersama
  App.tsx        Orkestrasi modul, state progres, lazy loading per modul
tests/crypto/    Unit test + test vector resmi (Vitest)
docs/            Dokumentasi proyek (lihat di bawah)
server.ts        Server lokal Express (TTS Gemini) — tidak ter-deploy ke produksi
```

Detail arsitektur: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Daftar modul dan statusnya: [`docs/MODULES.md`](docs/MODULES.md).

## Test

```bash
npm test                    # semua test (19 file, 333 test)
npx vitest run tests/crypto/hash.test.ts   # satu file saja
```

Panduan menambah test vector ada di [`docs/TESTING.md`](docs/TESTING.md).

## Deployment

Push ke branch `main` memicu deploy otomatis Vercel (project `belajar-bitcoin`, scope `hexrats`). Konfigurasi build: `npm install --legacy-peer-deps`, `npm run build`, output `dist`, Node 22.x di Vercel.

Catatan: endpoint TTS (`server.ts`, membutuhkan `GEMINI_API_KEY`) **hanya berjalan lokal**. Di produksi, panduan suara memakai TTS bawaan browser perangkat pengunjung. Migrasi TTS ke Vercel Function belum dikerjakan.

## Dokumentasi

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — stack, lapisan, cara menambah modul.
- [`docs/MODULES.md`](docs/MODULES.md) — tujuan, file, spesifikasi, status, dan batasan tiap modul.
- [`docs/TESTING.md`](docs/TESTING.md) — cara menjalankan dan menambah test.
- [`docs/PROTOCOL_REFERENCES.md`](docs/PROTOCOL_REFERENCES.md) — BIP/BOLT/RFC dan sumber primernya.
- [`docs/SIMULATOR_LIMITATIONS.md`](docs/SIMULATOR_LIMITATIONS.md) — apa yang benar-benar dihitung dan apa yang belum didukung tiap simulator.
- [`docs/SPRINT5_RELEASE_AUDIT.md`](docs/SPRINT5_RELEASE_AUDIT.md) — audit kualitas rilis Sprint 5 (bundle, aksesibilitas, istilah, smoke test).
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — panduan berkontribusi.
