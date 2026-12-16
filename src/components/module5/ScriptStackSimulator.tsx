import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  FastForward,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  executeBitcoinScript,
  SUPPORTED_OPCODES,
  SCRIPT_LIMITS,
  UNSUPPORTED_OPCODES,
} from '../../crypto/script';
import { MODULE5_PRESETS, ScriptPreset } from '../../data/module5Content';
import { SimulatorAudioGuide } from '../SimulatorAudioGuide';
import { bytesToHex, hexToBytes } from '../../crypto/hash';
import { parseDerSignature, verifyEcdsaRaw } from '../../crypto/signatures';
import { parseSecp256k1PublicKeyHex } from '../../crypto/secp256k1';

const VERIFIED_DEFAULT_PUBKEY_HEX =
  '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const VERIFIED_DEFAULT_MSG_HASH_HEX =
  'dc9f96cb907866cabb114fd3a2529513e14a4b484a4647808c2f0eefb1e5f8fa';
const VERIFIED_DEFAULT_DER_HEX =
  '3045022100df4ff54565cee603164b43a827c1abcdbb3ae331d7ea3916ba548e261709947702202029c125986bfc24b096ea27ac7defdd8068f44d79e644ab19bed665bdd134f801';

const QUICK_OPCODES = [
  'OP_DUP',
  'OP_HASH160',
  'OP_SHA256',
  'OP_EQUAL',
  'OP_EQUALVERIFY',
  'OP_CHECKSIG',
  'OP_DROP',
  'OP_SWAP',
  'OP_ADD',
  'OP_NUMEQUAL',
  'OP_CLTV',
  'OP_CSV',
];

export function ScriptStackSimulator() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MODULE5_PRESETS[0].id);
  const [unlockingInput, setUnlockingInput] = useState<string>(MODULE5_PRESETS[0].unlockingScript);
  const [lockingInput, setLockingInput] = useState<string>(MODULE5_PRESETS[0].lockingScript);
  const [locktime, setLocktime] = useState<number>(MODULE5_PRESETS[0].defaultLocktime);
  const [simulateValidSig, setSimulateValidSig] = useState<boolean>(true);
  const [signatureMode, setSignatureMode] = useState<'educational' | 'verified'>('educational');
  const [verifiedPubkeyHex, setVerifiedPubkeyHex] = useState<string>(VERIFIED_DEFAULT_PUBKEY_HEX);
  const [verifiedMsgHashHex, setVerifiedMsgHashHex] = useState<string>(
    VERIFIED_DEFAULT_MSG_HASH_HEX
  );
  const [verifiedDerHex, setVerifiedDerHex] = useState<string>(VERIFIED_DEFAULT_DER_HEX);
  const [showEditor, setShowEditor] = useState<boolean>(false);

  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(950);

  const activePreset: ScriptPreset | undefined = MODULE5_PRESETS.find(
    (p) => p.id === selectedPresetId
  );

  const verifiedExampleStatus = useMemo(() => {
    const msg = hexToBytes(verifiedMsgHashHex.trim()).bytes;
    const der = hexToBytes(verifiedDerHex.trim()).bytes;
    const pk = parseSecp256k1PublicKeyHex(verifiedPubkeyHex.trim());
    if (!msg || msg.length !== 32) return { ok: false, message: 'Hash pesan harus tepat 32 byte hex.' };
    if (!der) return { ok: false, message: 'Tanda tangan DER bukan hex valid.' };
    const parsed = parseDerSignature(der);
    if (!parsed) return { ok: false, message: 'Tanda tangan DER tidak valid (strict DER).' };
    if (!pk.valid || !pk.point) return { ok: false, message: pk.error ?? 'Kunci publik tidak valid.' };
    const ok = verifyEcdsaRaw(msg, parsed.r, parsed.s, pk.point);
    return {
      ok,
      message: ok
        ? 'Contoh valid: verifikasi ECDSA nyata terhadap hash 32-byte ini lolos.'
        : 'Contoh tidak lolos verifikasi: signature/pubkey/hash tidak cocok.',
    };
  }, [verifiedPubkeyHex, verifiedMsgHashHex, verifiedDerHex]);

  const execResult = useMemo(() => {
    if (signatureMode === 'verified') {
      const msg = hexToBytes(verifiedMsgHashHex.trim()).bytes;
      return executeBitcoinScript(unlockingInput, lockingInput, {
        locktime,
        sequence: 0xfffffffd,
        simulateValidSig: false,
        signatureMode: 'verified',
        verifySignature: (sigBytes: Uint8Array, pubkeyBytes: Uint8Array) => {
          if (!msg || msg.length !== 32) return false;
          const parsed = parseDerSignature(sigBytes);
          if (!parsed) return false;
          const pk = parseSecp256k1PublicKeyHex(bytesToHex(pubkeyBytes));
          if (!pk.valid || !pk.point) return false;
          return verifyEcdsaRaw(msg, parsed.r, parsed.s, pk.point);
        },
      });
    }
    return executeBitcoinScript(unlockingInput, lockingInput, {
      locktime,
      sequence: 0xfffffffd,
      simulateValidSig,
      signatureMode: 'educational',
    });
  }, [
    unlockingInput,
    lockingInput,
    locktime,
    simulateValidSig,
    signatureMode,
    verifiedMsgHashHex,
  ]);

  const maxStepIdx = Math.max(0, execResult.steps.length - 1);
  const safeStepIdx = Math.min(currentStepIdx, maxStepIdx);
  const currentStep = execResult.steps[safeStepIdx] ?? null;

  useEffect(() => {
    if (!isPlaying) return;
    if (safeStepIdx >= maxStepIdx) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCurrentStepIdx((prev) => Math.min(maxStepIdx, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeStepIdx, maxStepIdx, speedMs]);

  const handleSelectPreset = (preset: ScriptPreset) => {
    setIsPlaying(false);
    setSelectedPresetId(preset.id);
    setUnlockingInput(preset.unlockingScript);
    setLockingInput(preset.lockingScript);
    setLocktime(preset.defaultLocktime);
    setSimulateValidSig(true);
    setCurrentStepIdx(0);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIdx(0);
  };

  const handleTogglePlay = () => {
    if (safeStepIdx >= maxStepIdx) {
      setCurrentStepIdx(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const isAtFinalStep = execResult.validParse && safeStepIdx === maxStepIdx;
  const hasSigOpcode = execResult.tokens.some(
    (t) =>
      t.opcode === 'OP_CHECKSIG' ||
      t.opcode === 'OP_CHECKSIGVERIFY' ||
      t.opcode === 'OP_CHECKMULTISIG' ||
      t.opcode === 'OP_CHECKMULTISIGVERIFY'
  );
  const hasCltvOpcode = execResult.tokens.some((t) => t.opcode === 'OP_CHECKLOCKTIMEVERIFY');
  const hasMultisig = execResult.tokens.some(
    (t) => t.opcode === 'OP_CHECKMULTISIG' || t.opcode === 'OP_CHECKMULTISIGVERIFY'
  );

  const toggleMultisigDummy = () => {
    setIsPlaying(false);
    setCurrentStepIdx(0);
    const trimmed = unlockingInput.trim();
    if (/^OP_0\s+/i.test(trimmed)) {
      setUnlockingInput(trimmed.replace(/^OP_0\s+/i, ''));
    } else {
      setUnlockingInput(`OP_0 ${trimmed}`);
    }
  };

  const toggleHashPuzzleWrongGuess = () => {
    setIsPlaying(false);
    setCurrentStepIdx(0);
    if (unlockingInput.trim() === '"satoshi"') {
      setUnlockingInput('"budi"');
    } else {
      setUnlockingInput('"satoshi"');
    }
  };

  const appendQuickOpcode = (op: string) => {
    setIsPlaying(false);
    setCurrentStepIdx(0);
    setShowEditor(true);
    setLockingInput((prev) => (prev.trim() ? `${prev.trim()} ${op}` : op));
  };

  return (
    <section id="simulasi" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              <Terminal className="h-4 w-4" aria-hidden="true" />
              <span>03. Simulator Eksekusi Stack Bitcoin Script</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Jalankan Opcode Langkah Demi Langkah di Atas Stack
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Pilih skenario skrip standar atau ubah langsung skripnya, lalu tekan{' '}
              <strong>Putar</strong> atau <strong>Maju 1 Langkah</strong> untuk melihat bagaimana
              setiap opcode mendorong, menyalin, meng-hash, atau mengambil data dari stack.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-800 dark:text-amber-300" aria-hidden="true" />
            <span>{showEditor ? 'Sembunyikan Editor Kustom' : 'Edit / Tulis Skrip Kustom'}</span>
          </button>
        </div>

        <SimulatorAudioGuide
          moduleLabel="Modul 05 · Bitcoin Script & Mesin Stack"
          steps={[
            {
              id: 'm5-stage1',
              title: 'Langkah 1 · Menjalankan scriptSig (Data Pembuka) ke Stack Kosong',
              spokenText: execResult.validParse
                ? `Mesin mulai dari tumpukan stack kosong, lalu memasukkan data dari scriptSig sepanjang ${execResult.unlockingByteLength} byte ke puncak tumpukan. Prinsipnya LIFO: item yang terakhir masuk berada di paling atas.`
                : 'Perbaiki penulisan opcode skrip Anda terlebih dahulu agar mesin dapat memproses tokennya.',
            },
            {
              id: 'm5-stage2',
              title: 'Langkah 2 · Mengeksekusi Opcode scriptPubKey Satu per Satu',
              spokenText: currentStep
                ? `Pada langkah ke-${safeStepIdx} dari ${maxStepIdx} yang sedang Anda lihat, aksi yang berjalan adalah ${currentStep.actionTitle}. ${currentStep.actionDetail} Saat ini tersisa ${currentStep.stackAfter.length} elemen di atas stack.`
                : 'Setiap opcode seperti OP_DUP, OP_HASH160, atau OP_EQUALVERIFY mengambil data teratas dan mengembalikan hasilnya ke puncak stack.',
            },
            {
              id: 'm5-stage3',
              title: 'Langkah 3 · Pemeriksaan Akhir CLEANSTACK',
              spokenText: execResult.validParse
                ? execResult.success
                  ? 'Pada akhir seluruh skrip ini, eksekusi dinyatakan SAH karena tidak ada error dan stack tepat menyisakan satu elemen bernilai TRUE.'
                  : `Pada skrip ini, eksekusi akhirnya DITOLAK dengan kode ${execResult.finalErrorCode ?? 'GAGAL'}. Anda dapat menekan tombol Putar Otomatis untuk melihat di langkah mana skrip berhenti.`
                : 'Setelah semua instruksi selesai, stack akhir harus tepat menyisakan 1 nilai TRUE saja tanpa sisa data lain.',
            },
          ]}
          bitcoinComparison="Simulator stack ini adalah replika edukasi EvalScript (bukan Bitcoin Core): opcode hash, CScriptNum little-endian bertanda, OP_CLTV BIP 65, OP_CSV BIP 112, dan pengecekan dummy OP_0 BIP 147 berjalan nyata. OP_CHECKSIG punya dua mode yang dipilih eksplisit: Mode Edukasi memakai saklar simulasi (struktur DER dan titik kurva diperiksa, hasil ditentukan saklar), sedangkan Mode Verified ECDSA memeriksa tanda tangan DER secara kriptografis nyata terhadap hash pesan 32-byte yang Anda masukkan sendiri — bukan sighash otomatis dari sebuah transaksi. BigInt di halaman ini tetap tidak constant-time dan hanya untuk pembelajaran."
        />

        {/* Preset Selector */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {MODULE5_PRESETS.map((preset) => {
            const isSelected = preset.id === selectedPresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 hover:border-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="text-xs font-bold">{preset.label}</div>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    isSelected ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {preset.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Interactive Script Editor (optional or always toggleable) */}
        {showEditor && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="script-sig-input"
                  className="block text-xs font-semibold text-amber-900 dark:text-amber-200"
                >
                  1. scriptSig / Unlocking Script (Data Pembuka dari Input)
                </label>
                <textarea
                  id="script-sig-input"
                  rows={2}
                  value={unlockingInput}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentStepIdx(0);
                    setUnlockingInput(e.target.value);
                  }}
                  spellCheck={false}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-amber-700 focus:outline-none"
                  placeholder='Contoh: "satoshi" atau 3 4'
                />
              </div>

              <div>
                <label
                  htmlFor="script-pubkey-input"
                  className="block text-xs font-semibold text-sky-900 dark:text-sky-200"
                >
                  2. scriptPubKey / Locking Script (Syarat Pengunci di Output)
                </label>
                <textarea
                  id="script-pubkey-input"
                  rows={2}
                  value={lockingInput}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentStepIdx(0);
                    setLockingInput(e.target.value);
                  }}
                  spellCheck={false}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-sky-700 focus:outline-none"
                  placeholder="Contoh: OP_ADD 7 OP_NUMEQUAL"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mr-1">
                Sisipkan ke scriptPubKey:
              </span>
              {QUICK_OPCODES.map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => appendQuickOpcode(op)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {op}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Contextual Experiment Controls (Test Real Bitcoin Rules!) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {hasSigOpcode && (
              <div className="w-full min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Mode tanda tangan:
                  </span>
                  <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Mode tanda tangan">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentStepIdx(0);
                        setSignatureMode('educational');
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-w-0 ${
                        signatureMode === 'educational'
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Mode Edukasi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentStepIdx(0);
                        setSignatureMode('verified');
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-w-0 ${
                        signatureMode === 'verified'
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Mode Verified ECDSA
                    </button>
                  </div>
                </div>

                {signatureMode === 'educational' ? (
                  <label className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulateValidSig}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setSimulateValidSig(e.target.checked);
                      }}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-amber-700 dark:text-amber-400 focus:ring-amber-700"
                    />
                    <span>
                      Mode Edukasi — Anggap Tanda Tangan:{' '}
                      <strong className={simulateValidSig ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-700 dark:text-red-400'}>
                        {simulateValidSig ? 'Sah (True)' : 'Ditolak (False)'}
                      </strong>
                      <span className="block max-w-full text-[10px] font-normal text-slate-500 dark:text-slate-400 break-words">
                        Ini simulasi saklar, bukan verifikasi ECDSA terhadap sighash transaksi.
                      </span>
                    </span>
                  </label>
                ) : (
                  <div className="w-full min-w-0 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-3 space-y-3">
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 break-words">
                      Mode Verified memeriksa ECDSA secara nyata terhadap hash pesan 32-byte yang
                      dimasukkan di bawah (bukan sighash otomatis). Ubah satu karakter hash atau
                      tanda tangan, lalu OP_CHECKSIG akan menolak.
                    </p>
                    <div className="grid grid-cols-1 gap-3 min-w-0">
                      <label className="block min-w-0 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Kunci publik (compressed hex)
                        <input
                          value={verifiedPubkeyHex}
                          onChange={(e) => {
                            setIsPlaying(false);
                            setCurrentStepIdx(0);
                            setVerifiedPubkeyHex(e.target.value);
                          }}
                          spellCheck={false}
                          className="mt-1 w-full min-w-0 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all"
                        />
                      </label>
                      <label className="block min-w-0 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Hash pesan (32 byte hex)
                        <input
                          value={verifiedMsgHashHex}
                          onChange={(e) => {
                            setIsPlaying(false);
                            setCurrentStepIdx(0);
                            setVerifiedMsgHashHex(e.target.value);
                          }}
                          spellCheck={false}
                          className="mt-1 w-full min-w-0 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all"
                        />
                      </label>
                      <label className="block min-w-0 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Tanda tangan DER (hex, boleh + byte sighash)
                        <input
                          value={verifiedDerHex}
                          onChange={(e) => {
                            setIsPlaying(false);
                            setCurrentStepIdx(0);
                            setVerifiedDerHex(e.target.value);
                          }}
                          spellCheck={false}
                          className="mt-1 w-full min-w-0 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setCurrentStepIdx(0);
                          setUnlockingInput(
                            `${verifiedDerHex.trim().toUpperCase()} ${verifiedPubkeyHex.trim().toUpperCase()}`
                          );
                        }}
                        className="rounded-md border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer min-w-0"
                      >
                        Isi scriptSig contoh (DER + pubkey)
                      </button>
                      <span
                        className={`text-[11px] font-medium break-words min-w-0 ${
                          verifiedExampleStatus.ok
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-red-700 dark:text-red-300'
                        }`}
                      >
                        {verifiedExampleStatus.message}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {hasCltvOpcode && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">nLockTime Transaksi:</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setLocktime(839999);
                    setCurrentStepIdx(0);
                  }}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                    locktime === 839999
                      ? 'border-red-500 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200 font-semibold'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Blok #839.999 (Belum Matang)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setLocktime(840000);
                    setCurrentStepIdx(0);
                  }}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                    locktime >= 840000
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200 font-semibold'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Blok #840.000 (Sudah Matang)
                </button>
              </div>
            )}

            {hasMultisig && (
              <button
                type="button"
                onClick={toggleMultisigDummy}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {/^OP_0\s+/i.test(unlockingInput.trim())
                  ? 'Uji Hapus Dummy OP_0 (Picu Error BIP 147)'
                  : 'Kembalikan Dummy OP_0'}
              </button>
            )}

            {selectedPresetId === 'hash-puzzle' && (
              <button
                type="button"
                onClick={toggleHashPuzzleWrongGuess}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {unlockingInput.trim() === '"satoshi"'
                  ? 'Uji Tebakan Salah ("budi")'
                  : 'Kembalikan Tebakan Benar ("satoshi")'}
              </button>
            )}

            {!hasSigOpcode && !hasCltvOpcode && !hasMultisig && selectedPresetId !== 'hash-puzzle' && (
              <span className="text-slate-600 dark:text-slate-400">
                Tip: Klik <strong>Edit / Tulis Skrip Kustom</strong> di kanan atas untuk bereksperimen
                bebas dengan opcode lain.
              </span>
            )}
          </div>

          {activePreset && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {activePreset.notes}
            </span>
          )}
        </div>

                {/* Dokumentasi opcode yang didukung / belum didukung */}
        <details className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 text-xs min-w-0">
          <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 break-words">
            Opcode yang didukung simulator ini ({SUPPORTED_OPCODES.length}) dan yang belum
          </summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2 min-w-0">
            <div className="min-w-0">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">Didukung (dieksekusi nyata di simulator)</div>
              <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300 break-all">
                {SUPPORTED_OPCODES.join(' · ')}
              </p>
              <p className="mt-2 text-slate-500 dark:text-slate-400 break-words">
                Batas yang diterapkan: stack maks {SCRIPT_LIMITS.maxStackElements} elemen, satu
                elemen maks {SCRIPT_LIMITS.maxElementSize} byte, script gabungan maks{' '}
                {SCRIPT_LIMITS.maxScriptSize} byte. OP_CHECKSIG/OP_CHECKMULTISIG dapat memakai
                Mode Edukasi (saklar simulasi) atau Mode Verified ECDSA (verifikasi kriptografis
                nyata terhadap hash 32-byte yang dimasukkan pengguna, bukan sighash otomatis).
              </p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-red-800 dark:text-red-300">Belum didukung</div>
              <ul className="mt-1.5 space-y-1 leading-relaxed text-slate-600 dark:text-slate-300">
                {UNSUPPORTED_OPCODES.map((op) => (
                  <li key={op.name} className="break-words">
                    <span className="font-mono font-semibold">{op.name}</span>
                    {op.byte !== undefined ? ` (0x${op.byte.toString(16).padStart(2, '0')})` : ''} —{' '}
                    {op.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>

        {/* Parse Error Alert */}
        {!execResult.validParse && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 p-4 text-xs text-red-900 dark:text-red-200">
            <AlertTriangle className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold">Kesalahan Penulisan Skrip</div>
              <p className="mt-0.5">{execResult.parseError}</p>
            </div>
          </div>
        )}

        {/* Execution Token Tape + Playback Bar */}
        {execResult.validParse && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Jeda</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{safeStepIdx >= maxStepIdx ? 'Putar Ulang' : 'Putar Otomatis'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={safeStepIdx <= 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx((prev) => Math.max(0, prev - 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mundur</span>
                </button>

                <button
                  type="button"
                  disabled={safeStepIdx >= maxStepIdx}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx((prev) => Math.min(maxStepIdx, prev + 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Maju 1 Langkah</span>
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={safeStepIdx >= maxStepIdx}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx(maxStepIdx);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Akhir</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                <label className="inline-flex items-center gap-1.5">
                  <span>Kecepatan:</span>
                  <select
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value={1400}>Lambat (1,4 dtk)</option>
                    <option value={950}>Normal (0,95 dtk)</option>
                    <option value={500}>Cepat (0,5 dtk)</option>
                  </select>
                </label>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  Langkah {safeStepIdx} / {maxStepIdx}
                </span>
              </div>
            </div>

            {/* Token Ribbon */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500 inline-block" />
                  <span>scriptSig / Unlocking ({execResult.unlockingByteLength} byte)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-600 inline-block" />
                  <span>scriptPubKey / Locking ({execResult.lockingByteLength} byte)</span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {execResult.tokens.map((tok, idx) => {
                  const stepForToken = execResult.steps.find((s) => s.tokenIndex === idx);
                  const isCurrent = currentStep?.tokenIndex === idx;
                  const alreadyExecuted =
                    stepForToken !== undefined && safeStepIdx >= stepForToken.stepIndex;
                  const isErrorToken = stepForToken?.status === 'error' && isCurrent;
                  const isUnlocking = tok.section === 'unlocking';

                  let cardClass = isUnlocking
                    ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100'
                    : 'border-sky-200 dark:border-sky-800/70 bg-sky-50/50 text-sky-950 dark:text-sky-100';

                  if (isErrorToken) {
                    cardClass = 'border-red-600 bg-red-600 text-white shadow-sm';
                  } else if (isCurrent) {
                    cardClass = isUnlocking
                      ? 'border-amber-700 bg-amber-700 text-white shadow-sm ring-2 ring-amber-300'
                      : 'border-sky-700 bg-sky-700 text-white shadow-sm ring-2 ring-sky-300';
                  } else if (alreadyExecuted) {
                    cardClass = isUnlocking
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-100/70 text-amber-950 dark:text-amber-100'
                      : 'border-sky-300 dark:border-sky-700 bg-sky-100/70 text-sky-950 dark:text-sky-100';
                  }

                  const displayText =
                    tok.kind === 'opcode'
                      ? tok.opcode
                      : tok.dataLabel ?? tok.rawText.slice(0, 14);

                  return (
                    <button
                      key={tok.id}
                      type="button"
                      disabled={!stepForToken}
                      onClick={() => {
                        if (!stepForToken) return;
                        setIsPlaying(false);
                        setCurrentStepIdx(stepForToken.stepIndex);
                      }}
                      title={`Hex serialisasi: ${tok.serializedHex}`}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${cardClass}`}
                    >
                      <span className="font-semibold">{displayText}</span>
                      <span
                        className={`ml-1.5 text-[10px] ${
                          isCurrent ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {tok.kind === 'opcode'
                          ? `0x${tok.opcodeByte?.toString(16).padStart(2, '0')}`
                          : `${tok.dataBytes?.length ?? 0}B`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Stage: Stack Column (Left) + Step Explainer & Log (Right) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 pt-1">
              {/* Left Column: Animated LIFO Stack */}
              <div className="min-w-0 lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between min-h-[360px]">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Layers className="h-4 w-4 text-amber-800 dark:text-amber-300" aria-hidden="true" />
                      <span>Tumpukan Stack (LIFO)</span>
                    </div>
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                      {currentStep?.stackAfter.length ?? 0} elemen
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 min-h-[220px] justify-end rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3">
                    {(!currentStep || currentStep.stackAfter.length === 0) && (
                      <div className="my-auto text-center text-xs text-slate-500 dark:text-slate-400 py-8">
                        Stack masih kosong. Tekan <strong>Maju 1 Langkah</strong> atau{' '}
                        <strong>Putar Otomatis</strong>.
                      </div>
                    )}

                    <AnimatePresence initial={false}>
                      {currentStep &&
                        [...currentStep.stackAfter].reverse().map((item, revIdx) => {
                          const isTop = revIdx === 0;
                          return (
                            <motion.div
                              key={item.id}
                              layout
                              initial={{ opacity: 0, y: -16, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -16, scale: 0.94 }}
                              transition={{ duration: 0.22 }}
                              className={`rounded-lg border p-3 ${
                                isTop
                                  ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40 shadow-xs'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {item.label}
                                </span>
                                <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                                  {isTop ? 'PUNCAK (TOP)' : `Indeks ${currentStep.stackAfter.length - 1 - revIdx}`}
                                </span>
                              </div>
                              <div className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all">
                                {item.hex === ''
                                  ? '<0 byte kosong / FALSE>'
                                  : item.hex.length > 48
                                  ? `${item.hex.slice(0, 24)}…${item.hex.slice(-16)}`
                                  : item.hex}
                              </div>
                              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                                <span>{item.byteLength} byte</span>
                                <span
                                  className={`font-mono font-semibold ${
                                    item.isTruthy ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-700 dark:text-red-400'
                                  }`}
                                >
                                  CastToBool: {item.isTruthy ? 'TRUE' : 'FALSE'}
                                </span>
                              </div>
                            </motion.div>
                          );
                        })}
                    </AnimatePresence>
                  </div>

                  {currentStep && currentStep.altStackAfter.length > 0 && (
                    <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Altstack ({currentStep.altStackAfter.length} elemen)
                      </div>
                      <div className="space-y-1">
                        {[...currentStep.altStackAfter].reverse().map((item) => (
                          <div
                            key={item.id}
                            className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                          >
                            {item.label}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Final Result Banner at Final Step */}
                {isAtFinalStep && (
                  <div
                    className={`mt-4 rounded-lg border p-3.5 text-xs ${
                      execResult.success
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100'
                        : 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/35 text-red-950 dark:text-red-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {execResult.success ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>SKRIP SAH · Transaksi Diizinkan Membelanjakan UTXO</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0" />
                          <span>SKRIP DITOLAK · {execResult.finalErrorCode}</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 leading-relaxed">
                      {execResult.success
                        ? 'Eksekusi selesai tanpa error dan stack akhir menyisakan tepat 1 elemen bernilai TRUE (aturan CLEANSTACK terpenuhi).'
                        : execResult.finalErrorMessage}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column: Active Step Detail + Step History + Compiled Hex */}
              <div className="min-w-0 lg:col-span-7 flex flex-col gap-4">
                {currentStep && (
                  <div
                    className={`rounded-xl border p-5 ${
                      currentStep.status === 'error'
                        ? 'border-red-300 dark:border-red-700 bg-red-50/70 dark:bg-red-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                        Langkah {currentStep.stepIndex} dari {maxStepIdx}
                      </span>
                      {currentStep.token && (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {currentStep.token.section === 'unlocking'
                            ? 'scriptSig (Unlocking)'
                            : 'scriptPubKey (Locking)'}{' '}
                          · hex: {currentStep.token.serializedHex.slice(0, 20)}
                          {currentStep.token.serializedHex.length > 20 ? '…' : ''}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                      {currentStep.actionTitle}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {currentStep.actionDetail}
                    </p>
                  </div>
                )}

                {/* Execution Log */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    Jejak Langkah Eksekusi (Klik Langkah Mana Saja untuk Melompat)
                  </div>
                  <div className="mt-2.5 max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
                    {execResult.steps.map((st) => {
                      const active = st.stepIndex === safeStepIdx;
                      return (
                        <button
                          key={st.stepIndex}
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            setCurrentStepIdx(st.stepIndex);
                          }}
                          className={`flex w-full items-start justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-slate-900 bg-slate-900 dark:bg-slate-950 text-white'
                              : st.status === 'error'
                              ? 'border-red-200 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/40 text-red-950 dark:text-red-100 hover:bg-red-100/70'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <span className="font-mono font-semibold shrink-0">
                              #{st.stepIndex}
                            </span>
                            <span className="font-medium truncate">{st.actionTitle}</span>
                          </div>
                          <span
                            className={`font-mono text-[11px] shrink-0 ${
                              active ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            Stack: {st.stackAfter.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Compiled Script Bytes */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-900 dark:text-slate-100 font-semibold">
                    <span>Representasi Byte Biner di Transaksi (Hex Terkompilasi)</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      Total: {execResult.unlockingByteLength + execResult.lockingByteLength} byte
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-2.5">
                      <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        scriptSig ({execResult.unlockingByteLength} byte)
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                        {execResult.unlockingHex || '<kosong>'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/40 p-2.5">
                      <div className="text-[11px] font-semibold text-sky-900 dark:text-sky-200">
                        scriptPubKey ({execResult.lockingByteLength} byte)
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                        {execResult.lockingHex || '<kosong>'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
