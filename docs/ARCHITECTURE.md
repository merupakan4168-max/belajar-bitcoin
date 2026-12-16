# Arsitektur

## Stack

| Komponen | Teknologi |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8 (`@vitejs/plugin-react`) |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) |
| Animasi UI | `motion` (Framer Motion) |
| Ikon | `lucide-react` |
| PWA | `vite-plugin-pwa` (generateSW, precache) |
| Server lokal | Express + `tsx` (`server.ts`) — hanya untuk pengembangan/TTS, tidak ikut ter-deploy |
| Test | Vitest 4 (lingkungan Node, tanpa DOM) |
| Deployment | Vercel (auto-deploy dari `main`) |

Node.js 20+ wajib untuk menjalankan Vite 8/Vitest secara lokal. Di Vercel proyek memakai Node 22.x.

## Lapisan

Aplikasi dibagi menjadi empat lapisan dengan dependensi satu arah:

1. **`src/crypto/` — lapisan kriptografi murni.** Fungsi tanpa dependensi UI: `hash.ts` (SHA-256 fast vs trace, SHA-256d, HASH160), `secp256k1.ts` (field/curve, validasi kunci), `address.ts` (Base58Check, Bech32/Bech32m, network-aware), `tx.ts` (parser transaksi), `script.ts` (interpreter stack), `signatures.ts` (ECDSA, Schnorr BIP 340, sighash legacy/BIP 143/BIP 341), `segwitTaproot.ts` (pohon Taproot BIP 341), `mempool.ts` (model kebijakan RBF/CPFP), `pow.ts` (nBits, header, retarget), `consensus.ts` (model validasi 3 tahap), `p2p.ts` (framing, SipHash-2-4, BIP 152), `lightning.ts` (derivasi kunci BOLT #3, model output commitment).
2. **`src/data/` + `src/calculators/` — lapisan data dan perhitungan.** `data/` berisi kurikulum, konten edukatif per modul (konsep tidak di sini, melainkan di komponen), contoh kode, kuis, glosarium, catatan teknis, skenario terpandu. `calculators/` berisi definisi lembar hitung: `compute(values)` murni yang mengembalikan headline + langkah-langkah.
3. **`src/components/` — lapisan UI.** Satu folder per modul (`module1/` … `module12/`) berisi `ConceptSection`, simulator, `CalculatorSection` (pembungkus tipis), `GlossarySection`, `CodeComparison`, `QuizSection`. Komponen bersama di akar `components/`: `Header`, `CurriculumMap`, `GlobalGlossarySearch`, `GlossaryTip`, `BeginnerStoryCard`, `GuidedScenario`, `ModuleTakeaways`, `LearningHub` (Pusat Belajar), `CalculatorWorkbench`, `SimulatorAudioGuide`, `UnifiedSandbox`, `TechnicalAccuracyPanel`, `PWAInstallButton`, `OfflineIndicator`.
4. **`src/App.tsx` — orkestrasi.** Memilih modul aktif, menyimpan jawaban kuis/skenario/kalkulator ke `localStorage`, menyediakan konteks glossary-tip, dan me-render Pusat Belajar + modul aktif. Komponen per-modul di-`React.lazy` sehingga chunk simulator hanya dimuat saat modulnya dibuka; `GlossarySection*` sengaja tetap statis karena array glosariumnya dipakai pencarian global dan Pusat Belajar.

## Alur data

- **Progres belajar** disimpan lokal di browser dengan kunci `btc_lab_*` (aktif modul, jawaban kuis per modul, langkah skenario, nilai kalkulator, istilah yang sudah dikenal). Tidak ada backend/sinkronisasi.
- **Pencarian glosarium global** membaca indeks datar `GLOSSARY_ENTRIES` (`src/data/glossaryIndex.ts`) yang dibangun dari array `MODULE*_GLOSSARY` milik tiap modul; memilih hasil akan berpindah modul dan membuka kartu istilah (`focusTerm` + nonce agar pilihan yang sama tetap memicu).
- **Tooltip istilah** (`TermTip`) mencari entri yang sama di `GLOSSARY_ENTRIES` dan menautkan kembali ke modal glosarium modulnya.
- **Panduan suara** (`SimulatorAudioGuide`) memakai TTS bawaan browser; endpoint Gemini di `server.ts` hanya untuk pengembangan lokal.

## Cara menambah modul baru

1. Daftarkan modul di `src/data/curriculum.ts` dengan `status: 'active'` bila sudah siap.
2. Tambahkan fungsi intinya di `src/crypto/` (murni, tanpa import UI) dan unit test vector-nya di `tests/crypto/`.
3. Buat komponen di `src/components/moduleN/`: konsep, simulator, glosarium (export `MODULE<N>_GLOSSARY`), perbandingan kode, kuis. Tambahkan data pendukung di `src/data/moduleNContent.ts`, entri `technicalNotes.ts`, dan (bila memakai tooltip/kalkulator) entri di `beginnerContent.ts`, `guidedScenarios.ts`, serta definisi di `src/calculators/moduleN.ts`.
4. Daftarkan glosarium modul di `src/data/glossaryIndex.ts` agar ikut pencarian global, Pusat Belajar, dan tooltip.
5. Hubungkan di `src/App.tsx`: import lazy, render berurutan (cerita 30 detik → konsep → skenario → simulator → kalkulator → glosarium → kode → panel teknis → intisari → kuis), state jawaban kuis `btc_lab_moduleN_quiz_v1`, dan skornya di `quizScores`.
6. Dokumentasikan modulnya di `MODULES.md` dan `SIMULATOR_LIMITATIONS.md` dengan status yang jujur.

## Menghindari circular dependency

- `src/crypto/*` **tidak boleh** mengimpor `src/components`, `src/data`, atau `src/calculators`. Ia hanya bergantung pada modul crypto lain (mis. `signatures.ts` → `secp256k1.ts`, `tx.ts` → `address.ts`).
- `src/calculators/*` hanya mengimpor `src/crypto/*` dan tipe dari `calculators/types.ts`.
- Array glosarium didefinisikan di komponen `GlossarySection*` modul masing-masing; `glossaryIndex.ts` mengimpornya. Jangan sebaliknya (komponen tidak mengimpor indeks global kecuali melalui konteks `GlossaryTip`).
- `App.tsx` adalah satu-satunya tempat yang mengetahui semua modul; modul tidak saling mengimpor.

## Performa

- Lazy loading per modul memangkas entry utama dari ±1,6 MB menjadi ±0,70 MB (gzip ±0,20 MB); sisanya dimuat per kebutuhan. Trade-off: PWA tetap mem-precache semua chunk untuk penggunaan offline.
- Jalur hash cepat tanpa trace (`sha256Fast`/`sha256dFast`) dipakai semua operasi internal; versi trace hanya untuk visualisasi Modul 1.
