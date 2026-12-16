import { ArrowLeftRight, Layers, Lock, ShieldCheck, Zap } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM12() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Mengapa Lapisan Kedua & Payment Channel 2-of-2 */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Skalabilitas Layer 1 vs Payment Channel 2-of-2 (BOLT #2 &amp; BOLT #3)
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Mengapa Bitcoin Tidak Sekadar Memperbesar Ukuran Blok, dan Bagaimana Kanal Lightning Bekerja
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Pada Layer 1 Bitcoin (Modul 08–10), setiap full node di seluruh dunia wajib mengunduh
              dan memvalidasi setiap transaksi di dalam batas blok{' '}
              <code className="font-mono">4.000.000 WU</code> (~4–7 transaksi/detik). Memperbesar
              ukuran blok menjadi ratusan megabyte agar muat pembayaran kopi akan membuat biaya
              penyimpanan dan bandwidth node meledak, sehingga hanya pusat data besar yang mampu
              menjalankan full node dan desentralisasi pun runtuh.
            </p>
            <p>
              Solusi arsitektur berlapis (<strong className="font-semibold text-slate-900 dark:text-slate-100">Layer 2</strong>)
              memindahkan transaksi harian ke luar rantai (<em>off-chain</em>) tanpa menyerahkan
              kunci koin ke pihak ketiga. Di{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Lightning Network</strong>, Alice dan
              Bob mengunci dana di sebuah alamat{' '}
              <TermTip moduleId={12} termId="payment-channel"><strong className="font-semibold text-slate-900 dark:text-slate-100">multisig 2-of-2</strong></TermTip> (Funding
              Tx) di Layer 1, lalu menandatangani sepasang transaksi pembagian saldo privat bernama{' '}
              <TermTip moduleId={12} termId="commitment-tx"><strong className="font-semibold text-slate-900 dark:text-slate-100">Commitment Transaction</strong></TermTip>{' '}
              secara instan sebanyak jutaan kali tanpa menyentuh blockchain.
            </p>
            <p>
              Bagaimana agar salah satu pihak tidak berbuat curang dengan menyiarkan salinan
              Commitment lama yang lebih menguntungkannya? Setiap memperbarui saldo ke state baru,
              keduanya saling menyerahkan <strong className="font-semibold text-slate-900 dark:text-slate-100">Revocation Key</strong>{' '}
              untuk state lama. Berdasarkan skrip <code className="font-mono">BOLT #3</code>, pihak
              yang menyiarkan Commitment sendiri harus menunggu jeda{' '}
              <code className="font-mono">OP_CHECKSEQUENCEVERIFY</code> (<code className="font-mono">to_self_delay</code>),
              memberi waktu bagi lawan (atau <strong className="font-semibold text-slate-900 dark:text-slate-100">Watchtower</strong>)
              untuk menyapu <strong>output revocable milik penyiar</strong> pada commitment itu melalui{' '}
              <TermTip moduleId={12} termId="ln-penalty-revocation"><strong className="font-semibold text-slate-900 dark:text-slate-100">LN-Penalty</strong></TermTip>.
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Layers className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Siklus Hidup Kanal Lightning Network</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-sky-900 dark:text-sky-200">
                  1. Open Channel (1 Transaksi Layer 1)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Alice &amp; Bob mengunci dana ke skrip 2-of-2 P2WSH (<code className="font-mono">bc1q...</code>)
                  atau Taproot MuSig2 (<code className="font-mono">bc1p...</code>) setelah
                  menandatangani Commitment #0 terlebih dahulu.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-emerald-900 dark:text-emerald-200">
                  2. Jutaan Update Off-Chain (Instan &amp; Sub-Satoshi)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Setiap pembayaran menaikkan nomor Commitment dan mencabut state lama memakai{' '}
                  <em>revocation secret</em> + channel reserve sebagai parameter negosiasi BOLT #2
                  (sering dicontohkan 1%, bukan angka universal). Derivasi per-commitment secret dan
                  revocation key mengikuti BOLT #3; simulator ini memodelkan jenis outputnya, bukan
                  membangun commitment transaction lengkap.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-amber-900 dark:text-amber-200">
                  3. Cooperative Close (1 Transaksi Layer 1)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Saat kanal ditutup damai, hanya saldo akhir yang diselesaikan ke blockchain—memakan
                  ruang ~138 vB saja untuk ribuan transaksi sebelumnya.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Multi-Hop HTLC, BOLT #11, & PTLC Taproot */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Rute Multi-Hop HTLC, BOLT #11, &amp; Masa Depan Taproot / PTLC</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Mengirim Bitcoin Melewati Jaringan Tanpa Membuka Kanal Langsung dengan Penerima
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                <TermTip moduleId={12} termId="htlc">HTLC (Hash Time-Locked Contract) &amp; Penurunan CLTV</TermTip>
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Anda tidak perlu membuka kanal langsung ke setiap toko. Jika{' '}
              <code className="font-mono">Alice → Bob → Carol → Dave</code> saling terhubung kanal,
              Dave membuat rahasia acak <code className="font-mono">R</code> (<em>preimage</em>)
              lalu menaruh <code className="font-mono">H = SHA256(R)</code> di invoice{' '}
              <strong>BOLT #11</strong>. Setiap hop mengunci dana dengan syarat:{' '}
              <em>&ldquo;boleh diambil siapa pun yang menunjukkan R sebelum blok batas waktu CLTV;
              jika lewat batas waktu, dana otomatis kembali ke pengirim.&rdquo;</em>
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              CLTV(Alice→Bob: +144) &gt; CLTV(Bob→Carol: +84) &gt; CLTV(Carol→Dave: +40)
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Selisih waktu (<code className="font-mono">cltv_expiry_delta</code>) yang mengecil ke
              arah penerima memberi node perantara seperti Bob dan Carol waktu blok yang cukup — dengan asumsi delta dipilih benar, fee memadai, dan node online untuk mengklaim — untuk mengklaim
              untuk mengklaim balik dananya setelah Dave membocorkan <code className="font-mono">R</code>.
            </p>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Privasi Onion Routing, Taproot Channels &amp; PTLC
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Saat meneruskan paket pembayaran (<code className="font-mono">BOLT #4</code> Sphinx
              Onion Routing), tiap node perantara hanya melihat hop sebelum dan sesudahnya—tidak tahu
              siapa pengirim awal atau penerima akhir. Namun HTLC klasik memakai hash{' '}
              <code className="font-mono">H</code> yang sama di seluruh rute.
            </p>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Dengan <strong>Schnorr &amp; Taproot (Modul 06–07)</strong>, Lightning berevolusi
              menuju <strong>Simple Taproot Channels</strong> (transaksi tutup/buka tampak seperti
              transaksi single-sig <code className="font-mono">bc1p...</code> biasa berkat MuSig2)
              dan <strong>PTLC (Point Time-Locked Contracts)</strong> yang memakai titik skalar
              unik per hop alih-alih satu hash bersama sehingga rute tidak bisa dikorelasikan.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/35 p-4 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Keterikatan Mutlak Layer 2 pada Keamanan Layer 1</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Lightning Network bukan blockchain terpisah dan tidak menciptakan token baru. Semua
            satoshi di Lightning adalah <strong>UTXO Bitcoin asli</strong> yang ditopang penuh oleh
            Script, Timelock (<code className="font-mono">CLTV/CSV</code>), konsensus PoW, dan
            jaringan P2P Bitcoin Core yang telah Anda pelajari dari Modul 01 sampai Modul 11.
          </p>
        </div>
      </div>
    </section>
  );
}
