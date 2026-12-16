import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM11 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE11_GLOSSARY: GlossaryTermM11[] = [
  {
    id: 'dns-seeds',
    term: 'DNS Seeds',
    shortMeaning: 'Daftar domain bootstrap awal yang membantu node baru menemukan alamat IP node aktif pertama kali.',
    plainExplanation:
      'Penjelasan lanjutan: Saat Bitcoin Core baru dinyalakan dan basis data peers.dat masih kosong, ia meminta record DNS (A/AAAA) ke beberapa DNS Seed independen yang dikelola kontributor komunitas. Setelah mendapat puluhan IP peer, node langsung bertukar alamat langsung lewat pesan P2P tanpa bergantung lagi pada DNS.',
    bitcoinRole:
      'Menghubungkan node baru ke jaringan P2P terdesentralisasi dalam hitungan detik sejak pertama kali dijalankan.',
    specReference: 'src/kernel/chainparams.cpp (vSeeds)',
    example:
      'seed.bitcoin.sipa.be dan dnsseed.bluematt.me mengembalikan daftar IP acak full node aktif yang merespons port 8333.',
  },
  {
    id: 'addrman',
    term: 'AddrMan (New & Tried Tables)',
    shortMeaning: 'Manajer buku alamat peer Bitcoin Core dengan 1.024 bucket New dan 256 bucket Tried berbasis subnet /16.',
    plainExplanation:
      'Penjelasan lanjutan: Alamat yang baru didengar masuk ke tabel New, lalu dipromosikan ke tabel Tried setelah node berhasil terhubung dan memvalidasi handshake. Pengelompokan berbasis subnet /16 membatasi jumlah IP dari satu ISP/datacenter.',
    bitcoinRole:
      'Menjaga keragaman jaringan peer dan mencegah penyerang menguasai seluruh buku alamat node.',
    specReference: 'src/addrman.cpp (CAddrMan) — model sederhana di simulator',
    example:
      '10.000 IP dari satu penyedia cloud di blok 185.22.x.x dipetakan terbatas ke bucket tertentu sehingga tidak menyingkirkan peer dari negara lain.',
  },
  {
    id: 'eclipse-attack',
    term: 'Eclipse Attack',
    shortMeaning: 'Serangan pengisolasian di mana seluruh koneksi inbound dan outbound korban dikuasai oleh node penyerang.',
    plainExplanation:
      'Penjelasan lanjutan: Jika penyerang berhasil mengisolasi satu node korban dari seluruh jaringan asli, korban dapat dibohongi tentang status mempool atau disuguhi cabang fork palsu untuk menipu konfirmasi transaksi.',
    bitcoinRole:
      'Dipatahkan di Bitcoin Core melalui keragaman /16 AddrMan, 2 koneksi block-relay-only rahasia, feeler connection, dan anchor connections.',
    specReference: 'src/net.cpp · Heilman et al. (2015)',
    example:
      'Walaupun 115 slot inbound korban diisi bot penyerang, 10 slot outbound ke subnet acak tetap menjaga korban melihat rantai Mainnet asli.',
  },
  {
    id: 'outbound-block-relay',
    term: 'Block-Relay-Only Connections',
    shortMeaning: 'Dua koneksi outbound khusus di Bitcoin Core yang hanya meneruskan blok dan header tanpa mempool atau addr.',
    plainExplanation:
      'Penjelasan lanjutan: Mulai Bitcoin Core v0.19, selain 8 koneksi full-relay, node membuka 2 koneksi tambahan yang tidak menyiarkan transaksi mempool maupun alamat peer sehingga pengamat eksternal nyaris mustahil menyimpulkan hubungan topologinya.',
    bitcoinRole:
      'Memperkuat ketahanan terhadap pemetaan graf jaringan dan Eclipse Attack.',
    specReference: 'src/net.cpp (MAX_BLOCK_RELAY_ONLY_CONNECTIONS = 2)',
    example:
      'Jika ke-8 koneksi full-relay diganggu penyerang, 2 jalur block-relay-only tetap menyalurkan blok terberat terbaru.',
  },
  {
    id: 'p2p-magic-header',
    term: 'Magic Bytes & Header 24-Byte v1',
    shortMeaning: 'Pembingkai pesan protokol P2P v1 berukuran tetap 24 byte di depan setiap payload.',
    plainExplanation:
      'Penjelasan lanjutan: Susunan bakunya adalah 4 byte magic jaringan (0xf9beb4d9 Mainnet), 12 byte nama perintah ASCII dengan nol di belakang, 4 byte panjang payload little-endian, dan 4 byte awal SHA-256d(payload) sebagai checksum.',
    bitcoinRole:
      'Memisahkan batas antar pesan di aliran TCP dan memastikan paket tidak tercampur dengan jaringan uji coba.',
    specReference: 'src/net.cpp (CMessageHeader)',
    example:
      'Header untuk perintah ping tanpa payload memiliki ukuran panjang 0x00000000 dan checksum 0x5df6e0e2.',
  },
  {
    id: 'version-verack',
    term: 'Handshake version / verack',
    shortMeaning: 'Pertukaran pesan pembuka sesi untuk menyepakati versi protokol, tinggi blok, dan layanan node.',
    plainExplanation:
      'Penjelasan lanjutan: Peer penginisiasi mengirim pesan version (misalnya versi 70016 dan flag NODE_WITNESS). Penerima membalas version miliknya serta verack sebagai tanda koneksi siap bertukar data.',
    bitcoinRole:
      'Menyaring node kadaluwarsa sebelum bertukar transaksi atau blok serta menegosiasikan fitur seperti Compact Blocks.',
    specReference: 'src/net_processing.cpp (ProcessMessage "version")',
    example:
      'Setelah version/verack selesai, kedua node mengirim sendheaders dan sendcmpct untuk mempercepat pengumuman blok.',
  },
  {
    id: 'inv-getdata',
    term: 'Relay inv & getdata',
    shortMeaning: 'Mekanisme pengumuman inventaris hash (inv) sebelum permintaan data penuh (getdata).',
    plainExplanation:
      'Penjelasan lanjutan: Daripada membanjiri seluruh peer dengan file transaksi mentah yang mungkin sudah mereka simpan, node lebih dulu mengirim daftar TXID/WTXID di pesan inv. Peer hanya membalas getdata untuk transaksi yang belum ada di mempool-nya.',
    bitcoinRole:
      'Mencegah duplikasi lalu lintas data berulang di seluruh jaringan P2P global.',
    specReference: 'BIP 339 (wtxidrelay) · src/net_processing.cpp',
    example:
      'Jika 1 transaksi disiarkan ke 8 peer, hanya peer yang belum memilikinya yang membalas getdata.',
  },
  {
    id: 'compact-blocks',
    term: 'Compact Blocks (BIP 152)',
    shortMeaning: 'Protokol pengiriman blok ringkas berbasis short TXID 6-byte untuk memotong bandwidth dan latensi propagasi.',
    plainExplanation:
      'Penjelasan lanjutan: Karena mayoritas transaksi blok sudah berada di mempool penerima, pesan cmpctblock hanya berisi header 80-byte, nonce, transaksi prefilled (biasanya coinbase), dan Short ID 6 byte per transaksi lain. Short ID = 48 bit terbawah SipHash-2-4 dengan kunci SHA-256(header‖nonce) atas TXID (v1) atau WTXID (v2). Item yang kurang diminta lewat getblocktxn.',
    bitcoinRole:
      'Besar penghematan bandwidth bergantung pada hit-rate mempool penerima dan ukuran blok; ia dihitung dari komponen aktual (header, nonce, short ID, prefilled, transaksi yang hilang), bukan persentase tetap.',
    specReference: 'BIP 152 · src/blockencodings.cpp',
    example:
      'Blok berisi 3.000 transaksi (~1,26 MB) menyusut menjadi ~18 KB pesan cmpctblock saat cache mempool 100% cocok.',
  },
  {
    id: 'addrv2-bip155',
    term: 'addrv2 (BIP 155)',
    shortMeaning: 'Format pesan pertukaran alamat peer modern yang mendukung panjang alamat variabel seperti Tor v3 dan I2P.',
    plainExplanation:
      'Penjelasan lanjutan: Pesan addr v1 lama hanya menyisakan ruang tetap 16 byte (IPv6-mapped IPv4 atau Tor v2 yang sudah pensiun). BIP 155 addrv2 menambahkan ID jaringan dan panjang alamat fleksibel hingga 32 byte untuk onion v3, I2P, dan CJDNS.',
    bitcoinRole:
      'Memungkinkan node Bitcoin beroperasi di jaringan anonim tanpa mengorbankan penemuan peer terdesentralisasi.',
    specReference: 'BIP 155 · src/protocol.h',
    example:
      'Node Tor v3 mengumumkan alamat .onion 32-byte miliknya menggunakan tipe jaringan 0x04 di pesan addrv2.',
  },
  {
    id: 'bip324-v2-transport',
    term: 'Transport v2 Terenkripsi (BIP 324)',
    shortMeaning: 'Konsep protokol enkripsi oportunistik P2P Bitcoin (ElligatorSwift + ChaCha20-Poly1305); di simulator ini hanya diagram, bukan enkripsi nyata.',
    plainExplanation:
      'Penjelasan lanjutan: Dirilis mulai Bitcoin Core v26, BIP 324 mengenkripsi seluruh lalu lintas P2P tanpa sertifikat PKI pusat, menyamarkan kunci publik handshake agar tampak seperti derau acak, dan menyertakan tag otentikasi Poly1305 anti-tamper.',
    bitcoinRole:
      'Mencegah penyadapan pasif maupun penyisipan/manipulasi paket P2P oleh penyedia jaringan atau penyerang MitM.',
    specReference: 'BIP 324 · src/net.cpp (V2Transport)',
    example:
      'Jika kedua peer mendukung v2transport, tidak ada lagi magic bytes 0xf9beb4d9 teks polos yang terlihat di kabel jaringan.',
  },
];

interface GlossarySectionM11Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM11({ focusTerm }: GlossarySectionM11Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE11_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE11_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE11_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE11_GLOSSARY.length) % MODULE11_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section
      id="glosarium"
      aria-labelledby="glossary-m11-heading"
      className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 11</span>
            </div>
            <h2
              id="glossary-m11-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Jaringan P2P, AddrMan, BIP 152 &amp; BIP 324 (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi <code className="font-mono">src/net.cpp</code>,{' '}
              <code className="font-mono">src/addrman.cpp</code>, dan{' '}
              <code className="font-mono">BIP 152 / BIP 324</code>.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE11_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE11_GLOSSARY.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-amber-600 hover:bg-amber-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors cursor-pointer"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-900">
                  {item.term}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.shortMeaning}
                </p>
              </div>
              <div className="mt-3 text-[11px] font-semibold text-amber-800 dark:text-amber-300 group-hover:underline">
                Penjelasan lanjutan →
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeTerm && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="glossary-m11-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedIndex(null)}
        >
          <div
            className="flex w-full max-w-xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4 sm:px-6">
              <div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Glosarium Modul 11 · {selectedIndex + 1} dari {MODULE11_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m11-modal-title"
                  className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100"
                >
                  {activeTerm.term}
                </h3>
              </div>
              <button
                type="button"
                autoFocus aria-label="Tutup popup glosarium"
                onClick={() => setSelectedIndex(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 px-5 py-4 sm:px-6 sm:py-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Penjelasan Lanjutan &amp; Mekanisme
                </div>
                <p className="mt-1">{activeTerm.plainExplanation}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Perannya di Bitcoin</div>
                <p className="mt-1">{activeTerm.bitcoinRole}</p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Acuan Teknis:</span>{' '}
                {activeTerm.specReference}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 p-4">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">Contoh Konkret</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300 [overflow-wrap:anywhere]">
                  {activeTerm.example}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-3 py-3 sm:px-6 sm:py-3.5 bg-slate-50/70 dark:bg-slate-950/70 rounded-b-2xl">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndex(
                    (selectedIndex - 1 + MODULE11_GLOSSARY.length) % MODULE11_GLOSSARY.length
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer sm:px-3"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="rounded-lg bg-slate-900 dark:bg-slate-950 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE11_GLOSSARY.length)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer sm:px-3"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
