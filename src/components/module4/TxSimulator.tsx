import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Layers,
} from 'lucide-react';
import {
  buildPracticeTransaction,
  formatSatoshisToBtc,
  parseRawTransaction,
  TxSpanSection,
  writeCompactSize,
  writeUint64LE,
} from '../../crypto/tx';
import { bytesToHex } from '../../crypto/hash';
import {
  MODULE4_PRACTICE_UTXOS,
  MODULE4_RAW_PRESETS,
  RawTxPreset,
} from '../../data/module4Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { UtxoFlowAnimation } from './UtxoFlowAnimation';

type M4Tab = 'dissector' | 'utxo-builder' | 'animation' | 'encoding';

const SECTION_STYLE: Record<TxSpanSection, { chip: string; active: string; label: string }> = {
  header: {
    chip: 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100',
    active: 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white',
    label: 'Version',
  },
  'witness-flag': {
    chip: 'border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/35 text-sky-900 dark:text-sky-200',
    active: 'border-sky-700 bg-sky-700 text-white',
    label: 'SegWit Flag',
  },
  vin: {
    chip: 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100',
    active: 'border-amber-700 bg-amber-700 text-white',
    label: 'Input (vin)',
  },
  vout: {
    chip: 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100',
    active: 'border-emerald-700 bg-emerald-700 text-white',
    label: 'Output (vout)',
  },
  witness: {
    chip: 'border-indigo-300 bg-indigo-50 dark:bg-indigo-950/35 text-indigo-950',
    active: 'border-indigo-700 bg-indigo-700 text-white',
    label: 'Witness',
  },
  locktime: {
    chip: 'border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100',
    active: 'border-slate-800 bg-slate-800 text-white',
    label: 'LockTime',
  },
};

export function TxSimulator() {
  const [activeTab, setActiveTab] = useState<M4Tab>('dissector');

  // Dissector state
  const [activePresetId, setActivePresetId] = useState<string>(MODULE4_RAW_PRESETS[0].id);
  const [rawHexInput, setRawHexInput] = useState<string>(MODULE4_RAW_PRESETS[0].rawHex);
  const [selectedSpanId, setSelectedSpanId] = useState<string>('version');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // UTXO Builder state
  const [selectedUtxoIds, setSelectedUtxoIds] = useState<string[]>(['utxo-1']);
  const [recipientAddress, setRecipientAddress] = useState<string>(
    'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5'
  );
  const [sendSatStr, setSendSatStr] = useState<string>('15000000');
  const [feeSatStr, setFeeSatStr] = useState<string>('1500');
  const [enableRbf, setEnableRbf] = useState<boolean>(true);
  const [includeWitness, setIncludeWitness] = useState<boolean>(true);
  const [lastKnownInputSat, setLastKnownInputSat] = useState<bigint | null>(50_000_000n);

  // Little-Endian & CompactSize mini-lab state
  const [demoSatStr, setDemoSatStr] = useState<string>('5000000000');
  const [demoCountStr, setDemoCountStr] = useState<string>('300');

  const parsed = useMemo(() => parseRawTransaction(rawHexInput), [rawHexInput]);

  const matchedPreset = useMemo(() => {
    const clean = rawHexInput.replace(/\s+/g, '').toLowerCase();
    return MODULE4_RAW_PRESETS.find((p) => p.rawHex === clean) ?? null;
  }, [rawHexInput]);

  const activeSpan = useMemo(() => {
    if (!parsed.valid || parsed.spans.length === 0) return null;
    return parsed.spans.find((s) => s.id === selectedSpanId) ?? parsed.spans[0];
  }, [parsed, selectedSpanId]);

  const builtTx = useMemo(() => {
    const utxos = MODULE4_PRACTICE_UTXOS.filter((u) => selectedUtxoIds.includes(u.id));
    let sendSat = 0n;
    let feeSat = 0n;
    try {
      sendSat = sendSatStr.trim() ? BigInt(sendSatStr.trim()) : 0n;
      feeSat = feeSatStr.trim() ? BigInt(feeSatStr.trim()) : 0n;
    } catch {
      return {
        valid: false,
        error: 'Masukkan angka satoshi bulat tanpa koma/titik.',
        totalInputSat: utxos.reduce((a, b) => a + b.amountSat, 0n),
        changeSat: 0n,
      };
    }
    return buildPracticeTransaction({
      selectedUtxos: utxos,
      recipientAddress,
      sendSat,
      feeSat,
      changeAddress: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
      version: 2,
      locktime: 0,
      enableRbf,
      includeSampleWitness: includeWitness,
    });
  }, [selectedUtxoIds, recipientAddress, sendSatStr, feeSatStr, enableRbf, includeWitness]);

  const encodingDemo = useMemo(() => {
    let satBig = 0n;
    try {
      satBig = demoSatStr.trim() ? BigInt(demoSatStr.trim()) : 0n;
      if (satBig < 0n) satBig = 0n;
    } catch {
      satBig = 0n;
    }
    const leBytes = writeUint64LE(satBig);
    const beHex = satBig.toString(16).padStart(16, '0');

    let countNum = Number.parseInt(demoCountStr.trim() || '0', 10);
    if (!Number.isFinite(countNum) || countNum < 0) countNum = 0;
    if (countNum > 0xffffffff) countNum = 0xffffffff;
    const csBytes = writeCompactSize(countNum);

    return {
      satBig,
      leHex: bytesToHex(leBytes),
      beHex,
      countNum,
      csHex: bytesToHex(csBytes),
      csLen: csBytes.length,
    };
  }, [demoSatStr, demoCountStr]);

  const handleSelectPreset = (preset: RawTxPreset) => {
    setActivePresetId(preset.id);
    setRawHexInput(preset.rawHex);
    setSelectedSpanId('version');
    setLastKnownInputSat(preset.id === 'segwit-sample' ? 50_000_000n : null);
  };

  const handleToggleUtxo = (id: string) => {
    setSelectedUtxoIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLoadBuiltIntoDissector = () => {
    if (!builtTx.valid || !builtTx.parsed) return;
    setActivePresetId('custom-built');
    setRawHexInput(builtTx.parsed.rawHex);
    setSelectedSpanId('version');
    setLastKnownInputSat(builtTx.totalInputSat);
    setActiveTab('dissector');
  };

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-8 sm:px-6 sm:py-12">
        <div>
          <div className="text-xs font-medium text-amber-800 dark:text-amber-300">03. Simulasi Interaktif</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Bedah Byte Transaksi Mentah &amp; Simulasi Belanja UTXO
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Klik setiap potongan byte pada transaksi untuk melihat artinya (preset Genesis dan BIP 143 adalah data jaringan/vektor uji; preset lain dibangun oleh simulator), rakit
            sendiri transaksi UTXO dengan kembalian dan fee, atau putar animasi alur matematikanya.
          </p>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 04 · Transaksi & Model UTXO"
          steps={
            activeTab === 'utxo-builder'
              ? [
                  {
                    id: 'm4-utxo-in',
                    title: 'Langkah 1 · Menghabiskan UTXO Lama Secara Utuh',
                    spokenText: `Anda memilih ${selectedUtxoIds.length} koin UTXO sebagai masukan transaksi. Di Bitcoin, koin tidak bisa dipotong separuh, jadi seluruh nilai input harus dimasukkan penuh ke transaksi.`,
                  },
                  {
                    id: 'm4-utxo-out',
                    title: 'Langkah 2 · Mencetak Output Tujuan & Kembalian',
                    spokenText:
                      builtTx.valid && builtTx.parsed
                        ? `Transaksi mencetak output tujuan sebesar ${sendSatStr} satoshi, lalu mengembalikan sisa ${builtTx.changeSat.toString()} satoshi ke alamat kembalian milik Anda sendiri.`
                        : 'Pastikan total kirim ditambah biaya penambang tidak melebihi jumlah UTXO yang Anda pilih.',
                  },
                  {
                    id: 'm4-utxo-fee',
                    title: 'Langkah 3 · Selisih Input dan Output Menjadi Fee Penambang',
                    spokenText: `Tidak ada kolom khusus untuk fee. Penambang otomatis mengambil selisih antara total input dikurangi total output, yaitu sebesar ${feeSatStr} satoshi, dan koin lama dihapus dari daftar UTXO aktif node.`,
                  },
                ]
              : [
                  {
                    id: 'm4-raw-header',
                    title: 'Langkah 1 · Membaca Header & Penanda SegWit',
                    spokenText: parsed.valid
                      ? `Transaksi mentah ini berukuran ${parsed.totalBytes} byte${parsed.isSegwit ? ' dan memakai format SegWit karena ditemukan penanda 00 01 setelah versi' : ' dalam format Legacy tanpa saksi terpisah'}.`
                      : 'Masukkan hex transaksi mentah yang sah agar struktur byte-nya dapat diurai.',
                  },
                  {
                    id: 'm4-raw-io',
                    title: 'Langkah 2 · Memetakan Daftar Input (vin) & Output (vout)',
                    spokenText: parsed.valid
                      ? `Di dalamnya terdapat ${parsed.inputs.length} input yang menunjuk TXID transaksi sebelumnya dalam urutan byte terbalik little-endian, serta ${parsed.outputs.length} output yang menyimpan nilai satoshi 64-bit dan skrip pengunci scriptPubKey.`
                      : 'Setiap transaksi memuat daftar input lama dan output baru beserta ukuran panjang variabel CompactSize.',
                  },
                  {
                    id: 'm4-raw-txid',
                    title: 'Langkah 3 · Menghitung TXID & Virtual Bytes',
                    spokenText: parsed.valid
                      ? `Dengan mem-hash byte dasar tanpa blok saksi sebanyak dua kali, node memperoleh TXID yang diawali ${parsed.txid.slice(0, 8)}, dengan bobot ${parsed.weightUnits} weight unit atau sekitar ${parsed.vBytes} virtual byte.`
                      : 'TXID selalu dihitung tanpa data witness, sehingga perubahan tanda tangan witness tidak mengubah TXID (menutup malleability TXID untuk input SegWit). Catatan: malleability scriptSig tetap ada pada input legacy non-SegWit.',
                  },
                ]
          }
          bitcoinComparison="Pembedah byte dan penyusun transaksi di sini membaca format biner wire format yang 100 persen identik dengan SerializeTransaction dan CTransaction di Bitcoin Core, termasuk transaksi Blok Genesis nomor nol. Penyesuaiannya hanya pada tab rakit UTXO: jika saksi latihan diaktifkan, byte tanda tangannya masih memakai kerangka contoh karena tanda tangan kriptografis baru dibedah di Modul 6."
        />

        {/* Focused Experiment Tabs */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-5 pt-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Pilih Mode Eksperimen Modul 4:
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => setActiveTab('dissector')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'dissector'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                1. Bedah Byte Transaksi Mentah
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('utxo-builder')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'utxo-builder'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                2. Rakit Transaksi UTXO &amp; Kembalian
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('animation')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'animation'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                3. Animasi Alur UTXO &amp; Wire Format
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('encoding')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'encoding'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                4. Uji Little-Endian &amp; CompactSize
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {/* TAB 1: RAW TX DISSECTOR */}
            {activeTab === 'dissector' && (
              <div className="space-y-6">
                {/* Presets */}
                <div className="flex flex-wrap gap-2">
                  {MODULE4_RAW_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`max-w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors whitespace-normal cursor-pointer sm:whitespace-nowrap ${
                        activePresetId === preset.id
                          ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Hex Input */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="raw-tx-hex-input"
                      className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Data Hex Transaksi Mentah (Raw Transaction Hex)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleCopy('rawHex', rawHexInput)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'rawHex' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'rawHex' ? 'Tersalin' : 'Salin Hex'}</span>
                    </button>
                  </div>
                  {matchedPreset && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{matchedPreset.shortDesc}</p>
                  )}
                  <textarea
                    id="raw-tx-hex-input"
                    rows={3}
                    value={rawHexInput}
                    onChange={(e) => {
                      setActivePresetId('custom');
                      setLastKnownInputSat(null);
                      setRawHexInput(e.target.value);
                    }}
                    spellCheck={false}
                    className="mt-2 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700/20"
                  />
                  {!parsed.valid && (
                    <div
                      role="alert"
                      className="mt-2 flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{parsed.error}</span>
                    </div>
                  )}
                  {matchedPreset && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {matchedPreset.explanation}
                    </p>
                  )}
                </div>

                {parsed.valid && (
                  <div className="space-y-6">
                    {/* Summary Bar */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Ukuran &amp; vBytes</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {parsed.totalBytes} B · {parsed.vBytes} vB
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          Weight: {parsed.weightUnits} WU
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Format &amp; Versi</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {parsed.isSegwit ? 'SegWit (BIP 144)' : 'Legacy / Non-SegWit'}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          nVersion: {parsed.version}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 sm:col-span-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span>TXID (Double SHA-256 Terbalik)</span>
                          <span className="font-mono text-emerald-800 dark:text-emerald-300 font-semibold">
                            {parsed.inputs.length} in → {parsed.outputs.length} out
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-slate-100 break-all">
                          {parsed.txid}
                        </div>
                        {parsed.isSegwit && (
                          <div className="mt-1 font-mono text-[10px] text-sky-900 dark:text-sky-200 break-all">
                            WTXID: {parsed.wtxid}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Interactive Color-Coded Byte Stream + Inspector */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                      <div className="min-w-0 lg:col-span-7 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Klik Potongan Byte untuk Melihat Terjemahannya:
                          </span>
                          <div className="flex flex-wrap gap-2 text-[10px] font-medium text-slate-600 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              Input
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              Output
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-indigo-500" />
                              Witness
                            </span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-wrap gap-1.5 leading-relaxed">
                          {parsed.spans.map((span) => {
                            const isSelected = activeSpan?.id === span.id;
                            const style = SECTION_STYLE[span.section];
                            return (
                              <button
                                key={span.id}
                                type="button"
                                onClick={() => setSelectedSpanId(span.id)}
                                title={`${span.label} (Byte ${span.startByte}–${span.endByte - 1})`}
                                className={`rounded border px-1.5 py-0.5 font-mono text-[11px] break-all text-left transition-colors cursor-pointer ${
                                  isSelected ? style.active : style.chip
                                }`}
                              >
                                {span.rawHex}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Active Span Detail Card + Field List */}
                      <div className="min-w-0 lg:col-span-5 space-y-3">
                        {activeSpan && (
                          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-amber-950 dark:text-amber-100">
                                {activeSpan.label}
                              </span>
                              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                Byte {activeSpan.startByte}–{activeSpan.endByte - 1} (
                                {activeSpan.endByte - activeSpan.startByte} B)
                              </span>
                            </div>
                            <div className="rounded-lg border border-amber-200/80 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-all">
                              {activeSpan.decodedValue}
                            </div>
                            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                              {activeSpan.explanation}
                            </p>
                          </div>
                        )}

                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-h-[240px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                          {parsed.spans.map((span) => {
                            const isSelected = activeSpan?.id === span.id;
                            return (
                              <button
                                key={span.id}
                                type="button"
                                onClick={() => setSelectedSpanId(span.id)}
                                className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  isSelected ? 'bg-amber-50 dark:bg-amber-950/35 font-semibold text-amber-950 dark:text-amber-100' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <span className="truncate">{span.label}</span>
                                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                  {span.endByte - span.startByte} B
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: INTERACTIVE UTXO SPEND BUILDER */}
            {activeTab === 'utxo-builder' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: UTXO Selector */}
                  <div className="min-w-0 lg:col-span-6 space-y-3">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      1. Pilih Lembar UTXO Latihan di Wallet Anda
                    </div>
                    <div className="space-y-2.5">
                      {MODULE4_PRACTICE_UTXOS.map((utxo) => {
                        const checked = selectedUtxoIds.includes(utxo.id);
                        return (
                          <button
                            key={utxo.id}
                            type="button"
                            onClick={() => handleToggleUtxo(utxo.id)}
                            className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                              checked
                                ? 'border-amber-700 bg-amber-50/60 dark:bg-amber-950/35'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{utxo.label}</span>
                              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                {utxo.type}
                              </span>
                            </div>
                            <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                              Outpoint: {utxo.txid.slice(0, 18)}... : {utxo.vout} ·{' '}
                              <span className="text-slate-800 dark:text-slate-200 font-semibold">
                                {utxo.amountSat.toLocaleString('id-ID')} sat
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700 dark:text-slate-300">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeWitness}
                          onChange={(e) => setIncludeWitness(e.target.checked)}
                          className="accent-amber-700"
                        />
                        <span>Sertakan Witness / ScriptSig Latihan</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enableRbf}
                          onChange={(e) => setEnableRbf(e.target.checked)}
                          className="accent-amber-700"
                        />
                        <span>Aktifkan RBF (nSequence 0xfffffffd)</span>
                      </label>
                    </div>
                  </div>

                  {/* Right: Payment Parameters */}
                  <div className="min-w-0 lg:col-span-6 space-y-4">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      2. Tentukan Tujuan Pembayaran &amp; Biaya Penambang
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="utxo-recip-addr" className="font-medium text-slate-700 dark:text-slate-300">
                          Alamat Tujuan (Output #0)
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setRecipientAddress(
                                'bc1p2wsldez5mud2yam29q22wgfh9439spgduvct83k3pm50fcxa5dps59h4z5'
                              )
                            }
                            className="text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                          >
                            Taproot
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRecipientAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4')
                            }
                            className="text-sky-800 dark:text-sky-300 hover:underline cursor-pointer"
                          >
                            SegWit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRecipientAddress('1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH')
                            }
                            className="text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                          >
                            Legacy
                          </button>
                        </div>
                      </div>
                      <input
                        id="utxo-recip-addr"
                        type="text"
                        value={recipientAddress}
                        onChange={(e) => setRecipientAddress(e.target.value)}
                        spellCheck={false}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="utxo-send-sat"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Jumlah Kirim (Satoshi)
                        </label>
                        <input
                          id="utxo-send-sat"
                          type="number"
                          min={546}
                          step={10000}
                          value={sendSatStr}
                          onChange={(e) => setSendSatStr(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="utxo-fee-sat"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Fee Penambang (Satoshi)
                        </label>
                        <input
                          id="utxo-fee-sat"
                          type="number"
                          min={0}
                          step={100}
                          value={feeSatStr}
                          onChange={(e) => setFeeSatStr(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Conservation Readout */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Total Input Dipilih:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {builtTx.totalInputSat.toLocaleString('id-ID')} sat (
                          {formatSatoshisToBtc(builtTx.totalInputSat)})
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Kembalian (Output #1 ke Anda):</span>
                        <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                          {builtTx.valid
                            ? builtTx.changeSat >= 546n
                              ? `${builtTx.changeSat.toLocaleString('id-ID')} sat (${formatSatoshisToBtc(builtTx.changeSat)})`
                              : `${builtTx.changeSat} sat (< 546 dust → digabung ke fee)`
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {!builtTx.valid && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 px-4 py-3 flex items-center gap-2 text-xs font-medium text-red-800 dark:text-red-300"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{builtTx.error}</span>
                  </div>
                )}

                {builtTx.valid && builtTx.parsed && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30 p-5 space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950 dark:text-emerald-100">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        <span>
                          Transaksi Berhasil Disusun ({builtTx.parsed.inputs.length} input →{' '}
                          {builtTx.parsed.outputs.length} output · {builtTx.parsed.totalBytes} byte ·{' '}
                          {builtTx.parsed.vBytes} vBytes)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleLoadBuiltIntoDissector}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0 self-start cursor-pointer"
                      >
                        <span>Bedah Byte Hasil Rakitan Ini</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-3 font-mono text-[11px] break-all text-slate-800 dark:text-slate-200">
                      {builtTx.parsed.rawHex}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: UTXO & WIRE ANIMATION */}
            {activeTab === 'animation' && parsed.valid && (
              <UtxoFlowAnimation parsed={parsed} knownTotalInputSat={lastKnownInputSat} />
            )}
            {activeTab === 'animation' && !parsed.valid && (
              <div className="text-xs text-red-700 dark:text-red-400">
                Masukkan data transaksi hex yang valid di Tab 1 untuk memutar animasi.
              </div>
            )}

            {/* TAB 4: LITTLE-ENDIAN & COMPACTSIZE LAB */}
            {activeTab === 'encoding' && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Layers className="h-4 w-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
                    <span>Konverter Nilai Satoshi → 8 Byte Little-Endian</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Coba masukkan nilai satoshi (misal <code className="font-mono">5000000000</code>{' '}
                    untuk 50 BTC Blok Genesis) untuk melihat bagaimana urutannya dibalik per byte.
                  </p>
                  <input
                    type="number"
                    aria-label="Nilai satoshi untuk konversi Little-Endian"
                    value={demoSatStr}
                    onChange={(e) => setDemoSatStr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="space-y-2 text-xs font-mono">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Angka Manusia (Big-Endian 64-bit) · {formatSatoshisToBtc(encodingDemo.satBig)}
                      </div>
                      <div className="mt-1 font-bold text-slate-800 dark:text-slate-200">{encodingDemo.beHex}</div>
                    </div>
                    <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 p-3">
                      <div className="text-[10px] text-amber-900 dark:text-amber-200">
                        Ditulis di Byte Transaksi (Little-Endian · Terbalik per 2 huruf hex)
                      </div>
                      <div className="mt-1 font-bold text-amber-950 dark:text-amber-100">{encodingDemo.leHex}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Konverter Jumlah Item → CompactSize (VarInt)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Bandingkan bagaimana angka di bawah 253 cukup 1 byte, sedangkan 253–65.535
                    memakai penanda <code className="font-mono">0xfd</code> + 2 byte Little-Endian.
                  </p>
                  <input
                    type="number"
                    min={0}
                    max={100000000}
                    aria-label="Jumlah angka untuk konversi CompactSize"
                    value={demoCountStr}
                    onChange={(e) => setDemoCountStr(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 p-3 space-y-1.5 text-xs font-mono">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Hasil CompactSize ({encodingDemo.csLen} byte)
                    </div>
                    <div className="text-base font-bold text-emerald-900 dark:text-emerald-200">{encodingDemo.csHex}</div>
                    <div className="text-[11px] font-sans text-slate-600 dark:text-slate-400">
                      {encodingDemo.countNum < 0xfd
                        ? 'Nilai < 253: langsung ditulis 1 byte tanpa awalan.'
                        : encodingDemo.countNum <= 0xffff
                          ? 'Nilai 253–65.535: diawali byte 0xfd diikuti 2 byte uint16 Little-Endian.'
                          : 'Nilai > 65.535: diawali byte 0xfe diikuti 4 byte uint32 Little-Endian.'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <a
          href="#kalkulator"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition hover:bg-amber-100 dark:hover:bg-amber-950/60"
        >
          Buka lembar hitung: fee, dust, dan kembalian →
        </a>
      </div>
    </section>
  );
}
