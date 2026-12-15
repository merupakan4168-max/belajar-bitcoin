import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, ArrowRight } from 'lucide-react';
import { convertBits, FullAddressBundle } from '../../crypto/address';
import { hexToBytes } from '../../crypto/hash';

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

interface AddressEncodingAnimationProps {
  bundle: FullAddressBundle;
}

type Mode = 'bech32' | 'base58';
type StepIdx = 0 | 1 | 2 | 3;

export function AddressEncodingAnimation({ bundle }: AddressEncodingAnimationProps) {
  const [mode, setMode] = useState<Mode>('bech32');
  const [step, setStep] = useState<StepIdx>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= 3) {
          setIsPlaying(false);
          return 3;
        }
        return (prev + 1) as StepIdx;
      });
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  // Real first 5 bytes (40 bits) -> 8 x 5-bit groups for Bech32 P2WPKH
  const bech32Preview = useMemo(() => {
    const progBytes = hexToBytes(bundle.p2wpkh.programHex).bytes ?? new Uint8Array(20);
    const first5 = progBytes.slice(0, 5);
    const bitString = Array.from(first5)
      .map((b) => b.toString(2).padStart(8, '0'))
      .join('');
    const fiveBitGroups = convertBits(first5, 8, 5, false) ?? [];
    const mappedChars = fiveBitGroups.map((v) => BECH32_CHARSET[v]);
    return { first5, bitString, fiveBitGroups, mappedChars };
  }, [bundle.p2wpkh.programHex]);

  // Real Base58 modulo-58 steps on the 25-byte Legacy payload + checksum
  const base58Preview = useMemo(() => {
    const fullHex =
      bundle.p2pkh.versionByteHex + bundle.p2pkh.payloadHex + bundle.p2pkh.checksumHex;
    let num = BigInt('0x' + fullHex);
    const divisions: { remainder: number; char: string; quotientPreview: string }[] = [];
    for (let i = 0; i < 4 && num > 0n; i++) {
      const rem = Number(num % 58n);
      const q = num / 58n;
      divisions.push({
        remainder: rem,
        char: BASE58_ALPHABET[rem],
        quotientPreview: q.toString(16).slice(0, 12) + '...',
      });
      num = q;
    }
    return { divisions };
  }, [bundle.p2pkh]);

  const titles =
    mode === 'bech32'
      ? [
          {
            title: 'Tahap 1 · Data Inti 20 Byte (160 Bit)',
            desc: 'Wallet mengambil 20 byte HASH160. Komputer menyimpannya sebagai kelompok 8-bit.',
          },
          {
            title: 'Tahap 2 · Potong Ulang 8-Bit Menjadi 5-Bit',
            desc: 'Bech32 memakai 32 simbol huruf/angka, jadi setiap simbol hanya menampung 5 bit. Contoh: 5 byte pertama (40 bit) dipotong pas menjadi 8 kelompok 5-bit.',
          },
          {
            title: 'Tahap 3 · Ubah Angka 5-Bit ke Huruf Bech32',
            desc: 'Setiap angka 0–31 dicocokkan dengan tabel alfabet Bech32 (qpzry9x8gf2tvdw0s3jn54khce6mua7l).',
          },
          {
            title: 'Tahap 4 · Tempel Awalan HRP + Versi + 6 Huruf Checksum',
            desc: 'Awalan jaringan (bc1), penanda versi 0 (q), seluruh huruf data, dan 6 huruf checksum PolyMod digabung menjadi alamat final.',
          },
        ]
      : [
          {
            title: 'Tahap 1 · Gabung Version Byte + Payload 20 Byte',
            desc: `Byte penanda versi (0x${bundle.p2pkh.versionByteHex}) ditempel di depan 20 byte HASH160 menjadi 21 byte.`,
          },
          {
            title: 'Tahap 2 · Hitung Checksum 4 Byte via SHA-256d',
            desc: '21 byte tadi di-hash dua kali (SHA-256d), lalu 4 byte paling depannya ditempel di ujung belakang (total 25 byte).',
          },
          {
            title: 'Tahap 3 · Bagi Berulang dengan 58 (Modulo 58)',
            desc: 'Seluruh 25 byte dianggap satu angka raksasa lalu dibagi 58 berulang kali. Sisa baginya (0–57) menentukan huruf dari belakang ke depan.',
          },
          {
            title: 'Tahap 4 · Petakan ke Alfabet Base58 (Tanpa 0, O, I, l)',
            desc: 'Byte 0x00 di paling depan otomatis menjadi awalan "1", dan sisa baginya dipetakan ke 58 karakter aman hingga terbentuk alamat final.',
          },
        ];

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('bech32');
                setStep(0);
                setIsPlaying(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mode === 'bech32'
                  ? 'bg-slate-900 dark:bg-slate-950 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Alur Bech32 (8-bit → 5-bit)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('base58');
                setStep(0);
                setIsPlaying(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                mode === 'base58'
                  ? 'bg-slate-900 dark:bg-slate-950 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Alur Base58Check (÷ 58)
            </button>
          </div>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Reset animasi"
            onClick={() => {
              setIsPlaying(false);
              setStep(0);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Tahap sebelumnya"
            onClick={() => {
              setIsPlaying(false);
              setStep((s) => Math.max(0, s - 1) as StepIdx);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (step >= 3 && !isPlaying) setStep(0);
              setIsPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Putar Animasi</span>
              </>
            )}
          </button>
          <button
            type="button"
            aria-label="Tahap berikutnya"
            onClick={() => {
              setIsPlaying(false);
              setStep((s) => Math.min(3, s + 1) as StepIdx);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Step selector */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {([0, 1, 2, 3] as StepIdx[]).map((idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStep(idx);
            }}
            className={`min-h-[38px] rounded-lg border px-2 py-2 text-center text-[11px] font-medium cursor-pointer ${
              step === idx
                ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 font-semibold'
                : step > idx
                  ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            Tahap {idx + 1}
          </button>
        ))}
      </div>

      {/* Animated Stage */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 sm:p-5 min-h-[235px] flex flex-col justify-between space-y-4">
        <div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{titles[step].title}</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{titles[step].desc}</p>
        </div>

        <AnimatePresence mode="wait">
          {mode === 'bech32' && step === 0 && (
            <motion.div
              key="b32-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                5 Byte Pertama dari Program Witness (masing-masing 8 bit):
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from(bech32Preview.first5).map((b, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.06 }}
                    className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 px-3 py-2 text-center"
                  >
                    <div className="font-mono text-xs font-bold text-sky-900 dark:text-sky-200">
                      0x{b.toString(16).padStart(2, '0')}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                      {b.toString(2).padStart(8, '0')}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'bech32' && step === 1 && (
            <motion.div
              key="b32-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                40 Bit yang Sama Dipotong Ulang Menjadi 8 Kelompok 5-Bit (8 × 5 = 40 bit):
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {bech32Preview.fiveBitGroups.map((val, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/35 p-2 text-center"
                  >
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                      {val.toString(2).padStart(5, '0')}
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-amber-900 dark:text-amber-200">
                      = {val}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'bech32' && step === 2 && (
            <motion.div
              key="b32-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Pemetaan Angka 5-Bit (0–31) → Karakter Bech32:
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {bech32Preview.fiveBitGroups.map((val, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/35 p-2 text-center"
                  >
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">indeks {val}</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-emerald-900 dark:text-emerald-200">
                      {bech32Preview.mappedChars[i]}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'bech32' && step === 3 && (
            <motion.div
              key="b32-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                <span className="rounded bg-slate-900 dark:bg-slate-950 px-2 py-1 text-white font-bold">
                  {bundle.p2wpkh.hrp}1
                </span>
                <span className="rounded bg-sky-100 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-700 px-2 py-1 text-sky-900 dark:text-sky-200 font-bold">
                  q (v0)
                </span>
                <span className="rounded bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700 px-2 py-1 text-amber-900 dark:text-amber-200 break-all">
                  {bundle.p2wpkh.address.slice(bundle.p2wpkh.hrp.length + 2, -6)}
                </span>
                <span className="rounded bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-400 px-2 py-1 text-emerald-950 dark:text-emerald-100 font-bold">
                  {bundle.p2wpkh.checksumChars} (checksum)
                </span>
              </div>
              <div className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 break-all">
                Hasil: {bundle.p2wpkh.address}
              </div>
            </motion.div>
          )}

          {mode === 'base58' && step === 0 && (
            <motion.div
              key="b58-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-2 font-mono text-xs"
            >
              <span className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 font-bold text-amber-900 dark:text-amber-200">
                0x{bundle.p2pkh.versionByteHex} (Version)
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/35 px-3 py-2 text-sky-900 dark:text-sky-200 break-all">
                {bundle.p2pkh.payloadHex} (20 byte HASH160)
              </span>
            </motion.div>
          )}

          {mode === 'base58' && step === 1 && (
            <motion.div
              key="b58-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-2 font-mono text-xs"
            >
              <span className="rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-2.5 py-1.5 font-bold text-amber-900 dark:text-amber-200">
                {bundle.p2pkh.versionByteHex}
              </span>
              <span className="rounded border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/35 px-2.5 py-1.5 text-sky-900 dark:text-sky-200 break-all">
                {bundle.p2pkh.payloadHex}
              </span>
              <motion.span
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="rounded border border-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 px-2.5 py-1.5 font-bold text-emerald-950 dark:text-emerald-100"
              >
                + {bundle.p2pkh.checksumHex} (4 byte checksum)
              </motion.span>
            </motion.div>
          )}

          {mode === 'base58' && step === 2 && (
            <motion.div
              key="b58-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                4 Pembagian Pertama (Modulo 58 → Menghasilkan 4 Huruf Terakhir dari Kanan):
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {base58Preview.divisions.map((div, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs"
                  >
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Langkah ÷58 #{i + 1}</div>
                    <div className="mt-0.5 text-slate-700 dark:text-slate-300">Sisa: {div.remainder}</div>
                    <div className="mt-0.5 font-bold text-amber-900 dark:text-amber-200">Huruf: &ldquo;{div.char}&rdquo;</div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'base58' && step === 3 && (
            <motion.div
              key="b58-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Seluruh hasil sisa bagi disusun terbalik ditambah{' '}
                <strong className="font-mono">{bundle.p2pkh.leadingZeroCount}</strong> angka{' '}
                <code className="font-mono">1</code> di awal (untuk byte 0x00 di depan):
              </div>
              <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-3 font-mono text-sm font-bold text-slate-900 dark:text-slate-100 break-all">
                {bundle.p2pkh.address}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
