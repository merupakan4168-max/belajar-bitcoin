import { useMemo, useState } from 'react';
import { AlertTriangle, KeyRound, Layers, ScrollText } from 'lucide-react';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import {
  ADDRESS_FORMAT_LABELS,
  ADDRESS_FORMAT_TYPES,
  buildAddressFormatBreakdown,
  type AddressFormatNetwork,
  type AddressFormatType,
} from './addressFormatModel';

const NETWORKS: { id: AddressFormatNetwork; label: string }[] = [
  { id: 'mainnet', label: 'Mainnet (bc)' },
  { id: 'testnet', label: 'Testnet (tb)' },
  { id: 'regtest', label: 'Regtest (bcrt)' },
];

const COMPARISON_ROWS: { type: AddressFormatType; encoding: string; payload: string; spk: string }[] = [
  { type: 'p2pkh', encoding: 'Base58Check', payload: '20 byte · HASH160(pubkey)', spk: '76a914…88ac' },
  { type: 'p2sh-nested', encoding: 'Base58Check', payload: '20 byte · HASH160(redeemScript)', spk: 'a914…87' },
  { type: 'p2wpkh', encoding: 'Bech32 · witness v0', payload: '20 byte · HASH160(pubkey)', spk: '0014…' },
  { type: 'p2wsh', encoding: 'Bech32 · witness v0', payload: '32 byte · SHA-256(witnessScript)', spk: '0020…' },
  { type: 'p2tr', encoding: 'Bech32m · witness v1', payload: '32 byte · output key Q (x-only)', spk: '5120…' },
];

const SEGMENT_TONES = [
  'bg-amber-500',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-violet-500',
  'bg-rose-500',
];

export function AddressFormatVisualizer() {
  const [formatType, setFormatType] = useState<AddressFormatType>('p2wpkh');
  const [network, setNetwork] = useState<AddressFormatNetwork>('mainnet');

  const result = useMemo(
    () => buildAddressFormatBreakdown(formatType, network),
    [formatType, network]
  );

  const audioSteps = [
    {
      id: 'addrfmt-pilih',
      title: 'Langkah 1 · Satu Kunci, Lima Format Alamat',
      spokenText: `Kunci publik contoh yang sama menghasilkan lima alamat berbeda pada lima format. Sekarang Anda melihat format ${result.label} pada jaringan ${result.networkLabel}, dengan encoding ${result.encodingLabel}.`,
    },
    {
      id: 'addrfmt-bedah',
      title: 'Langkah 2 · Bedah Potongan-Potongannya',
      spokenText: result.valid
        ? `Alamat ${result.address} terdiri dari ${result.segments.length} potongan. Payload utamanya adalah ${result.payloadLabel}. Potongan checksum ${result.checksumText} menjaga agar salah ketik satu karakter saja membuat alamat ditolak.`
        : 'Diagram format tidak terbentuk karena kunci publik contoh tidak valid.',
    },
    {
      id: 'addrfmt-spk',
      title: 'Langkah 3 · scriptPubKey di Rantai (On-chain)',
      spokenText: result.valid
        ? `Di rantai, alamat ini tampil sebagai scriptPubKey ${result.scriptPubKeyHex}. ${result.scriptPubKeyExplanation}`
        : 'scriptPubKey tidak tersedia untuk diagram yang tidak valid.',
    },
  ];

  return (
    <section
      aria-label="Diagram format alamat per jenis"
      className="border-b border-line dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="min-w-0">
          <div className="text-xs font-medium text-brand-deep dark:text-amber-300">
            Simulasi Interaktif · Lanjutan
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-slate-100 sm:text-3xl">
            Diagram Format Alamat: Prefix, Payload, dan Checksum
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft dark:text-slate-400">
            Alamat bukan kunci — ia adalah{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">
              bungkus ter-encoding atas sidik jari atau komitmen
            </strong>{' '}
            beserta versi dan checksum. Pilih jenis alamat dan jaringan, lalu bedah potongan
            penyusunnya dari kunci publik contoh yang sama, dan lihat scriptPubKey yang benar-benar
            ditulis ke rantai untuk alamat tersebut.
          </p>
        </div>

        <div className="mt-6">
          <SimulatorAudioGuide
            moduleLabel="Modul 03 · Diagram Format Alamat"
            steps={audioSteps}
            bitcoinComparison="Di Bitcoin Core format alamat ditentukan di src/key_io.cpp (EncodeBase58Check/EncodeBech32): Base58Check memakai version byte + payload 20 byte + checksum 4 byte pertama SHA-256 ganda, sedangkan alamat SegWit memakai HRP + witness version + witness program + checksum 6 karakter Bech32/Bech32m (BIP 173/350). Diagram di sini memakai fungsi encode yang sama dari src/crypto/address.ts atas kunci contoh G — bukan ilustrasi buatan."
          />
        </div>

        {/* Pilih jenis + jaringan */}
        <div className="mt-6 rounded-2xl border border-line dark:border-slate-800 bg-surface-soft dark:bg-slate-950 p-4 shadow-card sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
            <div className="min-w-0">
              <div
                role="group"
                aria-label="Jenis format alamat"
                className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-3 xl:grid-cols-5"
              >
                {ADDRESS_FORMAT_TYPES.map((t) => {
                  const active = t === formatType;
                  return (
                    <button
                      key={t}
                      type="button"
                      id={`addrfmt-type-${t}`}
                      aria-pressed={active}
                      onClick={() => setFormatType(t)}
                      className={`min-h-[42px] min-w-0 rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-brand bg-white shadow-card dark:bg-slate-900'
                          : 'border-line bg-white/60 hover:border-brand/60 dark:border-slate-700 dark:bg-slate-900/60'
                      }`}
                    >
                      <span className="block text-xs font-bold leading-tight text-ink dark:text-slate-100">
                        {ADDRESS_FORMAT_LABELS[t]}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-tight text-ink-soft dark:text-slate-400">
                        {COMPARISON_ROWS.find((r) => r.type === t)?.encoding}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="min-w-0">
              <div
                role="group"
                aria-label="Jaringan"
                className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
              >
                {NETWORKS.map((n) => {
                  const active = n.id === network;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      id={`addrfmt-network-${n.id}`}
                      aria-pressed={active}
                      onClick={() => setNetwork(n.id)}
                      className={`min-h-[36px] min-w-0 flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold leading-tight transition lg:flex-none ${
                        active
                          ? 'bg-brand text-white'
                          : 'text-ink-soft hover:text-ink dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {n.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {!result.valid ? (
          <p className="mt-6 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> {result.error}
          </p>
        ) : (
          <>
            {/* Alamat + bar potongan */}
            <div className="mt-6 min-w-0 rounded-2xl border border-navy-panel bg-navy-panel p-4 shadow-card sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                  {result.label} · {result.networkLabel} · {result.encodingLabel}
                </span>
              </div>
              <div className="mt-2 min-w-0 break-all font-mono text-base font-bold leading-relaxed text-slate-100 sm:text-lg">
                {result.address}
              </div>

              <div className="mt-4 flex h-7 w-full min-w-0 overflow-hidden rounded-lg" aria-hidden="true">
                {result.segments.map((seg, i) => (
                  <div
                    key={seg.key}
                    className={`min-w-0 ${SEGMENT_TONES[i % SEGMENT_TONES.length]}`}
                    style={{ flexGrow: Math.max(seg.weight, 0.5), flexBasis: 0 }}
                    title={`${seg.label}: ${seg.text}`}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {formatType === 'p2pkh' || formatType === 'p2sh-nested'
                  ? 'Bar proporsional terhadap jumlah byte sebelum encoding Base58 (versi 1B · payload 20B · checksum 4B = 25 byte). Detail tiap potongan ada pada kartu di bawah.'
                  : 'Bar proporsional terhadap panjang teks alamat (HRP · pemisah · versi · data witness program · checksum).'}
              </p>
            </div>

            {/* Kartu potongan */}
            <div className="mt-4 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-5">
              {result.segments.map((seg, i) => (
                <div
                  key={seg.key}
                  className="min-w-0 rounded-2xl border border-line bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-950 sm:p-4"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-sm ${SEGMENT_TONES[i % SEGMENT_TONES.length]}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 text-[11px] font-bold leading-tight text-ink dark:text-slate-100">
                      {seg.label}
                    </span>
                  </div>
                  <div className="mt-2 min-w-0 break-all font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {seg.text}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft dark:text-slate-400">
                    {seg.description}
                  </p>
                </div>
              ))}
            </div>

            {/* scriptPubKey */}
            <div className="mt-6 min-w-0 rounded-2xl border border-line bg-surface-soft p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
              <div className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
                <h3 className="text-sm font-bold text-ink dark:text-slate-100">
                  scriptPubKey di Rantai untuk Alamat Ini
                </h3>
              </div>
              <div className="mt-3 min-w-0 break-all rounded-lg bg-navy-panel px-3 py-2 font-mono text-xs leading-relaxed text-amber-200 sm:text-sm">
                {result.scriptPubKeyHex}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {result.scriptPubKeySegments.map((s, i) => (
                  <span
                    key={`${s.label}-${i}`}
                    className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-line bg-white px-2 py-1 text-[10px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span className="min-w-0 break-all font-mono font-semibold">{s.hex}</span>
                    <span className="shrink-0 text-ink-soft dark:text-slate-400">{s.label}</span>
                  </span>
                ))}
              </div>
              <p className="mt-3 max-w-3xl text-xs leading-relaxed text-ink-soft dark:text-slate-400">
                {result.scriptPubKeyExplanation}
              </p>
            </div>

            <p aria-live="polite" className="mt-4 min-w-0 rounded-xl border border-line bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <strong className="font-semibold text-ink dark:text-slate-100">
                Payload: {result.payloadLabel}.
              </strong>{' '}
              {result.note}
            </p>

            <details className="mt-4 rounded-2xl border border-line bg-white dark:border-slate-800 dark:bg-slate-950 shadow-card">
              <summary className="flex min-h-[42px] cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold text-ink dark:text-slate-100">
                <KeyRound className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
                Detail teknis derivasi
              </summary>
              <div className="space-y-2 px-4 pb-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <p className="min-w-0">
                  <span className="font-semibold text-ink dark:text-slate-100">
                    {result.sourceLabel}:
                  </span>{' '}
                  <span className="break-all font-mono">{result.sourceHex}</span>
                </p>
                <p>
                  <span className="font-semibold text-ink dark:text-slate-100">Versi:</span>{' '}
                  {result.versionInfo}
                </p>
                <p className="min-w-0">
                  <span className="font-semibold text-ink dark:text-slate-100">Checksum:</span>{' '}
                  <span className="break-all font-mono">{result.checksumText}</span> —{' '}
                  {result.checksumDescription}
                </p>
                {result.encodedBytesHex && (
                  <p className="min-w-0">
                    <span className="font-semibold text-ink dark:text-slate-100">
                      25 byte sebelum Base58:
                    </span>{' '}
                    <span className="break-all font-mono">{result.encodedBytesHex}</span>
                  </p>
                )}
              </div>
            </details>

            {/* Tabel perbandingan kelima format */}
            <div className="mt-6 min-w-0 overflow-x-auto rounded-2xl border border-line shadow-card">
              <table className="w-full min-w-[560px] border-collapse bg-white text-left text-xs dark:bg-slate-950">
                <caption className="sr-only">Perbandingan kelima format alamat</caption>
                <thead>
                  <tr className="border-b border-line bg-surface-soft dark:border-slate-800 dark:bg-slate-900">
                    <th scope="col" className="px-3 py-2 font-bold text-ink dark:text-slate-100">Format</th>
                    <th scope="col" className="px-3 py-2 font-bold text-ink dark:text-slate-100">Encoding</th>
                    <th scope="col" className="px-3 py-2 font-bold text-ink dark:text-slate-100">Payload / program</th>
                    <th scope="col" className="px-3 py-2 font-bold text-ink dark:text-slate-100">Pola scriptPubKey</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.type}
                      className={`border-b border-line last:border-0 dark:border-slate-800 ${
                        row.type === formatType ? 'bg-brand-soft dark:bg-amber-950/30' : ''
                      }`}
                    >
                      <th scope="row" className="px-3 py-2 font-semibold text-ink dark:text-slate-100">
                        {ADDRESS_FORMAT_LABELS[row.type]}
                      </th>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.encoding}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.payload}</td>
                      <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300">{row.spk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-soft dark:text-slate-400">
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Baris yang disorot adalah format yang sedang ditampilkan di atas.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
