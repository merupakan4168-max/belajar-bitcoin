import { useEffect, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface GlossaryTermM12 {
  id: string;
  term: string;
  shortMeaning: string;
  plainExplanation: string;
  bitcoinRole: string;
  specReference: string;
  example: string;
}

export const MODULE12_GLOSSARY: GlossaryTermM12[] = [
  {
    id: 'payment-channel',
    term: 'Payment Channel (2-of-2 Multisig)',
    shortMeaning: 'Saluran pembayaran dua arah yang dananya dikunci di UTXO multisig 2-of-2 di Layer 1 Bitcoin.',
    plainExplanation:
      'Penjelasan lanjutan: Kedua pihak menyetor dana ke sebuah transaksi pendanaan (Funding Tx) yang hanya bisa dibelanjakan bersama dengan tanda tangan keduanya. Setelah terkonfirmasi, saldo dapat digeser bolak-balik jutaan kali secara privat.',
    bitcoinRole:
      'Memungkinkan ribuan pembayaran mikro instan tanpa memenuhi blok Layer 1 maupun menunggu konfirmasi 10 menit.',
    specReference: 'BOLT #2 (Channel Establishment)',
    example:
      'Alice dan Bob membuka kanal 1.000.000 sat dengan 1 transaksi on-chain, lalu bertukar ratusan pembayaran kopi.',
  },
  {
    id: 'commitment-tx',
    term: 'Commitment Transaction',
    shortMeaning: 'Transaksi Bitcoin sah (ter-tandatangani sebagian) yang mencatat pembagian saldo terbaru di kanal.',
    plainExplanation:
      'Penjelasan lanjutan: Transaksi ini sengaja tidak disiarkan ke jaringan selama kedua pihak bekerja sama. Namun jika salah satu pihak mendadak offline atau menolak bekerja sama, pihak lain selalu dapat menyiarkannya ke Layer 1 untuk menutup kanal secara paksa (force close).',
    bitcoinRole:
      'Menjamin hak kepemilikan koin secara non-kustodial tanpa harus mempercayai lawan kanal.',
    specReference: 'BOLT #3 (Commitment Transaction)',
    example:
      'Setiap kali Alice membayar 50.000 sat ke Bob, keduanya menandatangani Commitment baru dengan saldo Alice berkurang 50.000 sat.',
  },
  {
    id: 'ln-penalty-revocation',
    term: 'LN-Penalty & Revocation Key',
    shortMeaning: 'Mekanisme hukuman: pihak jujur dapat menyapu output revocable milik pihak yang menyiarkan Commitment lama.',
    plainExplanation:
      'Penjelasan lanjutan: Saat state baru disepakati, per-commitment secret lama dibuka sehingga kunci pencabut untuk output to_local/to_self pada commitment lama dapat diturunkan (BOLT #3). Jika state lama disiarkan, lawan menyapu output revocable milik penyiar lewat cabang OP_IF; bagian milik lawan sendiri pada commitment itu tetap miliknya, jadi yang direbut bergantung pada isi commitment yang dicabut.',
    bitcoinRole:
      'Menghilangkan insentif kecurangan meskipun blockchain Layer 1 tidak menyimpan riwayat state off-chain.',
    specReference: 'BOLT #3 (Revoked Transaction Close Handling)',
    example:
      'Bob menyiarkan state #0 (to_local Bob 800k sat, to_remote Alice 200k sat) setelah membelanjakannya ke state #5; Alice dapat menyapu to_local Bob sebesar 800k sat lewat revocation, sedangkan 200k sat adalah bagian Alice sendiri — bukan “seluruh kanal” sebagai hadiah tambahan.',
  },
  {
    id: 'to-self-delay',
    term: 'to_self_delay (OP_CSV)',
    shortMeaning: 'Jeda waktu kunci relatif (OP_CHECKSEQUENCEVERIFY) bagi pihak yang menyiarkan Commitment miliknya sendiri.',
    plainExplanation:
      'Penjelasan lanjutan: Dalam skrip asimetris BOLT #3, output pihak pengirim (to_local) dibekukan selama beberapa blok (misalnya 144 blok = ~1 hari) sementara output lawan (to_remote) langsung cair. Jeda ini memberi jendela waktu bagi lawan untuk memicu penalti jika state tersebut curang.',
    bitcoinRole:
      'Menyediakan jendela pengawasan on-chain sebelum penyiar Commitment bisa menyentuh dananya.',
    specReference: 'BIP 112 (OP_CSV) · BOLT #3',
    example:
      'Jika to_self_delay = 144 blok, pihak yang melakukan force close harus menunggu ~24 jam setelah konfirmasi sebelum koinnya dapat dibelanjakan.',
  },
  {
    id: 'htlc',
    term: 'HTLC (Hash Time-Locked Contract)',
    shortMeaning: 'Kontrak pintar Bitcoin Script yang mengunci dana dengan syarat hash preimage R atau batas waktu CLTV.',
    plainExplanation:
      'Penjelasan lanjutan: Memungkinkan pembayaran melompat melewati beberapa node perantara (Alice -> Bob -> Carol -> Dave) tanpa risiko salah satu perantara kabur membawa uang. Dana hanya cair jika R terbongkar sebelum blok batas waktu.',
    bitcoinRole:
      'Membentuk jaringan pembayaran terhubung antar siapa saja tanpa perlu kanal langsung ke setiap penerima.',
    specReference: 'BOLT #3 · BOLT #4 (Onion Routing)',
    example:
      'Alice membayar toko kopi Dave lewat 2 node routing perantara; bila semua hop online dan fee terpasang cukup, penyelesaian biasanya cepat — tetapi rute juga dapat gagal atau terlambat, jadi “atomik” di sini merujuk jaminan skema kriptografisnya (all-or-nothing bila berhasil), bukan jaminan waktu.',
  },
  {
    id: 'preimage-payment-hash',
    term: 'Preimage (R) & Payment Hash (H)',
    shortMeaning: 'Angka acak rahasia 32-byte (R) dan hasil SHA-256-nya (H = SHA256(R)) sebagai bukti pelunasan HTLC.',
    plainExplanation:
      'Penjelasan lanjutan: Penerima (Dave) membuat R secara acak lalu hanya menaruh H di dalam invoice BOLT #11. Setelah dana terkunci sepanjang jalur, Dave menyerahkan R untuk mencairkan dana; R tersebut otomatis berfungsi sebagai kuitansi kriptografis sah bagi pengirim.',
    bitcoinRole:
      'Mengikat semua hop dalam satu pembayaran agar berakhir dengan bukti kriptografis yang tak terbantahkan.',
    specReference: 'BOLT #11 · SHA-256 (FIPS 180-4)',
    example:
      'Begitu Dave membuka R ke Carol, Carol otomatis memakai R yang sama untuk mengklaim pembayaran dari Bob.',
  },
  {
    id: 'cltv-expiry-delta',
    term: 'CLTV Expiry Delta',
    shortMeaning: 'Selisih pengurangan batas blok penguncian di setiap lompatan rute HTLC.',
    plainExplanation:
      'Penjelasan lanjutan: Node perantara menetapkan jarak blok aman (misalnya 40–80 blok) antara HTLC masuk dan HTLC keluar agar jika penerima baru membocorkan R di detik terakhir, perantara masih sempat mengklaim dana ke hop sebelumnya di Layer 1.',
    bitcoinRole:
      'Menjamin node routing tidak akan kehilangan dana akibat perlombaan waktu konfirmasi blok.',
    specReference: 'BOLT #2 · BOLT #4 · BIP 65 (OP_CLTV)',
    example:
      'Alice->Bob berakhir di blok #880.144, Bob->Carol di #880.084, dan Carol->Dave di #880.040.',
  },
  {
    id: 'channel-reserve',
    term: 'Channel Reserve (parameter BOLT #2)',
    shortMeaning: 'Saldo minimum yang wajib dipertahankan tiap pihak di dalam kanal, ditentukan lewat negosiasi channel_reserve_satoshis (sering dicontohkan 1%, bukan universal).',
    plainExplanation:
      'Penjelasan lanjutan: Jika saldo Alice boleh turun menjadi 0 satoshi, Alice tidak lagi punya apa-apa untuk dipertaruhkan bila ia mencoba menyiarkan state lama. Reserve yang dinegosiasikan per kanal menahan sebagian saldo tetap di kanal; persentasenya berbeda-beda antar implementasi dan bukan konstanta protokol.',
    bitcoinRole:
      'Menjaga insentif kejujuran selama kanal aktif meskipun saldo hampir berat sebelah.',
    specReference: 'BOLT #2 (channel_reserve_satoshis)',
    example:
      'Pada kanal berkapasitas 1.000.000 sat, minimal 10.000 sat tidak bisa dikirim keluar lewat update off-chain biasa.',
  },
  {
    id: 'watchtower',
    term: 'Watchtower',
    shortMeaning: 'Layanan pemantau blok Layer 1 yang otomatis menyiarkan transaksi hukuman jika pemilik dompet sedang offline.',
    plainExplanation:
      'Penjelasan lanjutan: Dompet HP tidak selalu online 24 jam. Pemilik dompet dapat menitipkan data transaksi penalti terenkripsi ke Watchtower tanpa memberi akses kendali koin; Watchtower hanya bisa mendekripsinya jika TXID Commitment lama muncul di blockchain.',
    bitcoinRole:
      'Menjaga keamanan Lightning Network untuk pengguna ponsel dan perangkat yang sering offline.',
    specReference: 'BOLT #13 (Watchtowers) · LND/Core Lightning',
    example:
      'Saat Anda bepergian dan ponsel mati, Watchtower tetap berjaga menindak percobaan kecurangan dalam hitungan menit.',
  },
  {
    id: 'bolt11-ptlc',
    term: 'BOLT #11 & PTLC (Taproot)',
    shortMeaning: 'Standar invoice Lightning klasik (lnbc...) dan evolusi Point Time-Locked Contracts berbasis Schnorr.',
    plainExplanation:
      'Penjelasan lanjutan: Invoice BOLT #11 membawa payment hash, jumlah satoshi, serta masa berlaku dalam format Bech32 (lnbc...). Di generasi Taproot, PTLC mengganti hash SHA-256 bersama dengan titik kurva unik (adaptor signature Schnorr) agar tiap hop memiliki kunci berbeda sehingga anti-pelacakan.',
    bitcoinRole:
      'Meningkatkan privasi rute, menyamarkan penutupan kanal menjadi transaksi Taproot normal, dan menghemat biaya L1.',
    specReference: 'BOLT #11 · BOLT #12 · BIP 340/341 (Taproot/Schnorr)',
    example:
      'Simple Taproot Channel menutup kanal secara kooperatif hanya dalam ~111 vB lewat agregasi kunci MuSig2.',
  },
];

interface GlossarySectionM12Props {
  focusTerm?: { termId: string; nonce: number } | null;
}

export function GlossarySectionM12({ focusTerm }: GlossarySectionM12Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!focusTerm) return;
    const idx = MODULE12_GLOSSARY.findIndex((item) => item.id === focusTerm.termId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [focusTerm]);

  const activeTerm = selectedIndex !== null ? MODULE12_GLOSSARY[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIndex(null);
      if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % MODULE12_GLOSSARY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + MODULE12_GLOSSARY.length) % MODULE12_GLOSSARY.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex]);

  return (
    <section
      id="glosarium"
      aria-labelledby="glossary-m12-heading"
      className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <BookMarked className="h-4 w-4" aria-hidden="true" />
              <span>Glosarium Teknis Lanjutan · Modul 12</span>
            </div>
            <h2
              id="glossary-m12-heading"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Pendalaman Istilah Payment Channel, HTLC, LN-Penalty &amp; PTLC (Klik Kartu untuk Penjelasan Lanjutan)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Penjelasan lanjutan serta acuan resmi <code className="font-mono">BOLT #2</code>,{' '}
              <code className="font-mono">BOLT #3</code>,{' '}
              <code className="font-mono">BOLT #11</code>, dan{' '}
              <code className="font-mono">BIP 340 / 341</code>.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            {MODULE12_GLOSSARY.length} istilah · Klik kartu untuk detail
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE12_GLOSSARY.map((item, idx) => (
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
          aria-labelledby="glossary-m12-modal-title"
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
                  Glosarium Modul 12 · {selectedIndex + 1} dari {MODULE12_GLOSSARY.length}
                </div>
                <h3
                  id="glossary-m12-modal-title"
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
                    (selectedIndex - 1 + MODULE12_GLOSSARY.length) % MODULE12_GLOSSARY.length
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
                onClick={() => setSelectedIndex((selectedIndex + 1) % MODULE12_GLOSSARY.length)}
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
