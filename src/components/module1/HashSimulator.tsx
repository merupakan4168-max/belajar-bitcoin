import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import {
  bytesToHex,
  computeAvalancheDiff,
  formatWordHex,
  hash160,
  hexToBytes,
  sha256,
  sha256d,
  utf8ToBytes,
} from '../../crypto/hash';
import { MODULE1_PRESETS, TestVectorPreset } from '../../data/module1Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { HashFlowAnimation } from './HashFlowAnimation';
import { getSha256RoundDetails } from './sha256RoundDetails';

type ExperimentTab = 'animation' | 'avalanche' | 'real-data' | 'internals';

function makeQuickChange(mode: 'text' | 'hex', value: string): string {
  if (mode === 'text') {
    if (!value) return 'a';
    if (value.includes('1')) return value.replace('1', '2');
    const first = value[0];
    const toggled =
      first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase();
    return (toggled !== first ? toggled : first === 'a' ? 'b' : 'a') + value.slice(1);
  }
  const clean = value.replace(/\s+/g, '');
  if (!clean) return '01';
  const lastByte = parseInt(clean.slice(-2), 16);
  if (Number.isNaN(lastByte)) return clean;
  return clean.slice(0, -2) + (lastByte ^ 0x01).toString(16).padStart(2, '0');
}

export function HashSimulator() {
  const [activePresetId, setActivePresetId] = useState<string>('satoshi');
  const [inputMode, setInputMode] = useState<'text' | 'hex'>('text');
  const [inputValue, setInputValue] = useState<string>(MODULE1_PRESETS[0].value);
  const [compareInputB, setCompareInputB] = useState<string>(
    makeQuickChange('text', MODULE1_PRESETS[0].value)
  );

  const [activeTab, setActiveTab] = useState<ExperimentTab>('animation');
  const [sha256dOrder, setSha256dOrder] = useState<'big-endian' | 'raw'>('big-endian');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Internals tab stepper state (hidden by default so beginners aren't overwhelmed)
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(0);
  const [roundIdx, setRoundIdx] = useState<number>(63);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showRoundMath, setShowRoundMath] = useState<boolean>(false);

  const parsedInput = useMemo(() => {
    if (inputMode === 'text') {
      return { bytes: utf8ToBytes(inputValue), error: undefined };
    }
    const res = hexToBytes(inputValue);
    return { bytes: res.bytes ?? new Uint8Array(0), error: res.error };
  }, [inputMode, inputValue]);

  const parsedCompareB = useMemo(() => {
    if (inputMode === 'text') {
      return { bytes: utf8ToBytes(compareInputB), error: undefined };
    }
    const res = hexToBytes(compareInputB);
    return { bytes: res.bytes ?? new Uint8Array(0), error: res.error };
  }, [inputMode, compareInputB]);

  const sha256dResult = useMemo(() => sha256d(parsedInput.bytes), [parsedInput.bytes]);
  const hash160Result = useMemo(() => hash160(parsedInput.bytes), [parsedInput.bytes]);
  const compareDigestB = useMemo(() => sha256(parsedCompareB.bytes), [parsedCompareB.bytes]);
  const compareHexB = useMemo(() => bytesToHex(compareDigestB), [compareDigestB]);

  const avalanche = useMemo(
    () => computeAvalancheDiff(sha256dResult.firstPass.digestBytes, compareDigestB),
    [sha256dResult.firstPass.digestBytes, compareDigestB]
  );

  const totalBlocks = sha256dResult.firstPass.blocks.length;
  const safeBlockIdx = Math.min(selectedBlockIdx, Math.max(0, totalBlocks - 1));
  const currentBlock = sha256dResult.firstPass.blocks[safeBlockIdx];
  const currentRound = currentBlock.rounds[roundIdx] ?? currentBlock.rounds[0];
  const roundDetails = getSha256RoundDetails(currentBlock, roundIdx);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setRoundIdx((prev) => {
        if (prev >= 63) {
          setIsPlaying(false);
          return 63;
        }
        return prev + 1;
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleSelectPreset = (preset: TestVectorPreset) => {
    setActivePresetId(preset.id);
    setInputMode(preset.mode);
    setInputValue(preset.value);
    setCompareInputB(makeQuickChange(preset.mode, preset.value));
    setSelectedBlockIdx(0);
    setRoundIdx(63);
    setIsPlaying(false);
    if (preset.id === 'genesis' || preset.id === 'bip173') {
      setActiveTab('real-data');
    }
  };

  const handleModeSwitch = (nextMode: 'text' | 'hex') => {
    if (nextMode === inputMode) return;
    setActivePresetId('custom');
    if (nextMode === 'hex') {
      const hex = bytesToHex(utf8ToBytes(inputValue));
      setInputValue(hex);
      setCompareInputB(makeQuickChange('hex', hex));
    } else {
      const { bytes } = hexToBytes(inputValue);
      const decoded = bytes ? new TextDecoder().decode(bytes) : '';
      setInputValue(decoded);
      setCompareInputB(makeQuickChange('text', decoded));
    }
    setInputMode(nextMode);
    setSelectedBlockIdx(0);
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const matchedPreset = useMemo(() => {
    const inputHex = bytesToHex(parsedInput.bytes);
    return MODULE1_PRESETS.find((preset) => {
      if (preset.mode === 'hex') return preset.value.toLowerCase() === inputHex;
      return bytesToHex(utf8ToBytes(preset.value)) === inputHex;
    });
  }, [parsedInput.bytes]);

  const registerLabels = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-8 sm:px-6 sm:py-12">
        {/* Section Heading */}
        <div>
          <div className="text-xs font-medium text-amber-800 dark:text-amber-300">03. Simulasi Interaktif</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Coba Ubah Input dan Lihat Hasilnya Langsung
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Ketik kalimat Anda sendiri di kotak input atau pilih contoh data asli Bitcoin di bawah
            ini. Semua perhitungan dijalankan nyata di browser Anda.
          </p>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 01 · Fungsi Hash Bitcoin"
          steps={[
            {
              id: 'm1-input',
              title: 'Langkah 1 · Membaca Data Masukan Menjadi Byte',
              spokenText: `Saat ini Anda memasukkan data sepanjang ${parsedInput.bytes.length} byte dalam mode ${inputMode === 'text' ? 'teks UTF-8' : 'heksadesimal'}. Sebelum diacak, algoritma menambahkan byte penanda dan angka panjang pesan agar pas menjadi ${sha256dResult.firstPass.blocks.length} blok berukuran masing-masing 64 byte.`,
            },
            {
              id: 'm1-sha256',
              title: 'Langkah 2 · Menjalankan 64 Putaran SHA-256',
              spokenText: `Blok data lalu diputar dan diaduk sebanyak 64 putaran menggunakan konstanta prima dan operasi pergeseran bit. Hasilnya adalah sidik jari 32 byte yang diawali ${sha256dResult.firstPass.digestHex.slice(0, 8)}, dan bila diubah satu huruf saja, percobaan ini menunjukkan ${Math.round(avalanche.percentage)} persen bit yang berubah. Angkanya adalah sifat statistik, bukan angka tetap 50 persen pada setiap percobaan.`,
            },
            {
              id: 'm1-double-hash160',
              title: 'Langkah 3 · Mengubah Menjadi SHA-256 Ganda & HASH160',
              spokenText: `Bitcoin kemudian melakukan dua turunan: pertama menjalankan SHA-256 sekali lagi untuk mencetak ID transaksi atau hash blok yang dimulai dengan ${sha256dResult.displayHexBigEndian.slice(0, 8)}; kedua meringkas SHA-256 tadi memakai RIPEMD-160 menjadi 20 byte ringkas untuk bahan alamat Bitcoin.`,
            },
          ]}
          bitcoinComparison="Semua rumus padding, 64 konstanta putaran SHA-256, dan RIPEMD-160 di simulator ini 100 persen identik dengan fungsi CSHA256, CHash256, dan CHash160 di Bitcoin Core. Bedanya, Bitcoin Core C++ memakai instruksi prosesor khusus seperti SHA-NI agar dapat menghitung jutaan hash per detik."
        />

        {/* Step 1: Clean Input + Visual 3-Step Pipeline */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-5 sm:p-6 space-y-6">
          {/* Presets */}
          <div>
            <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400">Pilih Contoh Input:</div>
            <div className="flex flex-wrap gap-2">
              {MODULE1_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Box */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="hash-input-field"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Data Masukan Anda ({parsedInput.bytes.length} byte)
                </label>
                {matchedPreset && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{matchedPreset.shortDesc}</p>
                )}
              </div>

              <div className="flex w-full items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('text')}
                  className={`min-w-0 flex-1 rounded-md px-2.5 py-1.5 text-center text-xs leading-tight font-medium transition-colors cursor-pointer sm:flex-none sm:whitespace-nowrap sm:px-3 ${
                    inputMode === 'text'
                      ? 'bg-slate-900 dark:bg-slate-950 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Ketik Teks Biasa
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('hex')}
                  className={`min-w-0 flex-1 rounded-md px-2.5 py-1.5 text-center text-xs leading-tight font-medium transition-colors cursor-pointer sm:flex-none sm:whitespace-nowrap sm:px-3 ${
                    inputMode === 'hex'
                      ? 'bg-slate-900 dark:bg-slate-950 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Data Mentah (Hex)
                </button>
              </div>
            </div>

            <textarea
              id="hash-input-field"
              rows={2}
              value={inputValue}
              onChange={(e) => {
                setActivePresetId('custom');
                setInputValue(e.target.value);
              }}
              spellCheck={false}
              placeholder={
                inputMode === 'text'
                  ? 'Ketik kalimat apa saja di sini...'
                  : 'Masukkan kode hex (kelipatan 2 karakter)...'
              }
              className="mt-2.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-mono text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
            />

            {parsedInput.error && (
              <div
                role="alert"
                className="mt-2 flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{parsedInput.error}</span>
              </div>
            )}

            {matchedPreset && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {matchedPreset.explanation}
              </p>
            )}
          </div>

          {/* Visual 3-Output Flow */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Step 1: SHA-256 */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                    Tahap 1 · SHA-256 (32 byte)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('sha256', sha256dResult.firstPass.digestHex)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                  >
                    {copiedKey === 'sha256' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'sha256' ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <div className="mt-2 break-all rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                  {sha256dResult.firstPass.digestHex}
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <span>Hasil ini diteruskan ke dua cabang berikutnya</span>
                <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              </p>
            </div>

            {/* Step 2A: SHA-256d */}
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    Cabang A · SHA-256d (ID Blok &amp; Tx)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'sha256d',
                        sha256dOrder === 'big-endian'
                          ? sha256dResult.displayHexBigEndian
                          : sha256dResult.rawHex
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                  >
                    {copiedKey === 'sha256d' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'sha256d' ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <div className="mt-2 break-all rounded-lg bg-amber-50/50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 p-2.5 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                  {sha256dOrder === 'big-endian'
                    ? sha256dResult.displayHexBigEndian
                    : sha256dResult.rawHex}
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">
                  Urutan:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {sha256dOrder === 'big-endian' ? 'Explorer (Dibalik)' : 'Mentah'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSha256dOrder((o) => (o === 'big-endian' ? 'raw' : 'big-endian'))
                  }
                  className="text-amber-800 dark:text-amber-300 font-medium hover:underline cursor-pointer whitespace-nowrap"
                >
                  {sha256dOrder === 'big-endian' ? 'Lihat urutan mentah' : 'Lihat tampilan explorer'}
                </button>
              </div>
            </div>

            {/* Step 2B: HASH160 */}
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    Cabang B · HASH160 (Alamat 20 byte)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('hash160', hash160Result.ripemd160Hex)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                  >
                    {copiedKey === 'hash160' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'hash160' ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <div className="mt-2 break-all rounded-lg bg-emerald-50/50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-2.5 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                  {hash160Result.ripemd160Hex}
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                Hanya 40 karakter hex (lebih ringkas dari 64 karakter).
              </p>
            </div>
          </div>
        </div>

        {/* Step 2: Focused Experiment Tabs (1 view at a time, clean & progressive) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 pt-4 sm:px-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Pilih Fokus Eksperimen (geser ke samping di HP):
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => setActiveTab('animation')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'animation'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                1. Animasi Alur Matematika
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('avalanche')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'avalanche'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                2. Bandingkan Perubahan Kecil
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('real-data')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'real-data'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                3. Uji Data Asli Bitcoin (Genesis &amp; BIP 173)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('internals')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'internals'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                4. Lihat Proses Dalamnya (Opsional)
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === 'animation' && (
              <HashFlowAnimation
                bytesA={parsedInput.bytes}
                bytesB={parsedCompareB.bytes}
                labelA={inputMode === 'text' ? inputValue : `Hex (${parsedInput.bytes.length}B)`}
                labelB={inputMode === 'text' ? compareInputB : `Hex (${parsedCompareB.bytes.length}B)`}
              />
            )}

            {/* TAB 1: AVALANCHE COMPARISON */}
            {activeTab === 'avalanche' && (
              <div className="space-y-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Bandingkan Dua Input yang Hampir Sama
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Ubah sedikit saja teks pembanding di sebelah kanan dan lihat bagaimana hasil
                      SHA-256 berubah drastis.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompareInputB(makeQuickChange(inputMode, inputValue))}
                    className="self-start rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Buat Perubahan 1 Karakter Otomatis
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Input A (Utama)</div>
                    <div className="mt-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
                      {inputValue || '(kosong)'}
                    </div>
                    <div className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Hasil SHA-256 A</div>
                    <div className="mt-1 font-mono text-xs break-all text-sky-900 dark:text-sky-200 leading-relaxed">
                      {sha256dResult.firstPass.digestHex}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                    <label
                      htmlFor="compare-input-b"
                      className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                    >
                      Input B (Silakan ubah di sini)
                    </label>
                    <input
                      id="compare-input-b"
                      type="text"
                      value={compareInputB}
                      onChange={(e) => setCompareInputB(e.target.value)}
                      spellCheck={false}
                      className="mt-1.5 w-full rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                    />
                    {parsedCompareB.error && (
                      <p className="mt-1 text-xs text-red-700 dark:text-red-400">{parsedCompareB.error}</p>
                    )}
                    <div className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Hasil SHA-256 B</div>
                    <div className="mt-1 font-mono text-xs break-all text-amber-900 dark:text-amber-200 leading-relaxed">
                      {compareHexB}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/35 px-4 py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm text-slate-800 dark:text-slate-200">
                    Perbedaan hasil hash antara Input A dan Input B:
                  </span>
                  <span className="font-mono text-sm font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                    {avalanche.changedBits} dari {avalanche.totalBits} bit berubah (
                    {avalanche.percentage.toFixed(1)}%) · satu percobaan, rata-rata ≈50%
                  </span>
                </div>
              </div>
            )}

            {/* TAB 2: REAL DATA VERIFICATION */}
            {activeTab === 'real-data' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Cocokkan Perhitungan Kita dengan Data Sejarah Bitcoin
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Klik salah satu tombol di bawah untuk langsung menguji apakah rumus di halaman
                    ini cocok 100% dengan data resmi jaringan Bitcoin.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Genesis verification */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        1. Blok Genesis Bitcoin (#0)
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(MODULE1_PRESETS[1])}
                        className="rounded-md bg-slate-900 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        Muat Data Genesis
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Blok pertama yang ditambang Satoshi Nakamoto memiliki header 80 byte. Jika
                      dihitung dengan <strong>SHA-256d</strong> lalu urutan byte-nya dibalik,
                      hasilnya harus sama persis dengan hash Blok #0 di semua node Bitcoin:
                    </p>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 font-mono text-[11px] break-all text-slate-800 dark:text-slate-200">
                      000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
                    </div>
                    {sha256dResult.displayHexBigEndian ===
                      MODULE1_PRESETS[1].expectedSha256dDisplay && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Hasil perhitungan simulator saat ini cocok 100% dengan Blok #0!</span>
                      </div>
                    )}
                  </div>

                  {/* BIP 173 verification */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        2. Vektor Uji BIP 173 (Alamat SegWit)
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(MODULE1_PRESETS[2])}
                        className="rounded-md bg-slate-900 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        Muat Data BIP 173
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Dokumen standar alamat SegWit (BIP 173) memakai kunci publik latihan 33 byte
                      (<code className="font-mono">0279be...81798</code>) yang diringkas memakai{' '}
                      <strong>HASH160</strong> menjadi 20 byte berikut:
                    </p>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 font-mono text-[11px] break-all text-slate-800 dark:text-slate-200">
                      751e76e8199196d454941c45d1b3a323f1433bd6
                    </div>
                    {hash160Result.ripemd160Hex === MODULE1_PRESETS[2].expectedHash160 && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Hasil HASH160 simulator saat ini cocok 100% dengan BIP 173!</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: OPTIONAL TECHNICAL INTERNALS */}
            {activeTab === 'internals' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Melihat Bagian Dalam SHA-256 (Padding &amp; 64 Putaran)
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Tab ini bersifat opsional bagi Anda yang penasaran bagaimana data dipotong
                    menjadi blok 64-byte dan diacak selama 64 putaran. Semua angka di bawah
                    dihitung dari trace SHA-256 yang sebenarnya untuk input Anda — ubah input di
                    atas dan seluruh tahap ikut berubah.
                  </p>
                </div>

                {/* Gambaran keseluruhan pipeline (tahap besar dulu, detail menyusul di bawah) */}
                <ol className="grid list-none grid-cols-2 gap-2 p-0 md:grid-cols-3 xl:grid-cols-6" aria-label="Tahap besar SHA-256">
                  {[
                    { n: 1, title: 'Input → Byte', detail: `${parsedInput.bytes.length} byte` },
                    { n: 2, title: 'Padding', detail: `${totalBlocks} blok` },
                    { n: 3, title: 'Blok 512-bit', detail: `Blok ${safeBlockIdx + 1}/${totalBlocks}` },
                    { n: 4, title: 'Kompresi', detail: `Putaran ${roundIdx} dari 64` },
                    { n: 5, title: 'Feed-forward', detail: 'state += register' },
                    { n: 6, title: 'Digest', detail: '256 bit · 32 byte' },
                  ].map((stage) => (
                    <li
                      key={stage.n}
                      className="min-w-0 rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-deep dark:bg-amber-950/40 dark:text-amber-200">
                          {stage.n}
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {stage.title}
                        </span>
                      </div>
                      <div className="mt-1 break-words font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {stage.detail}
                      </div>
                    </li>
                  ))}
                </ol>

                {/* Padding grid */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Tahap 2–3 · Padding menjadi blok 512-bit ({totalBlocks} blok × 64 byte)
                    </div>
                    {totalBlocks > 1 && (
                      <div className="flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
                        {sha256dResult.firstPass.blocks.map((blk) => (
                          <button
                            key={blk.blockIndex}
                            type="button"
                            onClick={() => setSelectedBlockIdx(blk.blockIndex)}
                            className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                              safeBlockIdx === blk.blockIndex
                                ? 'bg-slate-900 dark:bg-slate-950 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            Blok {blk.blockIndex + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    SHA-256 hanya mau memproses potongan pas 64 byte. Jadi data Anda (biru)
                    ditempeli penanda akhir <code className="font-mono">0x80</code> (oranye), lalu
                    diisi angka nol <code className="font-mono">0x00</code> (abu-abu), dan di 8 byte
                    terakhir ditulis panjang data Anda (hijau).
                  </p>

                  <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
                    {sha256dResult.firstPass.paddedBytes
                      .slice(safeBlockIdx * 64, (safeBlockIdx + 1) * 64)
                      .map((byteInfo) => {
                        const roleClasses =
                          byteInfo.role === 'data'
                            ? 'bg-sky-50 dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/70 text-sky-900 dark:text-sky-200'
                            : byteInfo.role === 'delimiter'
                              ? 'bg-amber-100 dark:bg-amber-950/50 border-amber-400 text-amber-950 dark:text-amber-100 font-semibold'
                              : byteInfo.role === 'length'
                                ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400';
                        return (
                          <div
                            key={byteInfo.index}
                            className={`rounded border py-1 text-center font-mono text-[11px] tabular-nums ${roleClasses}`}
                          >
                            {byteInfo.value.toString(16).padStart(2, '0')}
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Round stepper */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Tahap 4 · Kompresi: register a–h &amp; W[t] selama 64 putaran
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Reset ke putaran 0"
                        onClick={() => {
                          setIsPlaying(false);
                          setRoundIdx(0);
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Putaran sebelumnya"
                        onClick={() => {
                          setIsPlaying(false);
                          setRoundIdx((r) => Math.max(0, r - 1));
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <SkipBack className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (roundIdx >= 63 && !isPlaying) setRoundIdx(0);
                          setIsPlaying((p) => !p);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Jeda</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Putar</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="Putaran berikutnya"
                        onClick={() => {
                          setIsPlaying(false);
                          setRoundIdx((r) => Math.min(63, r + 1));
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="round-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        Putaran ke: <span className="font-mono font-semibold">{roundIdx}</span> / 63
                      </label>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        W[{roundIdx}] = 0x{formatWordHex(currentRound.w)}
                      </span>
                    </div>
                    <input
                      id="round-slider"
                      type="range"
                      min={0}
                      max={63}
                      value={roundIdx}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setRoundIdx(Number(e.target.value));
                      }}
                      className="mt-1.5 w-full accent-amber-700 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {registerLabels.map((reg, idx) => (
                      <div
                        key={reg}
                        className="min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Register <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{reg}</span>
                        </div>
                        <div className="mt-0.5 break-all font-mono text-[11px] leading-relaxed tabular-nums">
                          <span className="text-slate-400 dark:text-slate-500">0x{formatWordHex(roundDetails.preRegisters[idx])}</span>{' '}
                          <span aria-hidden="true" className="text-amber-700 dark:text-amber-400">→</span>{' '}
                          <span className="font-semibold text-slate-900 dark:text-slate-100">0x{formatWordHex(roundDetails.postRegisters[idx])}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Setiap kartu menunjukkan nilai sebelum → sesudah putaran ini. Hanya{' '}
                    <span className="font-mono">a</span> dan <span className="font-mono">e</span> yang
                    dihitung dari rumus baru; register lain bergeser (
                    <span className="font-mono">b←a, c←b, d←c, f←e, g←f, h←g</span> dari nilai sebelum putaran).
                  </p>

                  {/* Progressive disclosure: detail matematis putaran (semua nilai terhitung) */}
                  <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20">
                    <button
                      type="button"
                      aria-expanded={showRoundMath}
                      onClick={() => setShowRoundMath((v) => !v)}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-amber-950 dark:text-amber-100 cursor-pointer"
                    >
                      <span>Detail matematis putaran ini — Σ0, Σ1, σ0, σ1, Ch, Maj, T1, T2</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${showRoundMath ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {showRoundMath && (
                      <div className="space-y-3 border-t border-amber-200 dark:border-amber-800/70 px-4 py-3">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {[
                            {
                              name: 'Σ1(e)',
                              formula: 'ROTR(e,6) ⊕ ROTR(e,11) ⊕ ROTR(e,25)',
                              value: roundDetails.bigSigma1,
                            },
                            {
                              name: 'Ch(e, f, g)',
                              formula: '(e ∧ f) ⊕ (¬e ∧ g)',
                              value: roundDetails.ch,
                            },
                            {
                              name: 'Σ0(a)',
                              formula: 'ROTR(a,2) ⊕ ROTR(a,13) ⊕ ROTR(a,22)',
                              value: roundDetails.bigSigma0,
                            },
                            {
                              name: 'Maj(a, b, c)',
                              formula: '(a ∧ b) ⊕ (a ∧ c) ⊕ (b ∧ c)',
                              value: roundDetails.maj,
                            },
                          ].map((item) => (
                            <div
                              key={item.name}
                              className="min-w-0 rounded-md border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-slate-900 px-3 py-2"
                            >
                              <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">{item.name}</div>
                              <div className="break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">{item.formula}</div>
                              <div className="mt-0.5 break-all font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                                = 0x{formatWordHex(item.value)}
                              </div>
                            </div>
                          ))}
                        </div>

                        <dl className="space-y-1.5 break-all font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                          <div>
                            <dt className="inline font-sans font-semibold">T1 = h + Σ1 + Ch + K[t] + W[t] = </dt>
                            <dd className="inline tabular-nums">
                              0x{formatWordHex(roundDetails.preRegisters[7])} + 0x{formatWordHex(roundDetails.bigSigma1)} +{' '}
                              0x{formatWordHex(roundDetails.ch)} + 0x{formatWordHex(roundDetails.k)} +{' '}
                              0x{formatWordHex(roundDetails.w)} = <strong>0x{formatWordHex(roundDetails.t1)}</strong>
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-sans font-semibold">T2 = Σ0 + Maj = </dt>
                            <dd className="inline tabular-nums">
                              0x{formatWordHex(roundDetails.bigSigma0)} + 0x{formatWordHex(roundDetails.maj)} ={' '}
                              <strong>0x{formatWordHex(roundDetails.t2)}</strong>
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-sans font-semibold">a baru = T1 + T2 = </dt>
                            <dd className="inline tabular-nums">
                              <strong>0x{formatWordHex(roundDetails.postRegisters[0])}</strong>
                              <span className="font-sans"> · </span>
                              <span className="font-sans font-semibold">e baru = d + T1 = </span>
                              <strong>0x{formatWordHex(roundDetails.postRegisters[4])}</strong>
                              <span className="font-sans"> (semua penjumlahan modulo 2³²)</span>
                            </dd>
                          </div>
                        </dl>

                        {roundDetails.smallSigma0 !== undefined &&
                        roundDetails.smallSigma1 !== undefined &&
                        roundDetails.wMinus15 !== undefined &&
                        roundDetails.wMinus2 !== undefined &&
                        roundDetails.wMinus16 !== undefined &&
                        roundDetails.wMinus7 !== undefined ? (
                          <div className="min-w-0 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
                            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              Jadwal pesan W[{roundIdx}] (t ≥ 16 dihitung dari W sebelumnya)
                            </div>
                            <div className="mt-1 break-all font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                              σ0(W[{roundIdx - 15}]=0x{formatWordHex(roundDetails.wMinus15)}) = 0x{formatWordHex(roundDetails.smallSigma0)} · σ1(W[
                              {roundIdx - 2}]=0x{formatWordHex(roundDetails.wMinus2)}) = 0x{formatWordHex(roundDetails.smallSigma1)}
                              <br />
                              W[{roundIdx}] = W[{roundIdx - 16}](0x{formatWordHex(roundDetails.wMinus16)}) + σ0 + W[{roundIdx - 7}](
                              0x{formatWordHex(roundDetails.wMinus7)}) + σ1 ={' '}
                              <strong className="text-slate-900 dark:text-slate-100">0x{formatWordHex(roundDetails.w)}</strong>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                            Pada putaran {roundIdx} (&lt; 16), W[{roundIdx}] diambil langsung dari kata ke-{roundIdx} blok ini
                            (big-endian) — σ0/σ1 baru dipakai mulai putaran 16 untuk menghitung W berikutnya.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tahap 5–6: feed-forward blok & digest */}
                  <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
                    <summary className="min-h-[32px] cursor-pointer text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Tahap 5–6 · Feed-forward blok ini lalu digest 256-bit
                    </summary>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      Setelah putaran 63, setiap register akhir blok ditambahkan ke state awal blok
                      (feed-forward, modulo 2³²). Hasil {safeBlockIdx < totalBlocks - 1 ? 'menjadi state awal blok berikutnya' : 'setelah blok terakhir adalah digest SHA-256 (32 byte)'}.
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {registerLabels.map((reg, idx) => (
                        <div key={reg} className="min-w-0 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {reg}: <span className="font-mono tabular-nums">0x{formatWordHex(currentBlock.initialState[idx])}</span> +{' '}
                            <span className="font-mono tabular-nums">0x{formatWordHex(currentBlock.rounds[63].registers[idx])}</span>
                          </div>
                          <div className="break-all font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            = 0x{formatWordHex(currentBlock.finalState[idx])}
                          </div>
                        </div>
                      ))}
                    </div>
                    {safeBlockIdx === totalBlocks - 1 && (
                      <p className="mt-2 break-all font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        Digest akhir: <strong className="text-slate-900 dark:text-slate-100">{sha256dResult.firstPass.digestHex}</strong>
                      </p>
                    )}
                  </details>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <a
            href="#kalkulator"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition hover:bg-amber-100 dark:hover:bg-amber-950/60"
          >
            Buka lembar hitung: padding, blok, dan SHA-256 →
          </a>
        </div>
      </div>
    </section>
  );
}
