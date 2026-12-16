import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Globe2,
  Lock,
  Network,
  Radio,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  buildP2PV1MessageFrame,
  calculateCompactBlockSavings,
  computeAddrManBucket,
  computeBip152ShortId,
  GENESIS_COINBASE_TXID_DISPLAY_HEX,
  GENESIS_HEADER_HEX,
  MAX_BLOCK_RELAY_ONLY,
  MAX_INBOUND_CONNECTIONS,
  MAX_OUTBOUND_FULL_RELAY,
  NETWORK_MAGICS,
  type NetworkMagicId,
  PROTOCOL_VERSION,
} from '../../crypto/p2p';
import { SimulatorAudioGuide, type AudioGuideStep } from '../SimulatorAudioGuide';

type SimTabM11 = 'framing' | 'addrman' | 'compact';

const AUDIO_STEPS: AudioGuideStep[] = [
  {
    id: 'm11-step-1',
    title: 'Setiap paket P2P v1 diawali 24 byte header dan checksum SHA-256d',
    spokenText:
      'Empat byte pertama adalah magic bytes jaringan seperti f9 be b4 d9 untuk Mainnet, diikuti dua belas byte nama perintah, empat byte panjang payload, dan empat byte checksum hasil double SHA-256.',
  },
  {
    id: 'm11-step-2',
    title: 'AddrMan memecah IP peer ke bucket berdasarkan grup subnet /16',
    spokenText:
      'Untuk mencegah Eclipse Attack, Bitcoin Core membatasi berapa banyak alamat dari blok IP /16 yang boleh menghuni tabel New dan Tried, serta memilih sepuluh koneksi outbound secara acak ke subnet berbeda.',
  },
  {
    id: 'm11-step-3',
    title: 'Compact Block mengirim short ID SipHash 6 byte, bukan seluruh transaksi',
    spokenText:
      'Alih-alih mengirim ulang ribuan transaksi yang sudah ada di mempool penerima, BIP 152 cukup mengirim header blok ditambah daftar short TXID enam byte per transaksi.',
  },
  {
    id: 'm11-step-4',
    title: 'Transport v2 BIP 324 adalah konsep di simulator ini, bukan enkripsi nyata',
    spokenText:
      'Sebagai konsep, BIP 324 menjelaskan handshake ElligatorSwift dan enkripsi ChaCha20-Poly1305 pada transport v2. Simulator ini hanya menggambarkannya sebagai diagram dan tidak menjalankannya.',
  },
];

const HANDSHAKE_FLOW = [
  {
    step: 1,
    dir: 'Node A → Node B',
    cmd: 'version',
    detail: `Mengirim versi protokol (${PROTOCOL_VERSION}), bit layanan (NODE_WITNESS | NODE_COMPACT_FILTERS), timestamp, dan tinggi blok terbaik.`,
  },
  {
    step: 2,
    dir: 'Node B → Node A',
    cmd: 'version + verack',
    detail: 'Node B membalas informasi versi miliknya lalu mengonfirmasi penerimaan handshake dengan verack.',
  },
  {
    step: 3,
    dir: 'A ↔ B (Feature Negotiation)',
    cmd: 'sendheaders + sendcmpct + wtxidrelay',
    detail: 'Kedua peer bersepakat memakai pengumuman header langsung, Compact Block (BIP 152), dan WTXID relay (BIP 339).',
  },
  {
    step: 4,
    dir: 'A ↔ B (Steady State Relay)',
    cmd: 'inv / getdata / cmpctblock',
    detail: 'Node saling mengumumkan hash transaksi baru (inv) dan langsung menyebarkan cmpctblock saat blok baru ditemukan.',
  },
];

const integerFormatter = new Intl.NumberFormat('id-ID');
function fmt(val: number): string {
  return integerFormatter.format(val);
}

export function P2pNetworkSimulator() {
  const [activeTab, setActiveTab] = useState<SimTabM11>('framing');

  // Tab 1: P2P Framing & Handshake
  const [network, setNetwork] = useState<NetworkMagicId>('mainnet');
  const [command, setCommand] = useState<string>('version');
  const [payloadText, setPayloadText] = useState<string>('proto=70016;services=1033;height=880000');
  const [handshakeStep, setHandshakeStep] = useState<number>(4);
  const [useBip324, setUseBip324] = useState<boolean>(false);

  // Tab 2: AddrMan /16 bucket diversity
  const [peerIpInput, setPeerIpInput] = useState<string>('185.22.10.4');
  const [peerTable, setPeerTable] = useState<'NEW' | 'TRIED'>('TRIED');

  // Tab 3: BIP 152 Compact Block
  const [txCount, setTxCount] = useState<number>(3000);
  const [avgTxBytes, setAvgTxBytes] = useState<number>(420);
  const [mempoolHit, setMempoolHit] = useState<number>(98);
  const [compactVersion, setCompactVersion] = useState<'v1' | 'v2'>('v1');
  const [shortIdNonceHex, setShortIdNonceHex] = useState<string>('0000000000000000');
  const [shortIdInputHex, setShortIdInputHex] = useState<string>(GENESIS_COINBASE_TXID_DISPLAY_HEX);

  const frame = useMemo(
    () => buildP2PV1MessageFrame(network, command, payloadText),
    [network, command, payloadText]
  );

  const bucketInfo = useMemo(
    () => computeAddrManBucket(peerIpInput, peerTable),
    [peerIpInput, peerTable]
  );

  const compactMetrics = useMemo(
    () => calculateCompactBlockSavings(txCount, avgTxBytes, mempoolHit),
    [txCount, avgTxBytes, mempoolHit]
  );

  const shortIdDemo = useMemo(() => {
    const clean = shortIdNonceHex.trim().replace(/^0x/i, '').toLowerCase();
    if (!/^[0-9a-f]{16}$/.test(clean)) {
      return computeBip152ShortId({
        headerHex: GENESIS_HEADER_HEX,
        nonce: -1n,
        txidDisplayHex: shortIdInputHex,
      });
    }
    let nonce = 0n;
    for (let i = 15; i >= 0; i -= 2) {
      nonce = (nonce << 8n) | BigInt(`0x${clean.slice(i - 1, i + 1)}`);
    }
    return computeBip152ShortId({
      headerHex: GENESIS_HEADER_HEX,
      nonce,
      txidDisplayHex: shortIdInputHex,
    });
  }, [shortIdNonceHex, shortIdInputHex]);

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="text-xs font-medium text-amber-300">
          03. Simulator Interaktif (Framing P2P 24-Byte, AddrMan /16 &amp; BIP 152 Compact Blocks)
        </div>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Bedah Paket Protokol P2P, Uji Bucket AddrMan, &amp; Simulasi Compact Block
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-300">
          Checksum 4-byte pada paket P2P dihitung langsung dengan{' '}
          <code className="font-mono text-amber-200">SHA-256d</code> asli di browser, dan
          penempatan bucket <code className="font-mono text-amber-200">AddrMan</code> di sini{' '}
          adalah <strong className="text-slate-100">model sederhana</strong> memakai{' '}
          <code className="font-mono text-amber-200">SHA-256</code> atas subnet{' '}
          <code className="font-mono text-amber-200">/16</code> — bukan replika persis{' '}
          <code className="font-mono text-amber-200">src/addrman.cpp</code>. Short ID Compact Block memakai{' '}
          <code className="font-mono text-amber-200">SipHash-2-4</code> asli sesuai BIP 152.
        </p>

        {/* Tab Bar */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'framing' as const, label: 'Framing 24-Byte & Handshake', icon: Radio },
              { id: 'addrman' as const, label: 'AddrMan /16 & Slot Peer', icon: Network },
              { id: 'compact' as const, label: 'Compact Block (BIP 152)', icon: Zap },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 dark:bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: FRAMING & HANDSHAKE */}
        {activeTab === 'framing' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Susun Pesan P2P Bitcoin Core
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="m11-net" className="block text-xs text-slate-300">
                      Jaringan (Magic Bytes)
                    </label>
                    <select
                      id="m11-net"
                      value={network}
                      onChange={(e) => setNetwork(e.target.value as NetworkMagicId)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    >
                      {(Object.keys(NETWORK_MAGICS) as NetworkMagicId[]).map((key) => (
                        <option key={key} value={key}>
                          {NETWORK_MAGICS[key].label} (0x{NETWORK_MAGICS[key].magicHex})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="m11-cmd" className="block text-xs text-slate-300">
                      Perintah P2P (Command)
                    </label>
                    <select
                      id="m11-cmd"
                      value={command}
                      onChange={(e) => setCommand(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="version">version</option>
                      <option value="verack">verack</option>
                      <option value="addrv2">addrv2</option>
                      <option value="inv">inv</option>
                      <option value="getdata">getdata</option>
                      <option value="cmpctblock">cmpctblock</option>
                      <option value="ping">ping</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="m11-payload" className="block text-xs text-slate-300">
                    Isi Payload Pesan (ubah huruf untuk melihat perubahan Checksum)
                  </label>
                  <input
                    id="m11-payload"
                    value={payloadText}
                    onChange={(e) => setPayloadText(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBip324}
                      onChange={(e) => setUseBip324(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <Lock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Lihat konsep Transport v2 BIP 324 (diagram — bukan enkripsi nyata)</span>
                  </label>
                </div>
              </div>

              <SimulatorAudioGuide
                moduleLabel="Modul 11 — Jaringan P2P & Penemuan Peer"
                steps={AUDIO_STEPS}
                bitcoinComparison="Header 24-byte v1 (Magic + 12B Command + 4B LE Length + 4B SHA-256d Checksum) dihitung nyata. Bucket AddrMan adalah model sederhana /16 (bukan replika persis src/addrman.cpp), Short ID BIP 152 memakai SipHash-2-4 nyata, dan BIP 324 hanya konsep di simulator ini (tidak ada enkripsi yang dijalankan)."
              />
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    {useBip324
                      ? 'Konsep Transport v2 BIP 324 (diagram saja — bukan enkripsi nyata di simulator ini)'
                      : 'Anatomi Header 24-Byte Protokol P2P v1 (Teks Polos)'}
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    Total {frame.totalWireBytes} byte (Port {NETWORK_MAGICS[network].port})
                  </span>
                </div>

                {!useBip324 ? (
                  <>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="text-[10px] text-slate-400">1. Magic Bytes (4 byte)</div>
                        <div className="mt-1 font-mono text-xs font-bold text-amber-300">
                          {frame.magicHex}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="text-[10px] text-slate-400">
                          2. Command &ldquo;{frame.command}&rdquo; (12 byte zero-padded)
                        </div>
                        <div className="mt-1 font-mono text-xs font-semibold text-sky-300 [overflow-wrap:anywhere]">
                          {frame.commandHex12}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="text-[10px] text-slate-400">
                          3. Length LE ({frame.payloadLengthBytes} byte)
                        </div>
                        <div className="mt-1 font-mono text-xs font-semibold text-slate-200">
                          {frame.lengthHex4Le}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="text-[10px] text-slate-400">
                          4. Checksum SHA-256d[0..3] (4 byte)
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-emerald-300">
                          {frame.checksumHex4}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-[10px] text-slate-400">
                        Stream Biner Utuh di Kabel TCP (Header 24 B + Payload {frame.payloadLengthBytes} B)
                      </div>
                      <div className="mt-1 font-mono text-[11px] leading-relaxed text-slate-300 [overflow-wrap:anywhere]">
                        <span className="text-amber-300">{frame.magicHex}</span>
                        <span className="text-sky-300">{frame.commandHex12}</span>
                        <span className="text-slate-200">{frame.lengthHex4Le}</span>
                        <span className="text-emerald-300">{frame.checksumHex4}</span>
                        <span className="text-slate-400">{frame.payloadHex}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-sky-800 bg-sky-950/30 p-4 space-y-2 text-xs text-sky-100">
                    <div className="flex items-center gap-2 font-semibold text-sky-300">
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Magic Bytes &amp; Command Hilang dari Pengamatan Pihak Ketiga</span>
                    </div>
                    <p className="leading-relaxed text-slate-300">
                      Sebagai konsep protokol aslinya, pada Transport v2 (BIP 324) header v1
                      24-byte tidak dikirim teks polos: handshake ElligatorSwift menyamarkan kunci,
                      panjang paket dienkripsi terpisah, dan perintah+payload dibungkus tag Poly1305.
                      Simulator ini TIDAK menjalankan enkripsi itu — panel ini hanya diagram konsep,
                      bukan representasi byte yang benar-benar terenkripsi.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    Alur Handshake Koneksi Baru (Step {handshakeStep}/4)
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setHandshakeStep(step)}
                        className={`min-h-[30px] rounded px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                          handshakeStep === step
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        #{step}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {HANDSHAKE_FLOW.filter((item) => item.step <= handshakeStep).map((item) => (
                    <div
                      key={item.step}
                      className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-300">
                          {item.step}. {item.dir}
                        </span>
                        <span className="font-mono text-[11px] text-amber-200">{item.cmd}</span>
                      </div>
                      <p className="mt-1 leading-relaxed text-slate-400">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ADDRMAN BUCKET & TOPOLOGY */}
        {activeTab === 'addrman' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  Uji Penempatan Bucket AddrMan (/16 Netgroup)
                </div>

                <div className="space-y-1">
                  <label htmlFor="m11-ip" className="block text-xs text-slate-300">
                    Alamat IPv4 Peer
                  </label>
                  <input
                    id="m11-ip"
                    value={peerIpInput}
                    onChange={(e) => setPeerIpInput(e.target.value)}
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'ISP A (185.22.10.4)', ip: '185.22.10.4' },
                    { label: 'ISP A Sama /16 (185.22.99.8)', ip: '185.22.99.8' },
                    { label: 'ISP B Berbeda (91.198.174.192)', ip: '91.198.174.192' },
                  ].map((preset) => (
                    <button
                      key={preset.ip}
                      type="button"
                      onClick={() => setPeerIpInput(preset.ip)}
                      className="min-h-[34px] rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  {(['TRIED', 'NEW'] as const).map((tbl) => (
                    <button
                      key={tbl}
                      type="button"
                      onClick={() => setPeerTable(tbl)}
                      className={`min-h-[38px] flex-1 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold cursor-pointer ${
                        peerTable === tbl
                          ? 'border-amber-500 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Tabel {tbl} ({tbl === 'NEW' ? '1.024' : '256'} bucket)
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-amber-300">
                  Hasil Pemetaan Model Sederhana AddrMan (bukan replika persis Bitcoin Core)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">Grup Subnet (/16)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                      {bucketInfo.subnetGroup}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">Indeks Bucket ({bucketInfo.table})</div>
                    <div className="mt-1 font-mono text-sm font-bold text-amber-200">
                      #{bucketInfo.bucketIndex}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-3">
                    <div className="text-[10px] text-slate-400">Posisi Slot (0–63)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-emerald-300">
                      Slot {bucketInfo.slotIndex}
                    </div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{bucketInfo.diversityNote}</p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold text-emerald-300">
                  Kapasitas Slot Koneksi Node Standar (125 Maks)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="font-mono font-bold text-emerald-300">
                      {MAX_OUTBOUND_FULL_RELAY} Full-Relay
                    </div>
                    <p className="mt-1 text-slate-400">Outbound blok, mempool, dan alamat.</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="font-mono font-bold text-amber-300">
                      {MAX_BLOCK_RELAY_ONLY} Block-Relay-Only
                    </div>
                    <p className="mt-1 text-slate-400">Outbound khusus blok anti-Eclipse.</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="font-mono font-bold text-sky-300">
                      {MAX_INBOUND_CONNECTIONS} Inbound
                    </div>
                    <p className="mt-1 text-slate-400">Peer masuk yang menghubungi port 8333.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: COMPACT BLOCK RELAY (BIP 152) */}
        {activeTab === 'compact' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="min-w-0 space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold text-amber-300">
                  Parameter Blok &amp; Sinkronisasi Mempool (BIP 152)
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m11-txcount">Jumlah Transaksi per Blok</label>
                    <span className="font-mono font-bold text-amber-200">{fmt(txCount)} tx</span>
                  </div>
                  <input
                    id="m11-txcount"
                    type="range"
                    min={200}
                    max={5000}
                    step={100}
                    value={txCount}
                    onChange={(e) => setTxCount(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m11-txsize">Rata-rata Ukuran Transaksi</label>
                    <span className="font-mono font-bold text-sky-300">{fmt(avgTxBytes)} B</span>
                  </div>
                  <input
                    id="m11-txsize"
                    type="range"
                    min={150}
                    max={1000}
                    step={10}
                    value={avgTxBytes}
                    onChange={(e) => setAvgTxBytes(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <label htmlFor="m11-hit">Kecocokan Mempool Peer (Hit Rate)</label>
                    <span className="font-mono font-bold text-emerald-300">{mempoolHit}%</span>
                  </div>
                  <input
                    id="m11-hit"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={mempoolHit}
                    onChange={(e) => setMempoolHit(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-emerald-700 bg-emerald-950/35 p-4 sm:p-5 text-emerald-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Globe2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>
                      Hemat Bandwidth {compactMetrics.bandwidthSavedPercent.toFixed(1)}% (
                      {(compactMetrics.bandwidthSavedBytes / 1000).toFixed(1)} KB dihemat)
                    </span>
                  </div>
                  <span className="font-mono text-xs text-emerald-200">
                    ShortID 6B: 0x{compactMetrics.shortIdExampleHex6}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Relay Blok Penuh Lama (Legacy msg &ldquo;block&rdquo;)</span>
                    <span className="font-mono font-bold text-red-300">
                      {(compactMetrics.legacyFullBlockBytes / 1000).toFixed(1)} KB
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full w-full bg-red-500/80" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">
                      Compact Block (cmpctblock + getblocktxn/blocktxn)
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      {(compactMetrics.totalCompactBytes / 1000).toFixed(1)} KB
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            2,
                            (compactMetrics.totalCompactBytes / compactMetrics.legacyFullBlockBytes) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-200">
                    Contoh nyata derivasi Short ID BIP 152 (SipHash-2-4)
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Versi compact block">
                    {(['v1', 'v2'] as const).map((ver) => (
                      <button
                        key={ver}
                        type="button"
                        onClick={() => setCompactVersion(ver)}
                        aria-pressed={compactVersion === ver}
                        className={`min-h-[34px] rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          compactVersion === ver
                            ? 'border-amber-500 bg-amber-500 text-slate-950'
                            : 'border-slate-700 bg-slate-900 dark:bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {ver === 'v1' ? 'Versi 1 — input TXID' : 'Versi 2 — input WTXID'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Kunci: SHA-256(header 80 byte ‖ nonce 8 byte LE). k0/k1 = dua uint64 LE
                    pertama dari hasil hash itu. SipHash-2-4 di atas {compactVersion === 'v1' ? 'TXID' : 'WTXID'}
                    (urutan byte internal), lalu diambil 48 bit terbawah sebagai Short ID 6 byte.
                  </p>
                  <div className="space-y-1">
                    <label htmlFor="m11-shortid-nonce" className="block text-[11px] text-slate-300">
                      Nonce 8 byte di kabel (hex little-endian, 16 karakter)
                    </label>
                    <input
                      id="m11-shortid-nonce"
                      value={shortIdNonceHex}
                      onChange={(e) => setShortIdNonceHex(e.target.value)}
                      spellCheck={false}
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none [overflow-wrap:anywhere]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="m11-shortid-input" className="block text-[11px] text-slate-300">
                      {compactVersion === 'v1' ? 'TXID transaksi (hex tampilan, 64 karakter)' : 'WTXID transaksi (hex tampilan, 64 karakter)'}
                    </label>
                    <input
                      id="m11-shortid-input"
                      value={shortIdInputHex}
                      onChange={(e) => setShortIdInputHex(e.target.value)}
                      spellCheck={false}
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none [overflow-wrap:anywhere]"
                    />
                  </div>
                  {shortIdDemo.valid ? (
                    <div className="space-y-1 font-mono text-[11px] leading-relaxed text-slate-300 [overflow-wrap:anywhere]">
                      <div>
                        <span className="text-slate-400">SHA-256(header‖nonce): </span>
                        {shortIdDemo.keyMaterialHex.slice(0, 32)}…
                      </div>
                      <div>
                        <span className="text-slate-400">SipHash-2-4(k0,k1,id): </span>
                        <span className="text-sky-300">{shortIdDemo.sipHashHex16}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Short ID 6 byte (wire LE): </span>
                        <span className="font-bold text-emerald-300">0x{shortIdDemo.shortIdHex6}</span>
                      </div>
                      <div className="text-slate-400">
                        Perkiraan false-match acak ≈{' '}
                        {compactMetrics.estimatedRandomFalseMatches.toExponential(2)} per blok
                        (asumsi kandidat mempool = jumlah transaksi; bukan jaminan, tabrakan yang
                        ditemukan memicu permintaan ulang via getblocktxn).
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-red-300">{shortIdDemo.error}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 pt-1">
                  <span className="font-mono text-amber-200">cmpctblock</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>
                    {(compactMetrics.compactHeaderAndShortIdsBytes / 1000).toFixed(1)} KB awal
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Fallback blocktxn:{' '}
                    {(compactMetrics.missingTxRoundTripBytes / 1000).toFixed(1)} KB
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <a
          href="#kalkulator"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-950 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-slate-800"
        >
          Buka lembar hitung: efisiensi BIP 152 Compact Blocks &amp; slot peer node →
        </a>
      </div>
    </section>
  );
}
