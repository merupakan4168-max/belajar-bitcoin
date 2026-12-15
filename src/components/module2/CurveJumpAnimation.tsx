import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw } from 'lucide-react';
import {
  findToyGenerator,
  getAllToyCurvePoints,
  getToyCurveSubgroup,
  TOY_PRIME,
} from '../../crypto/secp256k1';

const TOY_POINTS = getAllToyCurvePoints();
const TOY_GEN = findToyGenerator();
const TOY_SUBGROUP = getToyCurveSubgroup(TOY_GEN);

function mod17(n: number): number {
  const r = n % 17;
  return r >= 0 ? r : r + 17;
}

function modInv17(a: number): number {
  const target = mod17(a);
  for (let x = 1; x < 17; x++) {
    if ((target * x) % 17 === 1) return x;
  }
  return 1;
}

export function CurveJumpAnimation() {
  const [toyK, setToyK] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setToyK((prev) => {
        if (prev >= TOY_SUBGROUP.length) {
          setIsPlaying(false);
          return TOY_SUBGROUP.length;
        }
        return prev + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const currentPt = TOY_SUBGROUP[toyK - 1];
  const prevPt = toyK > 1 ? TOY_SUBGROUP[toyK - 2] : null;

  // Compute exact modular chord/tangent math for transition prevPt + G -> currentPt
  const stepMath = useMemo(() => {
    if (!prevPt) {
      return {
        isDoubling: false,
        slope: 0,
        negY: mod17(17 - currentPt.y),
        label: `Titik awal 1×G = (${currentPt.x}, ${currentPt.y})`,
      };
    }
    const isDoubling = prevPt.x === Number(TOY_GEN.x) && prevPt.y === Number(TOY_GEN.y);
    const slope = isDoubling
      ? mod17(3 * prevPt.x * prevPt.x * modInv17(2 * prevPt.y))
      : mod17((Number(TOY_GEN.y) - prevPt.y) * modInv17(Number(TOY_GEN.x) - prevPt.x));
    const negY = mod17(17 - currentPt.y);
    return {
      isDoubling,
      slope,
      negY,
      label: isDoubling
        ? `Garis singgung di G: (${prevPt.x},${prevPt.y}) × 2 → pantul di y = 8,5 → (${currentPt.x},${currentPt.y})`
        : `Garis potong (${prevPt.x},${prevPt.y}) + G(${Number(TOY_GEN.x)},${Number(TOY_GEN.y)}) → pantul → (${currentPt.x},${currentPt.y})`,
    };
  }, [prevPt, currentPt]);

  const toSvgX = (x: number) => 30 + x * 20;
  const toSvgY = (y: number) => 350 - y * 20;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      <div className="min-w-0 lg:col-span-7">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
          <svg
            viewBox="0 0 380 380"
            className="w-full max-w-[420px] mx-auto block"
            role="img"
            aria-label={`Animasi lompatan kurva eliptik y^2 = x^3 + 7 mod ${TOY_PRIME}`}
          >
            {/* Grid */}
            {Array.from({ length: 17 }).map((_, i) => {
              const pos = 30 + i * 20;
              return (
                <g key={i}>
                  <line x1={pos} y1={30} x2={pos} y2={350} stroke="#e2e8f0" strokeWidth={1} />
                  <line x1={30} y1={pos} x2={350} y2={pos} stroke="#e2e8f0" strokeWidth={1} />
                  {i % 4 === 0 && (
                    <>
                      <text
                        x={pos}
                        y={368}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {i}
                      </text>
                      <text
                        x={18}
                        y={354 - i * 20}
                        textAnchor="end"
                        fontSize="10"
                        fill="#64748b"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {i}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {/* Symmetry line y = p/2 (8.5) */}
            <line
              x1={30}
              y1={toSvgY(8.5)}
              x2={350}
              y2={toSvgY(8.5)}
              stroke="#cbd5e1"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={348}
              y={toSvgY(8.5) - 4}
              textAnchor="end"
              fontSize="9"
              fill="#64748b"
              fontFamily="JetBrains Mono, monospace"
            >
              sumbu pantul y = 8,5
            </text>

            {/* Previous jump trail */}
            {TOY_SUBGROUP.slice(0, toyK).map((pt, idx) => {
              if (idx === 0) return null;
              const prev = TOY_SUBGROUP[idx - 1];
              const isLatest = idx === toyK - 1;
              return (
                <line
                  key={`trail-${idx}`}
                  x1={toSvgX(prev.x)}
                  y1={toSvgY(prev.y)}
                  x2={toSvgX(pt.x)}
                  y2={toSvgY(pt.y)}
                  stroke={isLatest ? '#d97706' : '#fcd34d'}
                  strokeWidth={isLatest ? 2 : 1.2}
                  strokeDasharray="3 3"
                  opacity={isLatest ? 0.95 : 0.45}
                />
              );
            })}

            {/* Latest Step Geometric Reflection: -R -> R */}
            {prevPt && (
              <g>
                {/* Secant / chord from prevPt to -R */}
                <line
                  x1={toSvgX(prevPt.x)}
                  y1={toSvgY(prevPt.y)}
                  x2={toSvgX(currentPt.x)}
                  y2={toSvgY(stepMath.negY)}
                  stroke="#0284c7"
                  strokeWidth={1.5}
                  opacity={0.7}
                />
                {/* Vertical reflection from -R to R */}
                <line
                  x1={toSvgX(currentPt.x)}
                  y1={toSvgY(stepMath.negY)}
                  x2={toSvgX(currentPt.x)}
                  y2={toSvgY(currentPt.y)}
                  stroke="#059669"
                  strokeWidth={1.8}
                  strokeDasharray="3 2"
                />
                <circle
                  cx={toSvgX(currentPt.x)}
                  cy={toSvgY(stepMath.negY)}
                  r={4.5}
                  fill="#ffffff"
                  stroke="#0284c7"
                  strokeWidth={2}
                />
              </g>
            )}

            {/* All curve points */}
            {TOY_POINTS.map((pt) => {
              const isStart = pt.x === Number(TOY_GEN.x) && pt.y === Number(TOY_GEN.y);
              const isCurrent = pt.x === currentPt.x && pt.y === currentPt.y;
              return (
                <circle
                  key={`${pt.x}-${pt.y}`}
                  cx={toSvgX(pt.x)}
                  cy={toSvgY(pt.y)}
                  r={isCurrent ? 6.5 : isStart ? 5.5 : 3.5}
                  fill={isCurrent ? '#b45309' : isStart ? '#0284c7' : '#94a3b8'}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              );
            })}

            {/* Animated active cursor ring */}
            <motion.circle
              cx={toSvgX(currentPt.x)}
              cy={toSvgY(currentPt.y)}
              r={11}
              fill="none"
              stroke="#b45309"
              strokeWidth={2}
              animate={{
                cx: toSvgX(currentPt.x),
                cy: toSvgY(currentPt.y),
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            />
          </svg>
        </div>
      </div>

      {/* Controls & Math Readout */}
      <div className="min-w-0 lg:col-span-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Animasi Lompatan Kurva: y² = x³ + 7 (mod 17)
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Setiap penambahan <code className="font-mono">+1G</code> menarik garis antara titik
            saat ini dan titik awal <strong className="text-sky-800 dark:text-sky-300">G</strong> (biru), memotong
            titik antara (lingkaran biru), lalu memantulkannya melewati garis tengah{' '}
            <code className="font-mono">y = 8,5</code> ke titik hasil (oranye).
          </p>
        </div>

        {/* Playback Controls */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="toy-k-slider" className="min-w-0 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Lompatan k = <span className="font-mono text-amber-800 dark:text-amber-300">{toyK}</span> /{' '}
              {TOY_SUBGROUP.length}
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Reset ke k=1"
                onClick={() => {
                  setIsPlaying(false);
                  setToyK(1);
                }}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Mundur 1 langkah"
                onClick={() => {
                  setIsPlaying(false);
                  setToyK((k) => Math.max(1, k - 1));
                }}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (toyK >= TOY_SUBGROUP.length && !isPlaying) setToyK(1);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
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
                aria-label="Maju 1 langkah"
                onClick={() => {
                  setIsPlaying(false);
                  setToyK((k) => Math.min(TOY_SUBGROUP.length, k + 1));
                }}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <input
            id="toy-k-slider"
            type="range"
            min={1}
            max={TOY_SUBGROUP.length}
            value={toyK}
            onChange={(e) => {
              setIsPlaying(false);
              setToyK(Number(e.target.value));
            }}
            className="w-full accent-amber-700 cursor-pointer"
          />
        </div>

        {/* Exact Math State Card */}
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/30 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-2">
          <div className="font-semibold text-amber-950 dark:text-amber-100">
            Posisi {toyK} × G = ({currentPt.x}, {currentPt.y})
          </div>
          <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{stepMath.label}</p>
          {prevPt && (
            <div className="pt-1 border-t border-amber-200/70 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              Kemiringan m ≡ {stepMath.slope} (mod 17) · Titik sebelum pantul: ({currentPt.x},{' '}
              {stepMath.negY}) → Pantul (17 - {stepMath.negY}) = {currentPt.y}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
