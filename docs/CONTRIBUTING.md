# Panduan Kontribusi

## Setup lingkungan

Prasyarat: **Node.js 20+**.

```bash
bun install --frozen-lockfile   # dari bun.lock (sama seperti CI); alternatif: npm install --legacy-peer-deps --no-package-lock
npm run dev                                          # jalankan aplikasi
```

Perintah wajib sebelum commit (semuanya harus lulus):

```bash
npm run lint     # typecheck
npm test         # unit test kripto
npm run build    # build produksi
```

## Alur kerja

- Proyek memakai branch `main` dengan deploy otomatis Vercel dari push ke `main`. Kerjakan perubahan dalam commit kecil dan atomik (satu modul/tema per commit), misalnya `feat: … (Prompt 7)` atau `fix: …` mengikuti pesan commit yang sudah ada.
- Jangan mengubah kode asli/simulator yang sudah benar saat menambahkan lapisan konten baru di atasnya (cerita, tooltip, skenario harus berupa tambahan, bukan penggantian).
- Teks UI berbahasa Indonesia. Istilah teknis (TXID, witness, sighash, dsb.) dibiarkan apa adanya dan didefinisikan saat pertama muncul.

## Aturan kebenaran materi

1. **Sumber primer wajib.** Klaim teknis harus bisa ditelusur ke BIP/BOLT/RFC/kode Bitcoin Core di [`PROTOCOL_REFERENCES.md`](PROTOCOL_REFERENCES.md). Jangan menyalin angka dari blog.
2. **Bedakan consensus / policy / wallet.** Mempool, dust, dan Full-RBF adalah kebijakan — jangan ditulis seolah aturan konsensus. Sandbox PoW bukan mainnet.
3. **Jangan klaim kesetaraan Bitcoin Core.** Bila sesuatu belum persis Core, labeli sebagai model/konsep di UI dan di [`SIMULATOR_LIMITATIONS.md`](SIMULATOR_LIMITATIONS.md).
4. **Test vector dari sumber resmi**, dipin lengkap (input + output), plus kasus invalid/edge. Lihat [`TESTING.md`](TESTING.md).
5. **Tidak ada private key nyata** yang diminta atau disimpan aplikasi. Semua progres (`localStorage` kunci `btc_lab_*`) bersifat lokal dan pembelajarannya edukatif.

## UI responsif

Setiap perubahan UI wajib dicek tidak menimbulkan overflow horizontal pada lebar 320, 360, 390, 412, 768, 1024, dan 1440 px di modul terkait. Pola yang aman: `min-w-0` pada flex item, `break-all`/`break-words` untuk hex panjang, `flex-wrap`, dan panel inline (bukan popover absolut) untuk tooltip. Nilai monospace panjang di kartu hasil harus dibungkus di dalam kartunya.

## Dokumentasi

Perubahan modul wajib memperbarui [`MODULES.md`](MODULES.md) (status dan batasan) dan bila ada batasan baru, [`SIMULATOR_LIMITATIONS.md`](SIMULATOR_LIMITATIONS.md). Perubahan test memperbarui [`TESTING.md`](TESTING.md).

## CI

GitHub Actions (`.github/workflows/ci.yml`) menjalankan lint, test, dan build pada push/pull request ke `main`. Pastikan CI hijau sebelum menganggap perubahan selesai; deploy Vercel berjalan dari `main`.
