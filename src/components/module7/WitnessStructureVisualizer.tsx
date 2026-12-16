import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, Layers, ShieldCheck, XCircle } from 'lucide-react';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import type { TxSpanSection } from '../../crypto/tx';
import type { WitnessMode } from '../../crypto/segwitTaproot';
import {
  buildWitnessStructurePreview,
  WITNESS_STRUCTURE_MODES,
  WITNESS_DEFAULT_SCRIPTS,
} from './witnessStructureModel';

const SECTION_BAR_CLASS: Record<TxSpanSection, string> = {
  header: 'bg-slate-400',
  'witness-flag': 'bg-amber-300',
  vin: 'bg-sky-400',
  vout: 'bg-emerald-400',
  witness: 'bg-brand',
  locktime: 'bg-slate-500',
};

const SECTION_LABEL: Record<TxSpanSection, string> = {
  header: 'Versi',
  'witness-flag': 'Marker/Flag',
  vin: 'Input',
  vout: 'Output',
  witness: 'Witness',
  locktime: 'Locktime',
};

function shortHash(hex: string, head = 12, tail = 8): string {
  if (hex.length <= head + tail + 3) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

const VERIFY_STEPS: Record<WitnessMode, string[]> = {
  'p2tr-key': [
    'Hitung ulang output key Q dari internal key dan root MAST yang ter-commit.',
    'Verifikasi tanda tangan Schnorr BIP 340 terhadap sighash BIP 341 — tanpa membuka script apa pun.',
    'Tak ada leaf yang terungkap: dari luar, spend ini tampak seperti single-sig biasa.',
  ],
  'p2tr-script': [
    'Hash script terpilih dengan tagged hash TapLeaf (0xc0 ‖ compactSize ‖ script).',
    'Lipat hash itu dengan node-node jalur pada control block memakai TapBranch terurut hingga root.',
    'Hitung ulang Q dari internal key + root; cocokkan x-only dan bit paritasnya dengan output.',
    'Kunci script-path terpenuhi: eksekusi script leaf dengan stack awal dari item witness (skrip dieksekusi simulator Modul 5).',
  ],
  p2wpkh: [
    'Hash kunci publik witness dengan HASH160; harus sama dengan program 20 byte pada output.',
    'Verifikasi tanda tangan ECDSA DER terhadap sighash BIP 143.',
  ],
  legacy: [
    'Hash kunci publik di dalam scriptSig; harus sama dengan hash pada scriptPubKey P2PKH.',
    'Verifikasi tanda tangan ECDSA — tetapi scriptSig ikut di-hash ke TXID, sehingga rawan malleability.',
  ],
};

export function WitnessStructureVisualizer() {
  const [mode, setMode] = useState<WitnessMode>('p2tr-script');
  const [chosenLeafIndex, setChosenLeafIndex] = useState(0);
  const [showVerifySteps, setShowVerifySteps] = useState(false);

  const preview = useMemo(
    () => buildWitnessStructurePreview(mode, chosenLeafIndex, WITNESS_DEFAULT_SCRIPTS),
    [mode, chosenLeafIndex]
  );

  const activeMode = WITNESS_STRUCTURE_MODES.find((m) => m.id === mode)!;
  const totalBytes = preview.tx.totalBytes;

  const audioSteps = [
    {
      id: 'witstruct-mode',
      title: 'Langkah 1 · Bentuk Witness',
      spokenText: preview.valid
        ? `Mode ${activeMode.label}: witness berisi ${preview.witnessItems.length} item dengan ukuran ${preview.witnessItems
            .map((i) => `${i.byteLength} byte`)
            .join(', ') || 'kosong'}. ${activeMode.description}`
        : 'Periksa kembali pilihan mode.',
    },
    {
      id: 'witstruct-txid',
      title: 'Langkah 2 · TXID Tetap, WTXID Berubah',
      spokenText:
        mode === 'legacy'
          ? 'Pada legacy tidak ada witness terpisah, jadi TXID dan WTXID identik — tanda tangan ikut ter-hash.'
          : 'Ketiga mode SegWit berbagi byte dasar yang sama, jadi TXID-nya identik; yang membedakan adalah WTXID karena witness ikut di-hash di sana.',
    },
    {
      id: 'witstruct-path',
      title: 'Langkah 3 · Jalur Belanja',
      spokenText:
        mode === 'p2tr-script'
          ? `Script-path membuka Leaf #${preview.chosenLeafIndex + 1} dari ${preview.leafCount} leaf. Control block ${
              preview.controlBlockValid ? 'terverifikasi valid' : 'tidak valid'
            } melipat leaf menuju root MAST yang sama, sehingga alamat output tidak berubah leaf mana pun yang dipilih.`
          : mode === 'p2tr-key'
            ? 'Key-path tidak membuka leaf mana pun: satu tanda tangan Schnorr terhadap kunci output Q sudah cukup.'
            : 'Bandingkan isi witness pada tabel: jumlah item dan byte witness menentukan vByte transaksi.',
    },
  ];

  return (
    <section
      aria-label="Struktur witness dan dua jalur belanja Taproot"
      className="border-b border-line bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="min-w-0">
          <div className="text-xs font-medium text-brand-deep dark:text-amber-300">
            Simulasi Interaktif · Lanjutan
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-slate-100 sm:text-3xl">
            Struktur Witness: Dua Jalur Belanja Output Taproot yang Sama
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft dark:text-slate-400">
            <strong className="font-semibold text-ink dark:text-slate-100">Apa</strong> — witness
            adalah stack item di akhir serialisasi SegWit, di luar byte yang di-hash ke TXID.{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">Mengapa</strong> —
            memisahkannya menutup malleability dan memberi diskon berat.{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">Bagaimana</strong> —
            pada contoh ini output Taproot yang sama (kunci Q yang sama) bisa dibelanjakan lewat{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">key-path</strong> (satu
            tanda tangan) atau{' '}
            <strong className="font-semibold text-ink dark:text-slate-100">script-path</strong>{' '}
            (membuka satu leaf MAST + control block). Semua ukuran dihitung dari transaksi yang
            dirakit dan diparsing ulang oleh builder simulator.
          </p>
        </div>

        <div className="mt-6">
          <SimulatorAudioGuide
            moduleLabel="Modul 07 · Struktur Witness & Jalur Taproot"
            steps={audioSteps}
            bitcoinComparison="Di Bitcoin Core, transaksi contoh ini dirakit sebagai serialisasi BIP 141/341 yang sama: marker 0x00 dan flag 0x01, lalu per input sebuah stack witness; TXID dihitung dari serialisasi tanpa marker/flag/witness, WTXID dari semuanya. Pada script-path, daun TapLeaf yang dibuka di-hash ulang dan dilipat dengan TapBranch terurut memakai node jalur di control block untuk membuktikan keanggotaannya pada root MAST. Strukturnya nyata dari buildComparisonTransaction; byte tanda tangannya contoh berlabel DEMO, bukan Schnorr valid."
          />
        </div>

        {/* Pemilih mode & leaf */}
        <div className="mt-6 rounded-2xl border border-line bg-surface-soft p-4 shadow-card dark:border-slate-800 dark:bg-slate-950 sm:p-5">
          <div className="text-sm font-semibold text-ink dark:text-slate-100">
            Pilih Bentuk Transaksi
          </div>
          <div
            className="mt-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Bentuk transaksi"
          >
            {WITNESS_STRUCTURE_MODES.map((m) => {
              const isActive = m.id === mode;
              return (
                <button
                  key={m.id}
                  id={`witstruct-mode-${m.id}`}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setMode(m.id)}
                  className={`min-h-[42px] min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:flex-none sm:px-4 ${
                    isActive
                      ? 'border-brand bg-brand text-white shadow-card'
                      : 'border-line bg-white text-ink hover:bg-brand-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
            {activeMode.description}
          </p>

          {mode === 'p2tr-script' && (
            <div className="mt-4">
              <div className="text-xs font-medium text-ink-soft dark:text-slate-300">
                Leaf yang dibuka pada spend ini
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Leaf terpilih">
                {WITNESS_DEFAULT_SCRIPTS.map((script, i) => {
                  const isActive = preview.chosenLeafIndex === i;
                  return (
                    <button
                      key={script}
                      id={`witstruct-leaf-${i}`}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setChosenLeafIndex(i)}
                      className={`min-h-[42px] min-w-0 rounded-xl border px-3 py-2 font-mono text-[11px] transition-colors sm:px-4 ${
                        isActive
                          ? 'border-brand-deep bg-brand-soft text-brand-deep dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-200'
                          : 'border-line bg-white text-ink-soft hover:bg-brand-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      Leaf #{i + 1} · {shortHash(script, 10, 6)}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-ink-soft dark:text-slate-400">
                Mengganti leaf mengubah script dan control block pada witness, tetapi alamat
                output tetap sama karena root MAST dan internal key yang sama.
              </p>
            </div>
          )}
        </div>

        {!preview.valid ? (
          <div className="mt-6 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
            {preview.error}
          </div>
        ) : (
          <>
            {/* Layout serialisasi */}
            <div className="mt-6 min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink dark:text-slate-100">
                <Layers className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
                Peta Layout Serialisasi ({totalBytes} byte)
              </div>
              <div className="mt-2.5 flex h-12 w-full overflow-hidden rounded-xl border border-line dark:border-slate-700" aria-hidden="true">
                {preview.spans.map((span) => {
                  const len = span.endByte - span.startByte;
                  const pct = totalBytes > 0 ? (len / totalBytes) * 100 : 0;
                  return (
                    <div
                      key={span.id}
                      className={`flex min-w-0 items-center justify-center overflow-hidden ${SECTION_BAR_CLASS[span.section]}`}
                      style={{ width: `${pct}%` }}
                      title={`${span.label}: byte ${span.startByte}–${span.endByte - 1} (${len} byte)`}
                    >
                      {pct >= 11 && (
                        <span className="truncate px-1 text-[10px] font-semibold text-slate-950/80">
                          {SECTION_LABEL[span.section]} {len}B
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px] leading-relaxed text-ink-soft dark:text-slate-400 sm:grid-cols-2">
                {preview.spans.map((span) => (
                  <li key={span.id} className="min-w-0 break-words">
                    <span className="font-semibold text-ink dark:text-slate-200">{span.label}</span>{' '}
                    · byte {span.startByte}–{span.endByte - 1} ({span.endByte - span.startByte} B) ·{' '}
                    {span.decodedValue}
                  </li>
                ))}
              </ul>
            </div>

            {/* Stack witness */}
            <div className="mt-6 min-w-0">
              <div className="text-sm font-semibold text-ink dark:text-slate-100">
                {mode === 'legacy' ? 'Isi scriptSig (bukan witness)' : 'Isi Stack Witness'}
                {preview.witnessItems.length > 1 && (
                  <span className="ml-2 text-xs font-normal text-ink-soft dark:text-slate-400">
                    item terakhir di puncak stack
                  </span>
                )}
              </div>
              {mode === 'legacy' && preview.scriptSigHex ? (
                <div className="mt-2.5 rounded-xl border border-line bg-surface-soft p-4 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink dark:text-slate-100">
                      scriptSig 106 byte konten (107 byte di serialisasi input)
                    </span>
                    <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      = 1B opcode push + DER 71B + 1B push + pubkey 33B (+1B CompactSize)
                    </span>
                  </div>
                  <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-ink-soft dark:text-slate-300">
                    {preview.scriptSigHex}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
                    Karena berada di dalam byte yang di-hash, mengubah padding DER yang tetap sah
                    mengganti TXID — inilah malleability yang ditutup SegWit.
                  </p>
                </div>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {preview.witnessItems.map((item) => (
                    <div
                      key={item.index}
                      className="min-w-0 rounded-xl border border-line bg-surface-soft p-4 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">
                          #{item.index + 1}
                        </span>
                        <span className="min-w-0 text-xs font-semibold text-ink dark:text-slate-100">
                          {item.label}
                        </span>
                        <span className="ml-auto shrink-0 rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          {item.byteLength} byte
                        </span>
                      </div>
                      <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-ink-soft dark:text-slate-300">
                        {item.hex}
                      </p>
                      <p className="mt-2 text-[11px] leading-relaxed text-ink-soft dark:text-slate-400">
                        {item.note}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Control block */}
            {mode === 'p2tr-script' && (
              <div className="mt-6 min-w-0 rounded-2xl border border-line bg-surface-soft p-4 shadow-card dark:border-slate-800 dark:bg-slate-950 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm font-semibold text-ink dark:text-slate-100">
                    Bedah Control Block (65 byte)
                  </div>
                  {preview.controlBlockValid ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Terverifikasi valid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-800 dark:border-red-700 dark:bg-red-950/40 dark:text-red-200">
                      <XCircle className="h-3 w-3" aria-hidden="true" /> Tidak valid
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft dark:text-slate-400">
                  Verifikasi dihitung langsung dari BIP 341: TapLeaf terpilih dilipat dengan node
                  jalur memakai TapBranch terurut, lalu Q dihitung ulang dari internal key dan
                  dicocokkan dengan output key.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {preview.controlBlockParts.map((part) => (
                    <div
                      key={part.label}
                      className="min-w-0 max-w-full rounded-lg border border-line bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 sm:max-w-[320px]"
                    >
                      <div className="text-[11px] font-semibold text-ink dark:text-slate-100">
                        {part.label} · {part.byteLength}B
                      </div>
                      <div className="mt-0.5 break-all font-mono text-[10px] text-ink-soft dark:text-slate-300">
                        {shortHash(part.hex, 20, 12)}
                      </div>
                      <div className="mt-0.5 text-[10px] leading-relaxed text-ink-soft dark:text-slate-400">
                        {part.note}
                      </div>
                    </div>
                  ))}
                </div>
                {preview.paymentAddress && (
                  <p className="mt-3 break-all text-[11px] text-ink-soft dark:text-slate-400">
                    Alamat output (tetap untuk leaf mana pun):{' '}
                    <span className="font-mono text-ink dark:text-slate-200">
                      {preview.paymentAddress}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Pohon MAST */}
            {mode === 'p2tr-script' && preview.treeLevels.length > 0 && (
              <div className="mt-6 min-w-0">
                <div className="text-sm font-semibold text-ink dark:text-slate-100">
                  Pohon MAST — Jalur Leaf Terpilih
                </div>
                <div className="mt-2.5 space-y-2">
                  {preview.treeLevels.map((level, levelIdx) => (
                    <div key={levelIdx} className="flex flex-wrap items-center gap-2">
                      <span className="w-24 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-ink-soft dark:text-slate-400">
                        {levelIdx === 0 ? 'Root' : `Tinggi ${level[0].height}`}
                      </span>
                      {level.map((node) => (
                        <span
                          key={node.hashHex + node.label}
                          className={`min-w-0 max-w-full break-all rounded-lg border px-2.5 py-1.5 font-mono text-[10px] ${
                            node.onChosenPath
                              ? 'border-brand bg-brand-soft font-semibold text-brand-deep ring-1 ring-brand dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-200'
                              : 'border-line bg-white text-ink-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                          }`}
                          title={node.hashHex}
                        >
                          {node.label}: {shortHash(node.hashHex)}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-ink-soft dark:text-slate-400">
                  Node berbingkai amber adalah jalur dari leaf terpilih ke root. Leaf lain tidak
                  pernah terungkap dalam spend ini.
                </p>
              </div>
            )}

            {/* Langkah verifikasi */}
            <div className="mt-6 min-w-0">
              <button
                type="button"
                aria-expanded={showVerifySteps}
                onClick={() => setShowVerifySteps((v) => !v)}
                className="inline-flex min-h-[42px] min-w-0 items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-ink shadow-card transition-colors hover:bg-brand-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-300" aria-hidden="true" />
                <span className="text-left">Bagaimana node memverifikasi jalur ini?</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${showVerifySteps ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {showVerifySteps && (
                <ol className="mt-2.5 space-y-1.5 rounded-xl border border-line bg-surface-soft p-4 text-xs leading-relaxed text-ink-soft dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {VERIFY_STEPS[mode].map((step, i) => (
                    <li key={i} className="flex min-w-0 gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                        {i + 1}
                      </span>
                      <span className="min-w-0">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Tabel perbandingan */}
            <div className="mt-6 min-w-0 overflow-x-auto rounded-xl border border-line dark:border-slate-800">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface-soft text-ink-soft dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-3 py-2.5 font-semibold">Format</th>
                    <th className="px-3 py-2.5 font-semibold">Isi witness</th>
                    <th className="px-3 py-2.5 font-semibold">Byte witness</th>
                    <th className="px-3 py-2.5 font-semibold">vByte</th>
                    <th className="px-3 py-2.5 font-semibold">TXID = WTXID</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.comparison.map((row) => {
                    const isActive = row.mode === mode;
                    return (
                      <tr
                        key={row.mode}
                        className={
                          isActive
                            ? 'bg-brand-soft font-semibold text-ink dark:bg-amber-950/40 dark:text-amber-100'
                            : 'text-ink-soft dark:text-slate-400'
                        }
                      >
                        <td className="px-3 py-2">{row.label}</td>
                        <td className="px-3 py-2">
                          {row.witnessItemCount === 0 ? '— (scriptSig)' : `${row.witnessItemCount} item`}
                        </td>
                        <td className="px-3 py-2">{row.witnessBytes} B</td>
                        <td className="px-3 py-2">{row.vBytes}</td>
                        <td className="px-3 py-2">{row.txidEqualsWtxid ? 'Ya' : 'Tidak'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <details className="mt-4 min-w-0 rounded-xl border border-line bg-surface-soft p-4 dark:border-slate-800 dark:bg-slate-950">
              <summary className="min-h-[32px] cursor-pointer text-xs font-semibold text-ink dark:text-slate-100">
                Detail teknis transaksi contoh ini
              </summary>
              <dl className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink-soft dark:text-slate-400">
                <div className="min-w-0">
                  <dt className="font-semibold text-ink dark:text-slate-200">TXID (tanpa witness)</dt>
                  <dd className="break-all font-mono">{preview.tx.txid}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="font-semibold text-ink dark:text-slate-200">WTXID (dengan witness)</dt>
                  <dd className="break-all font-mono">{preview.tx.wtxid}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="font-semibold text-ink dark:text-slate-200">scriptPubKey output pertama</dt>
                  <dd className="break-all font-mono">{preview.tx.outputScriptHex}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="font-semibold text-ink dark:text-slate-200">Ukuran & berat</dt>
                  <dd>
                    total {preview.tx.totalBytes} byte · base {preview.tx.baseBytes} byte · witness{' '}
                    {preview.tx.witnessBytes} byte · {preview.tx.weightUnits} WU (
                    {preview.tx.vBytes} vByte)
                  </dd>
                </div>
              </dl>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
