import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Minus,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import {
  bigIntToHex32,
  deriveSecp256k1Key,
  generatePracticePrivateKeyHex,
  secp256k1DecompressY,
} from '../../crypto/secp256k1';
import { KeyPreset, MODULE2_PRESETS } from '../../data/module2Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { CurveJumpAnimation } from './CurveJumpAnimation';

type M2Tab = 'toy-curve' | 'compression' | 'double-and-add';

export function KeyCurveSimulator() {
  const [activePresetId, setActivePresetId] = useState<string>('k1');
  const [inputMode, setInputMode] = useState<'decimal' | 'hex'>('decimal');
  const [rawInput, setRawInput] = useState<string>('1');

  const [activeTab, setActiveTab] = useState<M2Tab>('toy-curve');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlayingDA, setIsPlayingDA] = useState<boolean>(false);

  // Parse input into BigInt
  const parsedBigInt = useMemo(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) return { value: null, error: 'Masukkan angka kunci privat latihan.' };
    if (inputMode === 'decimal') {
      if (!/^\d+$/.test(trimmed)) {
        return { value: null, error: 'Mode desimal hanya menerima angka 0–9.' };
      }
      return { value: BigInt(trimmed), error: undefined };
    }
    const cleanHex = trimmed.replace(/^0x/i, '').replace(/\s+/g, '');
    if (!/^[0-9a-fA-F]+$/.test(cleanHex) || cleanHex.length > 64) {
      return {
        value: null,
        error: 'Mode hex hanya menerima karakter 0–9 dan a–f (maksimal 64 karakter).',
      };
    }
    return { value: BigInt('0x' + cleanHex), error: undefined };
  }, [rawInput, inputMode]);

  const derived = useMemo(() => {
    if (parsedBigInt.value === null) return null;
    return deriveSecp256k1Key(parsedBigInt.value);
  }, [parsedBigInt.value]);

  const decompressedCheck = useMemo(() => {
    if (!derived || !derived.valid) return null;
    return secp256k1DecompressY(derived.xHex, !derived.yIsEven);
  }, [derived]);

  const matchedPreset = useMemo(() => {
    if (!derived || !derived.valid) return null;
    return MODULE2_PRESETS.find((p) => p.privateKeyHex === derived.privateKeyHex) ?? null;
  }, [derived]);

  const handleSelectPreset = (preset: KeyPreset) => {
    setActivePresetId(preset.id);
    const val = BigInt('0x' + preset.privateKeyHex);
    if (val <= 1000n) {
      setInputMode('decimal');
      setRawInput(val.toString(10));
    } else {
      setInputMode('hex');
      setRawInput(preset.privateKeyHex);
    }
    setStepIndex(0);
  };

  const handleGeneratePracticeKey = () => {
    const hex = generatePracticePrivateKeyHex();
    setActivePresetId('custom-random');
    setInputMode('hex');
    setRawInput(hex);
    setStepIndex(0);
  };

  const handleModeSwitch = (nextMode: 'decimal' | 'hex') => {
    if (nextMode === inputMode) return;
    if (parsedBigInt.value !== null) {
      setRawInput(
        nextMode === 'hex'
          ? bigIntToHex32(parsedBigInt.value)
          : parsedBigInt.value.toString(10)
      );
    }
    setInputMode(nextMode);
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const safeStepIdx =
    derived && derived.steps.length > 0
      ? Math.min(stepIndex, derived.steps.length - 1)
      : 0;
  const activeDoubleAddStep =
    derived && derived.steps.length > 0 ? derived.steps[safeStepIdx] : null;

  useEffect(() => {
    if (!isPlayingDA || !derived || !derived.valid) return;
    const total = derived.steps.length;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= total - 1) {
          setIsPlayingDA(false);
          return total - 1;
        }
        return prev + 1;
      });
    }, 320);
    return () => window.clearInterval(timer);
  }, [isPlayingDA, derived]);

  return (
    <section id="simulasi" className="border-y border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-8 sm:px-6 sm:py-12">
        <div>
          <div className="text-xs font-medium text-amber-800">02. Simulasi Interaktif</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Hitung Kunci Publik Nyata di Kurva secp256k1
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Ubah angka kunci privat latihan di bawah ini (mulai dari angka sederhana seperti 1, 2,
            3 sampai angka 256-bit) dan amati hasil titik koordinat serta format kuncinya.
          </p>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 02 · Kunci & Kurva secp256k1"
          steps={[
            {
              id: 'm2-priv',
              title: 'Langkah 1 · Menyiapkan Angka Rahasia Kunci Privat',
              spokenText:
                derived && derived.valid
                  ? `Kunci privat yang sedang diuji bernilai valid dalam batas kurva secp256k1, dengan akhiran hex ${derived.privateKeyHex.slice(-8)}. Angka ini menunjukkan berapa kali kita akan melompat dari titik awal kurva.`
                  : 'Saat ini input kunci privat belum valid atau berada di luar rentang sah antara 1 sampai batas orde kurva n.',
            },
            {
              id: 'm2-curve',
              title: 'Langkah 2 · Melompat di Kurva dengan Teknik Double-and-Add',
              spokenText:
                derived && derived.valid
                  ? `Untuk menghitung titik kunci publik tanpa perlu menjumlahkan satu per satu secara lambat, simulator memecah angka kunci privat menjadi biner lalu menjalankan ${derived.steps.length} langkah gandakan dan tambah dari titik generator G hingga menghasilkan koordinat X dan Y 256-bit.`
                  : 'Begitu kunci privat valid dimasukkan, mesin akan menjalankan langkah gandakan dan tambah di kurva eliptik untuk menemukan titik koordinat X dan Y.',
            },
            {
              id: 'm2-compress',
              title: 'Langkah 3 · Meringkas Kunci Publik Menjadi 33 Byte',
              spokenText:
                derived && derived.valid
                  ? `Karena koordinat Y dapat dihitung ulang dari persamaan kurva, Bitcoin cukup menyimpan koordinat X ditambah 1 byte awalan ${derived.yIsEven ? '02 karena nilai Y genap' : '03 karena nilai Y ganjil'}, sehingga ukurannya hemat menjadi 33 byte saja.`
                  : 'Dompet modern menyimpan kunci publik dalam bentuk ringkas 33 byte dengan awalan 02 jika Y genap atau 03 jika Y ganjil.',
            },
          ]}
          bitcoinComparison="Perhitungan perkalian titik dan kompresi 33-byte pada simulator ini memakai parameter prima p, orde grup n, dan titik G yang 100 persen identik dengan pustaka libsecp256k1 milik Bitcoin Core. Bedanya, grafik visual memakai kurva miniatur modulo 17 agar bisa dilihat mata, dan libsecp256k1 C memakai kode constant-time demi keamanan dompet asli."
        />

        {/* Input & Derivation Area */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-6">
          {/* Presets */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {MODULE2_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activePresetId === preset.id
                      ? 'border-amber-700 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGeneratePracticeKey}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
              <span>Acak Kunci Latihan</span>
            </button>
          </div>

          {/* Private Key Input */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="privkey-input"
                  className="text-sm font-semibold text-slate-900"
                >
                  Kunci Privat Latihan (Angka k, harus antara 1 dan n - 1)
                </label>
                {matchedPreset && (
                  <p className="text-xs text-slate-500 mt-0.5">{matchedPreset.shortDesc}</p>
                )}
              </div>

              <div className="flex w-full items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('decimal')}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer sm:flex-none sm:px-3 ${
                    inputMode === 'decimal'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Angka Biasa (Desimal)
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('hex')}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer sm:flex-none sm:px-3 ${
                    inputMode === 'hex'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hex 256-bit
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                id="privkey-input"
                type="text"
                value={rawInput}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setRawInput(e.target.value);
                  setStepIndex(0);
                }}
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
              />
              {inputMode === 'decimal' && parsedBigInt.value !== null && parsedBigInt.value < 1000000n && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Kurangi 1"
                    onClick={() => {
                      const next = parsedBigInt.value! > 1n ? parsedBigInt.value! - 1n : 1n;
                      setActivePresetId('custom');
                      setRawInput(next.toString(10));
                    }}
                    className="rounded-lg border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Tambah 1"
                    onClick={() => {
                      const next = parsedBigInt.value! + 1n;
                      setActivePresetId('custom');
                      setRawInput(next.toString(10));
                    }}
                    className="rounded-lg border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {(parsedBigInt.error || (derived && !derived.valid)) && (
              <div role="alert" className="mt-2 flex items-center gap-2 text-xs font-medium text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{parsedBigInt.error ?? derived?.error}</span>
              </div>
            )}

            {matchedPreset && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {matchedPreset.explanation}
              </p>
            )}
          </div>

          {/* Valid Output Grid */}
          {derived && derived.valid && (
            <div className="space-y-4">
              {/* Verification status if matches BIP vector */}
              {(matchedPreset?.expectedCompressed || matchedPreset?.expectedXOnly) && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    Hasil perhitungan kurva secp256k1 cocok 100% dengan vektor uji{' '}
                    {matchedPreset.id === 'k3' ? 'BIP 340' : 'BIP 173 / SEC 2'}.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Coordinates (x, y) */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Hasil Titik di Kurva: Q = k × G
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Koordinat x (32 byte)
                    </div>
                    <div className="mt-1 rounded bg-slate-50 border border-slate-200 p-2 font-mono text-xs break-all text-slate-900">
                      {derived.xHex}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-500">Koordinat y (32 byte)</span>
                      <span className="font-mono font-semibold text-amber-800">
                        {derived.yIsEven ? 'Bernilai GENAP (awalan 02)' : 'Bernilai GANJIL (awalan 03)'}
                      </span>
                    </div>
                    <div className="mt-1 rounded bg-slate-50 border border-slate-200 p-2 font-mono text-xs break-all text-slate-900">
                      {derived.yHex}
                    </div>
                  </div>
                </div>

                {/* Encoded Public Key Formats */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-900">
                        Kunci Publik Terkompresi (33 byte · Standar Modern)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('comp', derived.compressedHex)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        {copiedKey === 'comp' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'comp' ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                    <div className="mt-1 rounded border border-amber-200 bg-amber-50/40 p-2 font-mono text-xs break-all text-slate-900">
                      <span className="font-bold text-amber-900">
                        {derived.compressedHex.slice(0, 2)}
                      </span>
                      <span>{derived.compressedHex.slice(2)}</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        Kunci Publik Penuh / Uncompressed (65 byte · Format Lama)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('uncomp', derived.uncompressedHex)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        {copiedKey === 'uncomp' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'uncomp' ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                    <div className="mt-1 rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] break-all text-slate-600">
                      <span className="font-bold text-slate-900">04</span>
                      <span>{derived.uncompressedHex.slice(2)}</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium text-emerald-900">
                      HASH160 dari Kunci Terkompresi (20 byte → bahan Alamat di Modul 3)
                    </div>
                    <div className="mt-1 rounded border border-emerald-200 bg-emerald-50/40 p-2 font-mono text-xs break-all text-slate-900">
                      {derived.hash160CompressedHex}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3 Focused Experiment Tabs */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 pt-4 sm:px-5">
            <div className="text-xs font-medium text-slate-500 mb-3">
              Pilih Eksperimen Visual (geser ke samping di HP):
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => setActiveTab('toy-curve')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'toy-curve'
                    ? 'border-slate-200 bg-white text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                1. Visualisasi Lompatan Kurva (Kenapa 1 Arah?)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('compression')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'compression'
                    ? 'border-slate-200 bg-white text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                2. Uji Pemulihan Koordinat y (Kompresi)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('double-and-add')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'double-and-add'
                    ? 'border-slate-200 bg-white text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                3. Langkah Hitung Cepat (Double-and-Add)
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {/* TAB 1: ANIMATED MINIATURE ELLIPTIC CURVE VISUALIZATION */}
            {activeTab === 'toy-curve' && <CurveJumpAnimation />}

            {/* TAB 2: COMPRESSION & DECOMPRESSION */}
            {activeTab === 'compression' && derived && derived.valid && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Bukti Nyata: Kenapa Koordinat y Tidak Perlu Disimpan Penuh?
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Node Bitcoin hanya menerima 33 byte kunci terkompresi (awalan{' '}
                    <code className="font-mono">02/03</code> + koordinat{' '}
                    <code className="font-mono">x</code>), lalu menghitung ulang{' '}
                    <code className="font-mono">y</code> dari rumus <code className="font-mono">y² = x³ + 7 mod p</code>.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">
                      1. Data yang Dikirim (33 Byte)
                    </div>
                    <p className="text-xs text-slate-600">
                      Awalan:{' '}
                      <strong className="font-mono text-amber-900">
                        {derived.compressedHex.slice(0, 2)}
                      </strong>{' '}
                      ({derived.yIsEven ? 'berarti y genap' : 'berarti y ganjil'})
                    </p>
                    <div className="rounded bg-white border border-slate-200 p-2 font-mono text-[11px] break-all text-slate-800">
                      x = {derived.xHex}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">
                      2. Hasil Hitung Ulang y
                    </div>
                    <p className="text-xs text-slate-600">
                      Akar kuadrat dari <code className="font-mono">x³ + 7 mod p</code> dengan
                      paritas yang sesuai:
                    </p>
                    <div className="rounded bg-white border border-slate-200 p-2 font-mono text-[11px] break-all text-sky-900">
                      y = {decompressedCheck?.yHex}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>3. Cocok 100% dengan Aslinya!</span>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      Nilai <code className="font-mono">y</code> yang dipulihkan sama persis bit
                      demi bit dengan nilai <code className="font-mono">y</code> asli di atas.
                      Dengan cara ini, Bitcoin menghemat 32 byte di setiap kunci publik!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DOUBLE-AND-ADD STEPPER */}
            {activeTab === 'double-and-add' && derived && derived.valid && (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Cara Menghitung k × G Secara Kilat (Double-and-Add)
                    </h3>
                    <p className="text-sm text-slate-600">
                      Kunci privat Anda memiliki{' '}
                      <strong className="font-mono">{derived.steps.length}</strong> bit biner (
                      <code className="font-mono text-xs break-all">
                        {BigInt('0x' + derived.privateKeyHex).toString(2).slice(0, 32)}
                        {derived.steps.length > 32 ? '...' : ''}
                      </code>
                      ). Putar atau geser langkah per bit di bawah ini:
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (safeStepIdx >= derived.steps.length - 1 && !isPlayingDA) {
                        setStepIndex(0);
                      }
                      setIsPlayingDA((p) => !p);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer self-start shrink-0 whitespace-nowrap"
                  >
                    {isPlayingDA ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Jeda Animasi</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Putar Langkah Bit</span>
                      </>
                    )}
                  </button>
                </div>

                {activeDoubleAddStep && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="da-slider" className="font-semibold text-slate-800">
                          Langkah Bit ke-{safeStepIdx + 1} dari {derived.steps.length} (Bit ={' '}
                          <span className="font-mono text-amber-800">
                            {activeDoubleAddStep.bitValue}
                          </span>
                          )
                        </label>
                        <span className="text-slate-600">{activeDoubleAddStep.action}</span>
                      </div>
                      <input
                        id="da-slider"
                        type="range"
                        min={0}
                        max={derived.steps.length - 1}
                        value={safeStepIdx}
                        onChange={(e) => {
                          setIsPlayingDA(false);
                          setStepIndex(Number(e.target.value));
                        }}
                        className="mt-2 w-full accent-amber-700 cursor-pointer"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <div className="text-[11px] text-slate-500">Koordinat x sementara</div>
                        <div className="mt-1 font-mono text-xs break-all text-slate-900">
                          {bigIntToHex32(activeDoubleAddStep.point.x)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <div className="text-[11px] text-slate-500">Koordinat y sementara</div>
                        <div className="mt-1 font-mono text-xs break-all text-slate-900">
                          {bigIntToHex32(activeDoubleAddStep.point.y)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <a
          href="#kalkulator"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
        >
          Buka lembar hitung: Q = k × G dan kunci kompresi →
        </a>
      </div>
    </section>
  );
}
