import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, ArrowRight } from 'lucide-react';
import {
  bytesToHex,
  computeAvalancheDiff,
  hash160,
  sha256,
  sha256d,
} from '../../crypto/hash';

interface HashFlowAnimationProps {
  bytesA: Uint8Array;
  bytesB: Uint8Array;
  labelA: string;
  labelB: string;
}

type StageStep = 0 | 1 | 2 | 3 | 4;

const STAGE_TITLES: Record<StageStep, { title: string; desc: string }> = {
  0: {
    title: 'Tahap 1 · Data Masuk sebagai Byte',
    desc: 'Komputer membaca Input A dan Input B sebagai deretan byte. Perhatikan selisih kecil di input (kotak oranye).',
  },
  1: {
    title: 'Tahap 2 · Penggenapan Blok (Padding 64 Byte)',
    desc: 'Kedua input ditempeli penanda 0x80, angka nol, dan panjang pesan agar pas kelipatan 64 byte.',
  },
  2: {
    title: 'Tahap 3 · Hasil SHA-256 Pertama (Efek Longsor)',
    desc: 'Selisih 1 bit pada input menyebar ke seluruh 32 byte hasil SHA-256—sekitar separuh bit berubah total.',
  },
  3: {
    title: 'Tahap 4A · SHA-256d & Pembalikan Byte Explorer',
    desc: 'Untuk ID Blok dan ID Transaksi, SHA-256 dijalankan sekali lagi lalu urutan byte dibalik.',
  },
  4: {
    title: 'Tahap 4B · HASH160 (Menyusut Jadi 20 Byte)',
    desc: 'Untuk Alamat Bitcoin, hasil SHA-256 diringkas lewat RIPEMD-160 sehingga panjangnya turun dari 32 menjadi 20 byte.',
  },
};

export function HashFlowAnimation({
  bytesA,
  bytesB,
  labelA,
  labelB,
}: HashFlowAnimationProps) {
  const [stage, setStage] = useState<StageStep>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const resA = useMemo(() => sha256d(bytesA), [bytesA]);
  const resB = useMemo(() => sha256(bytesB), [bytesB]);
  const h160A = useMemo(() => hash160(bytesA), [bytesA]);
  const diff = useMemo(
    () => computeAvalancheDiff(resA.firstPass.digestBytes, resB),
    [resA.firstPass.digestBytes, resB]
  );

  // Compare input bytes up to max len (capped at 16 visible preview bytes)
  const previewLen = Math.min(Math.max(bytesA.length, bytesB.length, 1), 16);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStage((prev) => {
        if (prev >= 4) {
          setIsPlaying(false);
          return 4;
        }
        return (prev + 1) as StageStep;
      });
    }, 1600);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const rawBytes32 = resA.secondPass.digestBytes;
  const reversedBytes32 = useMemo(() => [...rawBytes32].reverse(), [rawBytes32]);

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Animasi Alur Matematika Hash (Langkah demi Langkah)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Tekan <strong>Putar</strong> untuk melihat perjalanan byte dari input hingga menjadi
            SHA-256d dan HASH160.
          </p>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Reset animasi ke tahap 1"
            onClick={() => {
              setIsPlaying(false);
              setStage(0);
            }}
            className="rounded-lg border border-line dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Tahap sebelumnya"
            onClick={() => {
              setIsPlaying(false);
              setStage((s) => Math.max(0, s - 1) as StageStep);
            }}
            className="rounded-lg border border-line dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (stage >= 4 && !isPlaying) setStage(0);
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
              setStage((s) => Math.min(4, s + 1) as StageStep);
            }}
            className="rounded-lg border border-line dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Stage Stepper Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5">
        {([0, 1, 2, 3, 4] as StageStep[]).map((idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStage(idx);
            }}
            className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-2 text-center text-[11px] font-medium transition-colors cursor-pointer sm:px-2 ${
              stage === idx
                ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 font-semibold'
                : stage > idx
                  ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            Tahap {idx + 1}
          </button>
        ))}
      </div>

      {/* Active Stage Canvas */}
      <div className="rounded-xl border border-line dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 sm:p-5 min-h-[250px] flex flex-col justify-between space-y-4">
        <div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{STAGE_TITLES[stage].title}</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {STAGE_TITLES[stage].desc}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {/* STAGE 0: INPUT BYTES DIFF */}
          {stage === 0 && (
            <motion.div
              key="stage-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Input A ({labelA || 'kosong'} · {bytesA.length} byte)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: previewLen }).map((_, i) => {
                    const bA = bytesA[i];
                    const bB = bytesB[i];
                    const differs = bA !== bB;
                    return (
                      <motion.span
                        key={i}
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: i * 0.025 }}
                        className={`rounded border px-2 py-1 font-mono text-xs tabular-nums ${
                          differs
                            ? 'border-amber-500 bg-amber-100 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {bA !== undefined ? bA.toString(16).padStart(2, '0') : '--'}
                      </motion.span>
                    );
                  })}
                  {bytesA.length > 16 && (
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 self-center">
                      +{bytesA.length - 16} byte lagi
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Input B ({labelB || 'kosong'} · {bytesB.length} byte)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: previewLen }).map((_, i) => {
                    const bA = bytesA[i];
                    const bB = bytesB[i];
                    const differs = bA !== bB;
                    return (
                      <motion.span
                        key={i}
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: i * 0.025 }}
                        className={`rounded border px-2 py-1 font-mono text-xs tabular-nums ${
                          differs
                            ? 'border-amber-500 bg-amber-100 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {bB !== undefined ? bB.toString(16).padStart(2, '0') : '--'}
                      </motion.span>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STAGE 1: PADDING ANIMATION */}
          {stage === 1 && (
            <motion.div
              key="stage-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 }}
                  className="rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/35 px-3 py-2 font-mono text-sky-900 dark:text-sky-200"
                >
                  Data Asli ({bytesA.length} byte)
                </motion.div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 }}
                  className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 font-mono font-bold text-amber-900 dark:text-amber-200"
                >
                  + 0x80 (1 byte)
                </motion.div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 font-mono text-slate-700 dark:text-slate-300"
                >
                  + 0x00 ({resA.firstPass.paddedBytes.filter((b) => b.role === 'zero').length} byte)
                </motion.div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.65 }}
                  className="rounded-lg border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/35 px-3 py-2 font-mono font-semibold text-emerald-900 dark:text-emerald-200"
                >
                  + Panjang Bit (8 byte)
                </motion.div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Total pas menjadi{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {resA.firstPass.paddedBytes.length} byte
                </strong>{' '}
                ({resA.firstPass.blocks.length} blok × 64 byte) sehingga siap diacak selama 64
                putaran SHA-256.
              </div>
            </motion.div>
          )}

          {/* STAGE 2: AVALANCHE WAVE */}
          {stage === 2 && (
            <motion.div
              key="stage-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Perbandingan 32 Byte Hasil SHA-256 (Input A vs Input B)
                  </span>
                  <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                    {diff.changedBits} / {diff.totalBits} bit berubah ({diff.percentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
                  {Array.from(resA.firstPass.digestBytes).map((bA, i) => {
                    const bB = resB[i];
                    const changed = bA !== bB;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.02, duration: 0.18 }}
                        className={`rounded border py-1 text-center font-mono text-[11px] tabular-nums ${
                          changed
                            ? 'border-amber-400 bg-amber-100 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {bA.toString(16).padStart(2, '0')}
                      </motion.div>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Kotak oranye menandakan byte hasil SHA-256(Input A) berbeda dari SHA-256(Input B).
                </div>
              </div>
            </motion.div>
          )}

          {/* STAGE 3: SHA-256D & BYTE REVERSAL */}
          {stage === 3 && (
            <motion.div
              key="stage-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="rounded-lg border border-line dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  1. Hasil SHA-256 Kedua (Urutan Memori Asli, kiri → kanan)
                </div>
                <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                  {Array.from(rawBytes32).map((b, i) => {
                    const isTailZero = i >= 27 && b === 0;
                    return (
                      <motion.span
                        key={i}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.015 }}
                        className={`rounded px-1.5 py-0.5 border tabular-nums ${
                          isTailZero
                            ? 'border-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 font-bold'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {b.toString(16).padStart(2, '0')}
                      </motion.span>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  2. Dibalik untuk Tampilan Explorer (Byte #31 pindah ke posisi #0!)
                </div>
                <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                  {reversedBytes32.map((b, i) => {
                    const isLeadingZero = i < 5 && b === 0;
                    return (
                      <motion.span
                        key={i}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 + i * 0.018 }}
                        className={`rounded px-1.5 py-0.5 border tabular-nums ${
                          isLeadingZero
                            ? 'border-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 font-bold'
                            : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {b.toString(16).padStart(2, '0')}
                      </motion.span>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STAGE 4: HASH160 SHRINKING 32 -> 20 BYTES */}
          {stage === 4 && (
            <motion.div
              key="stage-4"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1 rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50/40 p-3">
                  <div className="text-[11px] font-semibold text-sky-900 dark:text-sky-200">
                    Masuk: SHA-256 (32 Byte)
                  </div>
                  <div className="mt-1 font-mono text-xs break-all text-slate-800 dark:text-slate-200">
                    {bytesToHex(resA.firstPass.digestBytes)}
                  </div>
                </div>

                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  className="text-center font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300 px-2 shrink-0"
                >
                  RIPEMD-160 →
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="flex-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/35 p-3"
                >
                  <div className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                    Keluar: HASH160 (Hanya 20 Byte)
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold break-all text-emerald-950 dark:text-emerald-100">
                    {h160A.ripemd160Hex}
                  </div>
                </motion.div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Ukuran data menyusut <strong>37,5%</strong> (dari 32 byte menjadi 20 byte) agar
                alamat Bitcoin lebih ringkas; batas generik collision resistance memang turun (orde ~80 bit), tetap sangat kuat untuk pemakaian Bitcoin.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
