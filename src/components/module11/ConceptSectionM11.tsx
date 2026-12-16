import { Globe2, Lock, Network, Radio, ShieldCheck } from 'lucide-react';
import { TermTip } from '../GlossaryTip';

export function ConceptSectionM11() {
  return (
    <section id="penjelasan" className="mx-auto max-w-6xl px-4 py-10 space-y-10 sm:px-6 sm:py-12">
      {/* Bagian 1: Node Discovery, AddrMan & Koneksi Outbound/Inbound */}
      <div className="rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-8">
        <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
          01. Penemuan Peer, AddrMan &amp; Topologi Koneksi (src/net.cpp · src/addrman.cpp)
        </div>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Bagaimana Full Node Menemukan Peer Tanpa Server Pusat dan Melindungi Diri dari Eclipse Attack
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7 space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              Jaringan Bitcoin adalah jaringan <strong className="font-semibold text-slate-900 dark:text-slate-100">peer-to-peer (P2P)</strong>{' '}
              datar tanpa server pengarah pusat. Saat sebuah node baru pertama kali dinyalakan dengan
              daftar peer kosong, Bitcoin Core menghubungi beberapa{' '}
              <TermTip moduleId={11} termId="dns-seeds"><strong className="font-semibold text-slate-900 dark:text-slate-100">DNS Seeds</strong></TermTip> tepercaya untuk
              memperoleh alamat IP awal node aktif, lalu beralih bertukar alamat langsung lewat
              pesan <code className="font-mono">addr</code> atau{' '}
              <code className="font-mono">addrv2</code> (BIP 155, mendukung IPv4, IPv6, Tor v3,
              dan I2P).
            </p>
            <p>
              Semua calon alamat peer dikelola oleh{' '}
              <TermTip moduleId={11} termId="addrman"><strong className="font-semibold text-slate-900 dark:text-slate-100">AddrMan (Address Manager)</strong></TermTip>{' '}
              dalam dua tabel: <strong className="font-semibold text-slate-900 dark:text-slate-100">New</strong> (1.024
              bucket untuk alamat yang baru didengar) dan{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Tried</strong> (256 bucket untuk peer
              yang pernah berhasil terhubung). AddrMan mengelompokkan IP berdasarkan awalan jaringan{' '}
              <code className="font-mono">/16</code> sehingga satu penyerang yang menyewa ribuan IP
              di blok subnet yang sama tidak bisa mendominasi koneksi node Anda (mitigasi{' '}
              <em>Eclipse Attack</em>).
            </p>
            <p>
              Secara bawaan (<code className="font-mono">DEFAULT_MAX_PEER_CONNECTIONS = 125</code>),
              Bitcoin Core memisahkan koneksi menjadi{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">10 koneksi outbound</strong>{' '}
              (8 <em>full-relay</em> yang bertukar blok + transaksi mempool, ditambah 2{' '}
              <em>block-relay-only</em> rahasia yang hanya menerima blok) dan hingga{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">115 koneksi inbound</strong> dari
              peer luar.
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Network className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Pembagian Slot Koneksi Bitcoin Core (125 Max)</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-emerald-900 dark:text-emerald-200">
                  8 Outbound Full-Relay
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Dipilih otomatis oleh node ke berbagai subnet <code className="font-mono">/16</code>;
                  bertukar header, blok, transaksi mempool, dan alamat <code className="font-mono">addrv2</code>.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-amber-900 dark:text-amber-200">
                  2 Outbound Block-Relay-Only
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Tidak meneruskan transaksi mempool atau alamat peer agar topologi rahasia dan
                  tahan serangan isolasi (Eclipse Attack).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="font-mono font-semibold text-sky-900 dark:text-sky-200">
                  Hingga 115 Inbound (Port 8333)
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Peer luar yang menghubungi node Anda; dikenai aturan pengusiran berbasis reputasi
                  &amp; keragaman jaringan saat slot penuh.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bagian 2: Handshake, Inv/GetData, Compact Blocks (BIP 152) & Transport v2 (BIP 324) */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-800 dark:text-sky-300">
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>02. Protokol Pesan, Compact Blocks (BIP 152), &amp; Transport v2 (BIP 324)</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Dari Handshake version/verack hingga Compact Blocks (BIP 152)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Handshake &amp; Relay Berbasis Inventaris (inv / getdata)
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Setiap sesi P2P dibuka dengan saling bertukar pesan{' '}
              <code className="font-mono">version</code> (berisi tinggi blok, flag layanan seperti{' '}
              <code className="font-mono">NODE_NETWORK</code> &amp;{' '}
              <code className="font-mono">NODE_WITNESS</code>, serta versi protokol 70016) lalu
              dikonfirmasi dengan <TermTip moduleId={11} termId="version-verack"><code className="font-mono">verack</code></TermTip>. Agar tidak mengirim
              transaksi yang sudah dimiliki peer, node lebih dulu mengumumkan ringkasan hash lewat{' '}
              <code className="font-mono">inv</code>; peer hanya membalas{' '}
              <code className="font-mono">getdata</code> untuk item yang belum dimilikinya.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-3.5 py-3 font-mono text-[11px] sm:px-4 sm:text-xs text-slate-100 [overflow-wrap:anywhere]">
              Header P2P v1 (24 B): Magic(4B) | Command(12B) | Length(4B) | Checksum(4B)
              <br />
              Mainnet Magic = 0xf9beb4d9 · Checksum = SHA256d(payload)[0..3]
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-line dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                BIP 152 Compact Blocks &amp; BIP 324 Transport v2
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Karena mayoritas transaksi di dalam blok baru sudah lebih dulu tersebar di mempool
              setiap node, mengirim ulang seluruh 1,5 MB data transaksi adalah pemborosan besar.
              Lewat <TermTip moduleId={11} termId="compact-blocks"><strong className="text-slate-900 dark:text-slate-100">BIP 152</strong></TermTip> (pesan{' '}
              <code className="font-mono">cmpctblock</code>), node cukup mengirim header 80-byte +
              daftar <em>short ID</em> 6-byte, lalu meminta transaksi yang kurang saja via{' '}
              <code className="font-mono">getblocktxn</code>. Short ID dihitung dengan SipHash-2-4:
              kunci k0/k1 berasal dari SHA-256(header 80 byte ‖ nonce), inputnya TXID (versi 1)
              atau WTXID (versi 2), lalu hasilnya dipotong menjadi 48 bit terbawah.
            </p>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Sementara itu, <strong className="text-slate-900 dark:text-slate-100">BIP 324 (v2 P2P Transport)</strong>{' '}
              didukung Bitcoin Core v26+ sebagai transport v2 yang terenkripsi memakai pertukaran kunci (negosiasinya oportunistik — node tetap dapat berkomunikasi dengan peer v1 lama){' '}
              <em>ElligatorSwift</em> + cipher <code className="font-mono">ChaCha20-Poly1305</code>{' '}
              agar penyedia internet tidak mudah menyadap atau menyensor paket Bitcoin. Di
              simulator ini BIP 324 hanya ditampilkan sebagai konsep/diagram — tidak ada enkripsi
              nyata yang dijalankan dan byte-nya tidak boleh dianggap identik dengan wire v2 asli.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 p-4 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-900 dark:text-sky-200">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Mengapa Enkripsi BIP 324 Penting untuk Desentralisasi</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Protokol P2P v1 lama mengirim semua pesan dalam teks polos tanpa enkripsi sehingga ISP
            maupun penyerang di jalur jaringan mudah mengamati atau memanipulasi pesan. Transport v2
            (BIP 324) bersifat oportunistik: node tetap terhubung dengan peer v1 lama sambil
            mengenkripsi koneksi ke peer yang menegosiasikan v2; koneksi ke peer v1 lama tetap memakai transport v1.
          </p>
        </div>
      </div>
    </section>
  );
}
