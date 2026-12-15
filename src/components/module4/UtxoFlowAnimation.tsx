import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { formatSatoshisToBtc, ParsedTransaction } from '../../crypto/tx';

interface UtxoFlowAnimationProps {
  parsed: ParsedTransaction;
  knownTotalInputSat?: bigint | null;
}

type StageIdx = 0 | 1 | 2 | 3;

export function UtxoFlowAnimation({ parsed, knownTotalInputSat }: UtxoFlowAnimationProps) {
  const [stage, setStage] = useState<StageIdx>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStage((prev) => {
        if (prev >= 3) {
          setIsPlaying(false);
          return 3;
        }
        return (prev + 1) as StageIdx;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const totalOutSat = parsed.outputs.reduce((acc, o) => acc + o.valueSatoshis, 0n);
  const isCoinbaseTx = parsed.inputs.some((inp) => inp.isCoinbase);
  const feeSat =
    knownTotalInputSat !== undefined && knownTotalInputSat !== null && knownTotalInputSat >= totalOutSat
      ? knownTotalInputSat - totalOutSat
      : null;

  const titles: Record<StageIdx, { title: string; desc: string }> = {
    0: {
      title: 'Tahap 1 · Menarik UTXO Lama sebagai Input (vin)',
      desc: isCoinbaseTx
        ? 'Transaksi Coinbase tidak menghabiskan UTXO lama: prevTXID diisi 32 byte 00 untuk mencetak koin baru.'
        : 'Transaksi menunjuk UTXO lama melalui Outpoint (Prev TXID dibalik + indeks vout) dan menandainya sebagai akan dihabiskan seluruhnya.',
    },
    1: {
      title: 'Tahap 2 · Mencetak Output Baru (vout) & Nilai 8-Byte Little-Endian',
      desc: 'Dana yang dibelanjakan dipecah menjadi satu atau beberapa Output baru (penerima & kembalian). Nilai satoshi ditulis 8 byte terbalik (Little-Endian).',
    },
    2: {
      title: 'Tahap 3 · Hukum Kekekalan Nilai UTXO & Fee Penambang',
      desc: isCoinbaseTx
        ? 'Pada transaksi Coinbase Blok #0, penambang mengklaim subsidi blok awal 50 BTC.'
        : 'Seluruh satoshi yang tidak dialokasikan ke Output baru otomatis menjadi biaya penambang (Fee = Total Input − Total Output).',
    },
    3: {
      title: 'Tahap 4 · Wire Format SegWit, TXID vs WTXID, & Weight',
      desc: parsed.isSegwit
        ? 'Marker 00 01 menandai pemisahan Witness ke belakang. TXID meng-hash bagian non-witness saja; data Witness mendapat diskon weight 75%.'
        : 'Transaksi Non-SegWit tidak memiliki blok Witness terpisah sehingga TXID dan WTXID bernilai sama persis.',
    },
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Animasi Alur Matematika Transaksi &amp; UTXO
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Memvisualisasikan transaksi aktif saat ini ({parsed.totalBytes} byte ·{' '}
            {parsed.inputs.length} input → {parsed.outputs.length} output).
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Reset animasi ke tahap 1"
            onClick={() => {
              setIsPlaying(false);
              setStage(0);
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
              setStage((s) => Math.max(0, s - 1) as StageIdx);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (stage >= 3 && !isPlaying) setStage(0);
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
              setStage((s) => Math.min(3, s + 1) as StageIdx);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {([0, 1, 2, 3] as StageIdx[]).map((idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStage(idx);
            }}
            className={`min-h-[38px] rounded-lg border px-2 py-2 text-center text-[11px] font-medium transition-colors cursor-pointer ${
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

      {/* Stage Canvas */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 sm:p-5 min-h-[250px] flex flex-col justify-between space-y-4">
        <div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{titles[stage].title}</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{titles[stage].desc}</p>
        </div>

        <AnimatePresence mode="wait">
          {/* STAGE 0: INPUTS / OUTPOINTS */}
          {stage === 0 && (
            <motion.div
              key="m4-stage-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {parsed.inputs.map((inp, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <span>Input #{inp.index} (Spent)</span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      vout #{inp.isCoinbase ? 'null' : inp.voutIndex}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] break-all text-slate-700 dark:text-slate-300">
                    {inp.isCoinbase
                      ? '000000...000000 (Coinbase Mint)'
                      : `TXID: ${inp.prevTxidDisplay}`}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    nSequence: {inp.sequenceHex} · scriptSig: {inp.scriptSigBytesLen} byte
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {/* STAGE 1: OUTPUTS & 8-BYTE LE */}
          {stage === 1 && (
            <motion.div
              key="m4-stage-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {parsed.outputs.map((out, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.1 }}
                  className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    <span>Output #{out.index} (UTXO Baru)</span>
                    <span className="font-mono text-xs">{out.valueBtc}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    nValue LE: <span className="text-slate-900 dark:text-slate-100 font-semibold">{out.valueHexLE}</span>
                  </div>
                  <div className="text-[11px] text-slate-700 dark:text-slate-300 break-all">
                    <span className="font-semibold">{out.scriptType}</span>
                    {out.decodedAddress ? ` · ${out.decodedAddress}` : ''}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {/* STAGE 2: BALANCE CONSERVATION */}
          {stage === 2 && (
            <motion.div
              key="m4-stage-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 font-mono"
                >
                  <div className="text-[10px] text-amber-900 dark:text-amber-200">Total Input</div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {isCoinbaseTx
                      ? '0 BTC (Blok Subsidi Baru)'
                      : knownTotalInputSat !== undefined && knownTotalInputSat !== null
                        ? `${knownTotalInputSat.toLocaleString('id-ID')} sat (${formatSatoshisToBtc(knownTotalInputSat)})`
                        : `${parsed.inputs.length} UTXO Asal`}
                  </div>
                </motion.div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 px-3 py-2 font-mono"
                >
                  <div className="text-[10px] text-emerald-900 dark:text-emerald-200">
                    Total Output ({parsed.outputs.length} UTXO Baru)
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {totalOutSat.toLocaleString('id-ID')} sat ({formatSatoshisToBtc(totalOutSat)})
                  </div>
                </motion.div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/35 px-3 py-2 font-mono"
                >
                  <div className="text-[10px] text-sky-900 dark:text-sky-200">Biaya Penambang (Fee)</div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {isCoinbaseTx
                      ? '0 sat (Coinbase)'
                      : feeSat !== null
                        ? `${feeSat.toLocaleString('id-ID')} sat`
                        : 'Input − Output (Dicek Node via Chainstate)'}
                  </div>
                </motion.div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Node Bitcoin selalu menolak transaksi apabila total satoshi di seluruh Output
                melebihi total satoshi dari UTXO Input-nya (kecuali transaksi Coinbase).
              </p>
            </motion.div>
          )}

          {/* STAGE 3: WIRE FORMAT, TXID vs WTXID, WEIGHT */}
          {stage === 3 && (
            <motion.div
              key="m4-stage-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-[11px] font-mono">
                <span className="rounded bg-slate-900 dark:bg-slate-950 px-2.5 py-1 text-white">
                  nVersion (4B)
                </span>
                {parsed.isSegwit && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="rounded bg-sky-100 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-700 px-2.5 py-1 font-bold text-sky-900 dark:text-sky-200"
                  >
                    00 01 (SegWit)
                  </motion.span>
                )}
                <span className="rounded bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 px-2.5 py-1 text-amber-950 dark:text-amber-100">
                  vin ({parsed.inputs.length})
                </span>
                <span className="rounded bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 px-2.5 py-1 text-emerald-950 dark:text-emerald-100">
                  vout ({parsed.outputs.length})
                </span>
                {parsed.isSegwit && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.15 }}
                    className="rounded bg-sky-100 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-700 px-2.5 py-1 font-bold text-sky-900 dark:text-sky-200"
                  >
                    Witness ({parsed.witnessBytes - 2}B · Diskon 75%)
                  </motion.span>
                )}
                <span className="rounded bg-slate-200 dark:bg-slate-800 px-2.5 py-1 text-slate-900 dark:text-slate-100">
                  nLockTime (4B)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs font-mono">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Weight &amp; vBytes</div>
                  <div className="mt-1 font-bold text-slate-900 dark:text-slate-100">
                    {parsed.weightUnits} WU · {parsed.vBytes} vB
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    ({parsed.baseBytes}B × 3) + {parsed.totalBytes}B
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:col-span-2">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    TXID {parsed.isSegwit ? '(Tanpa Witness)' : '(= WTXID)'}
                  </div>
                  <div className="mt-1 font-bold text-slate-900 dark:text-slate-100 break-all">{parsed.txid}</div>
                  {parsed.isSegwit && (
                    <div className="mt-1 text-[10px] text-sky-900 dark:text-sky-200 break-all">
                      WTXID (Dengan Witness): {parsed.wtxid}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
