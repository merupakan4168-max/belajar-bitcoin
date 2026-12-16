import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  decodeBase58Check,
  decodeSegwitAddress,
  deriveAllBitcoinAddresses,
} from '../../crypto/address';
import {
  deriveSecp256k1Key,
  generatePracticePrivateKeyHex,
} from '../../crypto/secp256k1';
import { AddressPreset, MODULE3_PRESETS } from '../../data/module3Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { AddressEncodingAnimation } from './AddressEncodingAnimation';

type M3Tab = 'animation' | 'typo-check' | 'anatomy' | 'comparison';

export function AddressSimulator() {
  const [activePresetId, setActivePresetId] = useState<string>('k1-bip173');
  const [pubkeyHex, setPubkeyHex] = useState<string>(
    MODULE3_PRESETS[0].compressedPubkeyHex
  );
  const [network, setNetwork] = useState<'mainnet' | 'testnet'>('mainnet');
  const [activeTab, setActiveTab] = useState<M3Tab>('animation');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Typo checker state
  const [checkAddressInput, setCheckAddressInput] = useState<string>(
    'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'
  );

  // Anatomy inspector selection
  const [anatomyType, setAnatomyType] = useState<'p2pkh' | 'p2sh' | 'p2wpkh' | 'p2tr'>('p2wpkh');

  const derived = useMemo(
    () => deriveAllBitcoinAddresses(pubkeyHex, network),
    [pubkeyHex, network]
  );

  const matchedPreset = useMemo(() => {
    const clean = pubkeyHex.replace(/\s+/g, '').toLowerCase();
    return MODULE3_PRESETS.find((p) => p.compressedPubkeyHex === clean) ?? null;
  }, [pubkeyHex]);

  // Typo checker live validation
  const checkResult = useMemo(() => {
    const addr = checkAddressInput.trim();
    if (!addr) return { status: 'empty' as const, message: 'Masukkan atau pilih alamat di atas.' };

    const lower = addr.toLowerCase();
    if (lower.startsWith('bc1') || lower.startsWith('tb1')) {
      const res = decodeSegwitAddress(addr);
      if (res.valid) {
        return {
          status: 'valid' as const,
          format:
            res.witnessVersion === 0
              ? 'Native SegWit v0 (Bech32)'
              : `Taproot / Witness v${res.witnessVersion} (Bech32m)`,
          message: `Checksum ${res.encoding?.toUpperCase()} valid! Jaringan: ${res.hrp === 'bc' ? 'Mainnet' : 'Testnet'}, Program: ${res.programHex?.slice(0, 16)}...`,
        };
      }
      return { status: 'invalid' as const, message: res.error ?? 'Alamat Bech32 tidak valid.' };
    }

    const b58 = decodeBase58Check(addr);
    if (b58.valid) {
      const typeName =
        b58.versionByte === 0x00 || b58.versionByte === 0x6f
          ? 'Legacy P2PKH (Base58Check)'
          : b58.versionByte === 0x05 || b58.versionByte === 0xc4
            ? 'P2SH / Nested SegWit (Base58Check)'
            : `Base58Check (version 0x${b58.versionByte?.toString(16)})`;
      return {
        status: 'valid' as const,
        format: typeName,
        message: `Checksum 4-byte valid! Payload 20-byte: ${b58.payloadHex?.slice(0, 16)}...`,
      };
    }

    return {
      status: 'invalid' as const,
      message: b58.error ?? 'Format alamat tidak dikenali atau checksum gagal.',
    };
  }, [checkAddressInput]);

  const handleSelectPreset = (preset: AddressPreset) => {
    setActivePresetId(preset.id);
    setPubkeyHex(preset.compressedPubkeyHex);
    const res = deriveAllBitcoinAddresses(preset.compressedPubkeyHex, network);
    if (res.valid) {
      setCheckAddressInput(
        preset.id === 'bip341-taproot' ? res.p2tr.bech32m.address : res.p2wpkh.address
      );
    }
  };

  const handleGenerateRandomPubkey = () => {
    const privHex = generatePracticePrivateKeyHex();
    const keyRes = deriveSecp256k1Key(BigInt('0x' + privHex));
    if (keyRes.valid) {
      setActivePresetId('custom-random');
      setPubkeyHex(keyRes.compressedHex);
      const addrRes = deriveAllBitcoinAddresses(keyRes.compressedHex, network);
      if (addrRes.valid) setCheckAddressInput(addrRes.p2wpkh.address);
    }
  };

  const handleSimulateTypo = () => {
    const s = checkAddressInput.trim();
    if (s.length < 6) return;
    // Flip a character near the end (inside data/checksum) while keeping valid-looking char
    const pos = s.length - 3;
    const ch = s[pos];
    const replacement = ch === 'a' ? 'b' : ch === 'x' ? 'y' : ch === '3' ? '4' : 'a';
    setCheckAddressInput(s.slice(0, pos) + replacement + s.slice(pos + 1));
  };

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-8 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-medium text-amber-800 dark:text-amber-300">03. Simulasi Interaktif</div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Ubah Kunci Publik Menjadi 4 Jenis Alamat Bitcoin
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Pilih contoh kunci publik di bawah (termasuk vektor uji resmi BIP 173 &amp; BIP 341)
              atau acak kunci latihan, lalu lihat bagaimana 4 alamat sekaligus dibuat dari satu kunci
              yang sama.
            </p>
          </div>

          {/* Network Switch */}
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 self-start sm:shrink-0">
            <button
              type="button"
              onClick={() => setNetwork('mainnet')}
              className={`min-w-0 flex-1 rounded-md px-3 py-1.5 text-center text-xs leading-tight font-semibold transition-colors cursor-pointer sm:flex-none sm:whitespace-nowrap ${
                network === 'mainnet'
                  ? 'bg-slate-900 dark:bg-slate-950 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Mainnet (1 / 3 / bc1)
            </button>
            <button
              type="button"
              onClick={() => setNetwork('testnet')}
              className={`min-w-0 flex-1 rounded-md px-3 py-1.5 text-center text-xs leading-tight font-semibold transition-colors cursor-pointer sm:flex-none sm:whitespace-nowrap ${
                network === 'testnet'
                  ? 'bg-slate-900 dark:bg-slate-950 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Testnet (m / 2 / tb1)
            </button>
          </div>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 03 · 4 Format Alamat Bitcoin"
          steps={[
            {
              id: 'm3-source',
              title: 'Langkah 1 · Mengambil Kunci Publik & Jaringan',
              spokenText: derived.valid
                ? `Satu kunci publik 33-byte milik Anda diproses untuk jaringan ${network === 'mainnet' ? 'Mainnet, jaringan uang asli' : 'Testnet, jaringan uji coba'}. Dari satu kunci yang sama, Bitcoin dapat menghasilkan empat generasi format alamat berbeda.`
                : 'Masukkan kunci publik 33-byte terkompresi yang sah agar keempat format alamat dapat dihitung.',
            },
            {
              id: 'm3-legacy-segwit',
              title: 'Langkah 2 · Legacy, P2SH, SegWit v0 & Taproot v1',
              spokenText: derived.valid
                ? `Generasi pertama Legacy (P2PKH) memakai HASH160(pubkey) 20 byte, sedangkan P2SH memakai HASH160(redeemScript) 20 byte — keduanya lalu dibungkus Base58Check menjadi alamat berawalan ${derived.p2pkh.address[0]} dan ${derived.p2shNestedSegwit.base58.address[0]}. Generasi ketiga SegWit memakai huruf kecil saja lewat standar Bech32 berawalan ${derived.p2wpkh.address.slice(0, 4)}. Sedangkan generasi terbaru Taproot menggeser kunci publik lewat TapTweak lalu dikodekan dengan Bech32m menjadi ${derived.p2tr.bech32m.address.slice(0, 6)}.`
                : 'Setiap generasi alamat memakai pembungkus huruf dan aturan pendeteksi salah ketik yang semakin hemat biaya.',
            },
            {
              id: 'm3-checksum',
              title: 'Langkah 3 · Peran Checksum Mencegah Salah Ketik',
              spokenText:
                'Setiap alamat selalu menyelipkan beberapa karakter pengaman bernama checksum di ujung belakangnya. Jika satu huruf saja salah ketik saat menyalin alamat, verifikasi checksum langsung gagal sehingga dompet menolak mengirim koin ke alamat yang keliru.',
            },
          ]}
          bitcoinComparison="Algoritma Base58Check, PolyMod Bech32 dan Bech32m, serta TapTweak pada simulator ini identik 100 persen dengan file base58.cpp, bech32.cpp, dan key_io.cpp di Bitcoin Core dan lolos vektor uji resmi BIP 173, 341, dan 350. Penyesuaiannya hanya pada Taproot yang fokus pada jalur kunci utama agar mudah dipelajari sebelum Modul 7."
        />

        {/* Input & 4 Address Cards */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {MODULE3_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activePresetId === preset.id
                      ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerateRandomPubkey}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5 text-amber-800 dark:text-amber-300" aria-hidden="true" />
              <span>Acak PubKey Latihan</span>
            </button>
          </div>

          <div>
            <label
              htmlFor="pubkey-addr-input"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Kunci Publik Terkompresi (33 byte / 66 karakter hex, awalan 02 atau 03)
            </label>
            {matchedPreset && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{matchedPreset.shortDesc}</p>
            )}
            <input
              id="pubkey-addr-input"
              type="text"
              value={pubkeyHex}
              onChange={(e) => {
                setActivePresetId('custom');
                setPubkeyHex(e.target.value);
              }}
              spellCheck={false}
              className="mt-2 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
            />
            {!derived.valid && (
              <div role="alert" className="mt-2 flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{derived.error}</span>
              </div>
            )}
            {matchedPreset && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {matchedPreset.explanation}
              </p>
            )}
          </div>

          {/* 4 Generated Addresses */}
          {derived.valid && (
            <div className="space-y-4">
              {/* Verification Banner for official BIP vectors */}
              {matchedPreset &&
                ((network === 'mainnet' &&
                  (matchedPreset.expectedLegacy === derived.p2pkh.address ||
                    matchedPreset.expectedSegwitMain === derived.p2wpkh.address ||
                    matchedPreset.expectedTaprootMain === derived.p2tr.bech32m.address)) ||
                  (network === 'testnet' &&
                    matchedPreset.expectedSegwitTest === derived.p2wpkh.address)) && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>
                      Alamat yang dihasilkan cocok 100% dengan vektor uji resmi{' '}
                      {matchedPreset.id === 'bip341-taproot' ? 'BIP 341 & BIP 350' : 'BIP 173 & Puzzle #1'}.
                    </span>
                  </div>
                )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* 1. Legacy P2PKH */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      1. Legacy (P2PKH · Base58Check)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('p2pkh', derived.p2pkh.address)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'p2pkh' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'p2pkh' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs break-all text-slate-900 dark:text-slate-100 font-semibold">
                    {derived.p2pkh.address}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Prefix: 0x{derived.p2pkh.versionByteHex} · Checksum: 4 byte</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckAddressInput(derived.p2pkh.address);
                        setActiveTab('typo-check');
                      }}
                      className="text-amber-800 dark:text-amber-300 font-medium hover:underline cursor-pointer"
                    >
                      Uji typo
                    </button>
                  </div>
                </div>

                {/* 2. Nested SegWit P2SH */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      2. P2SH-P2WPKH (Nested SegWit · Base58Check)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy('p2sh', derived.p2shNestedSegwit.base58.address)
                      }
                      className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'p2sh' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'p2sh' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs break-all text-slate-900 dark:text-slate-100 font-semibold">
                    {derived.p2shNestedSegwit.base58.address}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      Prefix: 0x{derived.p2shNestedSegwit.base58.versionByteHex} · Pembungkus SegWit
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckAddressInput(derived.p2shNestedSegwit.base58.address);
                        setActiveTab('typo-check');
                      }}
                      className="text-amber-800 dark:text-amber-300 font-medium hover:underline cursor-pointer"
                    >
                      Uji typo
                    </button>
                  </div>
                </div>

                {/* 3. Native SegWit v0 */}
                <div className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                      3. Native SegWit v0 (P2WPKH · Bech32)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('p2wpkh', derived.p2wpkh.address)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'p2wpkh' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'p2wpkh' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/40 p-2.5 font-mono text-xs break-all text-slate-900 dark:text-slate-100 font-semibold">
                    {derived.p2wpkh.address}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      HRP: {derived.p2wpkh.hrp} · Witness v0 · Checksum:{' '}
                      {derived.p2wpkh.checksumChars}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckAddressInput(derived.p2wpkh.address);
                        setActiveTab('typo-check');
                      }}
                      className="text-sky-800 dark:text-sky-300 font-medium hover:underline cursor-pointer"
                    >
                      Uji typo
                    </button>
                  </div>
                </div>

                {/* 4. Taproot v1 */}
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      4. Taproot v1 (P2TR · Bech32m)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('p2tr', derived.p2tr.bech32m.address)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'p2tr' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedKey === 'p2tr' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-2.5 font-mono text-xs break-all text-slate-900 dark:text-slate-100 font-semibold">
                    {derived.p2tr.bech32m.address}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      HRP: {derived.p2tr.bech32m.hrp} · Witness v1 · Checksum:{' '}
                      {derived.p2tr.bech32m.checksumChars}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckAddressInput(derived.p2tr.bech32m.address);
                        setActiveTab('typo-check');
                      }}
                      className="text-amber-800 dark:text-amber-300 font-medium hover:underline cursor-pointer"
                    >
                      Uji typo
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3 Focused Experiment Tabs */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 pt-4 sm:px-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Pilih Eksperimen Mekanisme Alamat (geser ke samping di HP):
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
                1. Animasi Proses Encoding
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('typo-check')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'typo-check'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                2. Uji Deteksi Salah Ketik (Checksum)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('anatomy')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'anatomy'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                3. Bedah Lapisan Pembuatan Alamat
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('comparison')}
                className={`rounded-t-lg border border-b-0 px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'comparison'
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                4. Tabel Perbandingan 4 Format
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === 'animation' && derived.valid && (
              <AddressEncodingAnimation bundle={derived} />
            )}

            {/* TAB 1: TYPO CHECKER */}
            {activeTab === 'typo-check' && (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Bagaimana Checksum Menyelamatkan Bitcoin dari Salah Ketik?
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Coba ubah 1 huruf saja pada alamat di bawah ini—wallet langsung mendeteksi
                      kesalahannya lewat checksum.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSimulateTypo}
                    className="self-start rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Simulasi Salah Ketik 1 Huruf
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Alamat untuk diperiksa checksum-nya"
                  value={checkAddressInput}
                  onChange={(e) => setCheckAddressInput(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                />

                {checkResult.status === 'valid' && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 flex items-start gap-3">
                    <ShieldCheck
                      className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                      <div className="font-bold text-sm">
                        Alamat Sah ({checkResult.format})
                      </div>
                      <div className="mt-1">{checkResult.message}</div>
                    </div>
                  </div>
                )}

                {checkResult.status === 'invalid' && (
                  <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/40 p-4 flex items-start gap-3">
                    <XCircle className="h-5 w-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-xs leading-relaxed text-red-950 dark:text-red-100">
                      <div className="font-bold text-sm">
                        Alamat Ditolak oleh Wallet!
                      </div>
                      <div className="mt-1">{checkResult.message}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ANATOMY STEP BY STEP */}
            {activeTab === 'anatomy' && derived.valid && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Isi Data Mentah di Balik Alamat Pilihan Anda
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Pilih salah satu jenis alamat untuk melihat langkah penyusunannya dari byte
                      mentah hingga menjadi teks alamat.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1">
                    {(
                      [
                        ['p2pkh', 'Legacy'],
                        ['p2sh', 'P2SH-SegWit'],
                        ['p2wpkh', 'Native SegWit'],
                        ['p2tr', 'Taproot'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAnatomyType(key)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          anatomyType === key
                            ? 'bg-slate-900 dark:bg-slate-950 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {anatomyType === 'p2pkh' && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">1. Version Byte</div>
                      <div className="mt-1 font-mono text-sm font-bold text-amber-800 dark:text-amber-300">
                        0x{derived.p2pkh.versionByteHex}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Menandakan P2PKH pada jaringan {network}.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        2. HASH160(PubKey) · 20 Byte
                      </div>
                      <div className="mt-1 font-mono text-xs break-all text-slate-800 dark:text-slate-200">
                        {derived.p2pkh.payloadHex}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        3. Checksum SHA-256d (4 Byte)
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        {derived.p2pkh.checksumHex}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Lalu ketiganya diubah ke teks Base58.
                      </p>
                    </div>
                  </div>
                )}

                {anatomyType === 'p2sh' && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        1. Redeem Script (22 Byte)
                      </div>
                      <div className="mt-1 font-mono text-xs break-all text-slate-800 dark:text-slate-200">
                        <span className="font-bold text-amber-800 dark:text-amber-300">0014</span>
                        {derived.p2shNestedSegwit.redeemScriptHex.slice(4)}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        OP_0 (00) + panjang 20 byte (14) + HASH160(pubkey).
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        2. HASH160(Redeem Script)
                      </div>
                      <div className="mt-1 font-mono text-xs break-all text-slate-800 dark:text-slate-200">
                        {derived.p2shNestedSegwit.scriptHashHex}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        3. Prefix 0x{derived.p2shNestedSegwit.base58.versionByteHex} + Checksum
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        {derived.p2shNestedSegwit.base58.checksumHex}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Diubah ke Base58 menjadi awalan 3... (mainnet).
                      </p>
                    </div>
                  </div>
                )}

                {anatomyType === 'p2wpkh' && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        1. HRP &amp; Witness Version
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-sky-900 dark:text-sky-200">
                        {derived.p2wpkh.hrp}1 · v0 (q)
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Memakai standar Bech32 (konstanta 1).
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        2. Witness Program (20 Byte → {derived.p2wpkh.fiveBitWordsCount} kata 5-bit)
                      </div>
                      <div className="mt-1 font-mono text-xs break-all text-slate-800 dark:text-slate-200">
                        {derived.p2wpkh.programHex}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        3. Checksum PolyMod (6 Huruf)
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        {derived.p2wpkh.checksumChars}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Diletakkan di 6 karakter paling ujung alamat.
                      </p>
                    </div>
                  </div>
                )}

                {anatomyType === 'p2tr' && (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        1. Internal x-only &amp; TapTweak
                      </div>
                      <div className="mt-1 font-mono text-[11px] break-all text-slate-700 dark:text-slate-300">
                        tweak: {derived.p2tr.tweak.tweakHex}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Tagged hash SHA-256(&ldquo;TapTweak&rdquo;).
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        2. Tweaked PubKey Q = P + t·G (32 Byte)
                      </div>
                      <div className="mt-1 font-mono text-xs break-all text-amber-900 dark:text-amber-200">
                        {derived.p2tr.tweak.tweakedPubkeyXOnlyHex}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        3. Bech32m v1 · Checksum 6 Huruf
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        {derived.p2tr.bech32m.checksumChars}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Konstanta Bech32m (0x2bc830a3), awalan bc1p...
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: COMPARISON TABLE */}
            {activeTab === 'comparison' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Format</th>
                      <th className="py-2.5 pr-4 font-semibold">Awalan Mainnet</th>
                      <th className="py-2.5 pr-4 font-semibold">Encoding &amp; Checksum</th>
                      <th className="py-2.5 pr-4 font-semibold">Ukuran Data Inti</th>
                      <th className="py-2.5 font-semibold">Catatan Praktis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">Legacy (P2PKH)</td>
                      <td className="py-3 pr-4 font-mono">1...</td>
                      <td className="py-3 pr-4">Base58Check (4 byte SHA-256d)</td>
                      <td className="py-3 pr-4 font-mono">20 byte</td>
                      <td className="py-3">Kompatibel di semua tempat, tetapi biaya transaksi termahal.</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">Nested SegWit (P2SH)</td>
                      <td className="py-3 pr-4 font-mono">3...</td>
                      <td className="py-3 pr-4">Base58Check (4 byte SHA-256d)</td>
                      <td className="py-3 pr-4 font-mono">20 byte (script hash)</td>
                      <td className="py-3">Jembatan lama agar wallet tua bisa mengirim ke SegWit.</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-sky-900 dark:text-sky-200">Native SegWit (P2WPKH)</td>
                      <td className="py-3 pr-4 font-mono">bc1q...</td>
                      <td className="py-3 pr-4">Bech32 (BIP 173, 6 huruf)</td>
                      <td className="py-3 pr-4 font-mono">20 byte</td>
                      <td className="py-3">Standar populer saat ini: murah, huruf kecil, anti-typo kuat.</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-amber-900 dark:text-amber-200">Taproot (P2TR)</td>
                      <td className="py-3 pr-4 font-mono">bc1p...</td>
                      <td className="py-3 pr-4">Bech32m (BIP 350, 6 huruf)</td>
                      <td className="py-3 pr-4 font-mono">32 byte (tweaked key)</td>
                      <td className="py-3">Generasi terbaru: Schnorr, privasi multisig, efisien.</td>
                    </tr>
                  </tbody>
                </table>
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
          Buka lembar hitung: payload, checksum, dan alamat →
        </a>
      </div>
    </section>
  );
}
