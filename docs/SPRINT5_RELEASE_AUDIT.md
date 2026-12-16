# Sprint 5 — Audit Kualitas Rilis

Dokumen ini mencatat hasil Sprint 5 dari `docs/RENCANA_AUDIT_DAN_PERBAIKAN.md`
(Sprint 5: lazy loading & bundle, aksesibilitas, dokumentasi, CI,
regression test seluruh modul, smoke test desktop+mobile, audit istilah
consensus/policy/wallet). Pekerjaan dilakukan di atas commit Prompt 9
(`2e1182d`); lazy loading per modul, seluruh test kriptografi per modul,
dan CI sudah selesai pada prompt-prompt sebelumnya, sehingga sprint ini
berfokus pada celah yang tersisa: aksesibilitas, ketahanan chunk lazy,
smoke/regression lintas modul, dan audit istilah.

## 1. Bundle dan lazy loading

Build produksi diukur sebelum (entry Prompt 8: `index-0VIgJYEo.js`,
704,33 kB / gzip 203,05 kB) dan sesudah Sprint 5
(`index-DniFQKLl.js`, **707,16 kB / gzip 203,81 kB**). Selisih
+2,83 kB berasal dari `ErrorBoundary`, skip-link, dan CSS
`focus-visible` baru — bukan dari konten baru.

Struktur chunk saat ini:

| Chunk | Ukuran | Catatan |
| --- | --- | --- |
| Entry `index-*.js` | 707,16 kB (gzip 203,81 kB) | Berisi data statis: indeks glosarium 12 modul, bank kuis, kurikulum, konten pemula |
| `react-*.js` | 119,49 kB (gzip 38,66 kB) | Chunk vendor React terpisah |
| `ScriptStackSimulator-*.js` | 63,63 kB (gzip 16,12 kB) | Chunk lazy terbesar (simulator Modul 5) |
| Chunk simulator/kalkulator lain | masing-masing ≈ 5–45 kB | Hanya diunduh/dieksekusi saat modulnya dibuka |

Keputusan yang dipertahankan: komponen `GlossarySection*` tetap
diimpor statis. Array glosariumnya wajib tersedia di entry karena
dipakai pencarian global (`src/data/glossaryIndex.ts`) dan Pusat
Belajar, sehingga lazy-loading komponen UI-nya saja hanya menghemat
parse komponen kecil tanpa mengeluarkan data dari entry. Bila entry
tumbuh lebih jauh, kandidat optimasi berikutnya adalah memisahkan
data glosarium/kuis ke chunk data tersendiri — belum dikerjakan karena
tidak ada bukti kebutuhan (gzip entry ±204 kB tetap wajar untuk PWA
dengan precache offline).

Loading state sudah ada (`Suspense` fallback `role="status"`).
Sprint 5 menambahkan **`ErrorBoundary`** di sekeliling area lazy
modul dan sandbox: bila chunk gagal dimuat (mis. jaringan putus),
pengguna melihat panel `role="alert"` berbahasa Indonesia dengan
tombol *Muat ulang halaman*, bukan halaman kosong.

## 2. Aksesibilitas

Metode: pemindaian statis seluruh `<input>`/`<select>` di `src/`
(97 elemen) untuk mencari kontrol tanpa nama aksesibel, diperiksa
satu per satu (banyak hasil awal adalah positif-palsu berupa checkbox
yang dibungkus `<label>` atau asosiasi `htmlFor` variabel pada
`CalculatorWorkbench` dan simulator Modul 7), lalu verifikasi keyboard
langsung di Brave nyata.

Temuan nyata dan perbaikan:

| Temuan | Perbaikan |
| --- | --- |
| 7 input Modul 6 (`SignatureSimulator`) memiliki `<label>` visual tanpa `htmlFor`/`id`, sehingga tidak terasosiasi untuk screen reader | Pasangan `htmlFor`/`id` ditambahkan: `m6-output-0`, `m6-output-1`, `m6-locktime`, `m6-demo-priv`, `m6-demo-nonce`, `m6-reuse-msg1`, `m6-reuse-msg2` |
| Input pesan kustom Modul 6 hanya ber-placeholder | `aria-label="Pesan transaksi kustom untuk ditandatangani"` |
| Dialog detail glosarium (12 modul) membuka tanpa memindahkan fokus | Tombol tutup diberi `autoFocus` di ke-12 `GlossarySection*`; `role="dialog"` + `aria-labelledby` + Escape sudah ada sebelumnya |
| Tidak ada jalan pintas keyboard melewati header | Skip-link *“Lewati ke konten utama”* (`#konten` pada `<main>`) |
| Cincin fokus keyboard tidak konsisten di seluruh kontrol | Aturan global `:focus-visible` di `src/index.css` (di dalam `@layer base`, sehingga utility Tailwind tetap dapat menimpanya) |
| `<h3>` berada di dalam `<button>` pada `TechnicalAccuracyPanel` | Diganti `<span>` ber-`id` yang sama (`aria-labelledby` tetap bekerja) |
| Chunk lazy gagal = layar kosong | `ErrorBoundary` baru dengan panel `role="alert"` + tombol muat ulang |

Verifikasi keyboard di Brave nyata (build lokal):

- `Tab` pertama memfokuskan skip-link; `Enter` memindahkan fokus ke
  `<main id="konten">`.
- Membuka kartu glosarium Modul 1 memindahkan fokus ke tombol
  *“Tutup popup glosarium”*; `Escape` menutup dialog.
- Input `m6-output-0`, `m6-output-1`, dan `m6-locktime` terasosiasi ke
  label masing-masing (`element.labels[0]` terbaca benar).
- Panel catatan teknis dapat dibuka lewat keyboard (button asli) dan
  tidak lagi mengandung `<h3>` di dalam button.

Batasan audit awal ini (dinyatakan jujur): tidak ada pemindaian axe/Lighthouse
otomatis yang dipasang; kontras warna tidak diukur secara instrumentalis;
urutan heading di luar panel catatan teknis tidak diaudit menyeluruh.

**Tindak lanjut (setelah Sprint 5):** ketiganya telah dikerjakan sebagai
audit manual tambahan — hierarki heading ke-12 modul diperiksa lewat DOM
(satu `<h1>` per modul, tanpa level yang melompat), dan axe-core 4.10.2
dijalankan di halaman produksi per modul. Satu-satunya pelanggaran yang
ditemukan adalah kontras teks kecil (rasio 2,63–4,44:1 < 4,5:1 pada label
byte Modul 1, panel panduan suara, label kartu selalu-gelap Modul 7/8/12,
dan badge “MENUNGGU” Modul 8); semuanya diperbaiki dengan penyesuaian kelas
warna dan diverifikasi ulang hingga bersih. Yang tetap belum dikerjakan:
Lighthouse otomatis dan integrasi axe ke CI.

## 3. Audit istilah consensus / policy / wallet

Seluruh kemunculan kata *konsensus*, *kebijakan/policy*, landmark
*kebijakan node*, dan klaim cakupan diperiksa. Hasilnya: pemisahan
consensus vs policy pada materi inti sudah benar sejak prompt
sebelumnya — dust sebagai kebijakan relay mempool (bukan konsensus),
minimum relay fee & RBF sebagai kebijakan node, low-S sebagai syarat
konsensus khusus witness SegWit v0 (legacy: kebijakan relay), batas
weight 4.000.000 WU sebagai batas konsensus, dan mode PoW
sandbox-demo vs mainnet-limit selalu berlabel.

Koreksi istilah yang dilakukan pada Sprint 5:

| Lokasi | Sebelum | Sesudah |
| --- | --- | --- |
| `TechnicalAccuracyPanel` | “100% Sama dengan Cara Kerja Bitcoin Asli” (klaim umum satu panel) | “Teruji Sama dengan Spesifikasi pada Poin Berikut” (klaim terikat daftar poinnya) |
| `guidedScenarios` Modul 10 | “pipeline validasi Bitcoin Core”, “preset blok sah” | “pipeline validasi 3 tahap pada model simulasi ini (bukan validator Bitcoin Core lengkap)”, “preset lolos model simulasi” |
| `module10Content` | “nChainWork 100% cocok dengan log Bitcoin Core” | “sama dengan rumus GetBlockProof Bitcoin Core untuk input yang sama” |
| `technicalNotes` Modul 10/11 | “seluruh jenis penolakan konsensus”, BIP 324/AddrMan “mengikuti kode sumber” tanpa catatan | “berbagai jenis penolakan”; AddrMan dilabeli model sederhana dan BIP 324 konsep diagram (merujuk `docs/SIMULATOR_LIMITATIONS.md`) |

Klaim sempit yang **dipertahankan** karena terpin oleh test otomatis:
“cocok 100% dengan vektor uji …” pada simulator Modul 1/2/3/6 dan
`technicalNotes` — semuanya merujuk satu vektor resmi tertentu yang
memang diverifikasi suite (`tests/crypto`), bukan klaim setara
Bitcoin Core secara umum. Penyebutan *hardware wallet* pada materi
sighash Modul 6 adalah konteks perilaku wallet (komitmen jumlah pada
TapSighash melindungi pengguna hardware-wallet dari fee tersembunyi),
bukan klaim simulator adalah wallet.

## 4. Regression dan smoke test

Baru: `tests/regression/smoke.test.ts` (21 test) — integritas
kurikulum/glosarium/konten pemula/skenario/catatan teknis/bank kuis
12 modul (tanpa duplikat, jumlah langkah & opsi benar), smoke crypto
jalur utama tiap modul (hash, k=1→G, decode genesis/BIP 173,
transaksi SegWit TXID≠WTXID, OP_1/OP_0, BIP 340 vektor #0 + sighash
legacy, Taproot script-path + verifikasi control block, assemble
mempool + Full-RBF, PoW genesis mainnet-limit, model konsensus
`consensusValidated === false`, Short ID SipHash terpin, derivasi
BOLT #3), dan penjaga statis aksesibilitas/istilah Sprint 5.

Hasil akhir: `npm run lint` bersih; **`npm test` 257/257 lulus**
(13 file; 236 lama + 21 baru); build Node 20 bersih.

Smoke browser (Brave nyata, build lokal): ke-12 modul pada lebar
**320px** dan **desktop 1280px** — tidak ada overflow horizontal di
satu pun kombinasi; konsol browser tanpa error. Verifikasi produksi
setelah push dicatat pada laporan rilis commit ini.

## 5. Status Definition of Done

Mengacu checklist `## 9` pada dokumen audit: penjelasan konsep dan
sumber primer terpenuhi per modul (lihat `docs/MODULES.md` dan
`docs/PROTOCOL_REFERENCES.md`); consensus/policy/wallet dibedakan
termasuk audit sprint ini; asumsi simulator dinyatakan di UI dan
`docs/SIMULATOR_LIMITATIONS.md`; fungsi inti berunit test dengan
vektor resmi dan kasus invalid; tidak ada private key nyata yang
diminta (seluruh input kunci adalah kunci latihan dengan peringatan
di UI); UI berfungsi di mobile (smoke §4); lint/typecheck/test/build
lulus dan CI hijau; dokumentasi diperbarui (dokumen ini). Label
status per modul tetap sesuai `docs/MODULES.md` — tidak ada modul
yang naik menjadi *integration-tested* oleh sprint ini.
