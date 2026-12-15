import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  Eye,
  ListChecks,
  MousePointerClick,
  RotateCcw,
} from 'lucide-react';
import { GUIDED_SCENARIOS } from '../data/guidedScenarios';

interface GuidedScenarioProps {
  moduleId: number;
}

function readSavedSteps(moduleId: number): string[] {
  try {
    const raw = window.localStorage.getItem(`btc_lab_scenario_m${moduleId}_v1`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function GuidedScenario({ moduleId }: GuidedScenarioProps) {
  const content = GUIDED_SCENARIOS[moduleId];
  const [doneSteps, setDoneSteps] = useState<string[]>(() => readSavedSteps(moduleId));

  useEffect(() => {
    setDoneSteps(readSavedSteps(moduleId));
  }, [moduleId]);

  const doneCount = useMemo(
    () => content?.steps.filter((step) => doneSteps.includes(step.id)).length ?? 0,
    [content, doneSteps],
  );

  if (!content) return null;

  const totalSteps = content.steps.length;
  const percent = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;
  const allDone = doneCount === totalSteps;

  const toggleStep = (stepId: string, checked: boolean) => {
    setDoneSteps((current) => {
      const next = checked
        ? [...new Set([...current, stepId])]
        : current.filter((id) => id !== stepId);
      try {
        window.localStorage.setItem(
          `btc_lab_scenario_m${moduleId}_v1`,
          JSON.stringify(next),
        );
      } catch {
        // Penyimpanan lokal tidak tersedia; kemajuan hanya sesi ini.
      }
      return next;
    });
  };

  const resetScenario = () => {
    setDoneSteps([]);
    try {
      window.localStorage.removeItem(`btc_lab_scenario_m${moduleId}_v1`);
    } catch {
      // Abaikan bila penyimpanan lokal tidak tersedia.
    }
  };

  return (
    <section
      aria-label={`Skenario terpandu Modul ${moduleId}`}
      className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8"
    >
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 grow basis-56">
            <p className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-[10px] font-bold tracking-widest text-amber-300 uppercase dark:bg-amber-400 dark:text-slate-950">
              <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Skenario Terpandu
            </p>
            <h2 className="mt-3 min-w-0 text-xl font-bold break-words text-slate-900 sm:text-2xl dark:text-slate-50">
              {content.title}
            </h2>
            <p className="mt-2 min-w-0 text-sm leading-relaxed break-words text-slate-600 dark:text-slate-300">
              {content.intro}
            </p>
          </div>
          <div className="min-w-0 shrink-0 rounded-xl bg-amber-50 px-3 py-2 text-right dark:bg-slate-800">
            <p className="text-sm font-bold whitespace-nowrap text-amber-900 dark:text-amber-200">
              {doneCount}/{totalSteps} langkah selesai
            </p>
            <p className="mt-0.5 text-[11px] font-medium whitespace-nowrap text-amber-700 dark:text-amber-300/80">
              {percent}%
            </p>
          </div>
        </div>

        <div
          className="mt-4 h-2 min-w-0 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={doneCount}
          aria-label={`Kemajuan skenario terpandu ${doneCount} dari ${totalSteps} langkah`}
        >
          <div
            className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>

        <ol className="mt-5 grid min-w-0 grid-cols-1 gap-3">
          {content.steps.map((step, index) => {
            const isDone = doneSteps.includes(step.id);
            return (
              <li
                key={step.id}
                className={`min-w-0 rounded-xl border p-4 transition-colors sm:p-5 ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                    : 'border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-800/60'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-700 text-white dark:bg-amber-400 dark:text-slate-950'
                    }`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="min-w-0 text-sm font-bold break-words text-slate-900 dark:text-slate-50">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 flex min-w-0 items-start gap-1.5 text-sm leading-relaxed break-words text-slate-700 dark:text-slate-200">
                      <MousePointerClick
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">{step.instruction}</span>
                    </p>
                    <p className="mt-2.5 flex min-w-0 items-start gap-1.5 rounded-lg border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-[13px] leading-relaxed break-words text-amber-950 dark:border-amber-500 dark:bg-slate-900 dark:text-amber-100">
                      <Eye
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <strong className="font-semibold">Amati:</strong> {step.observe}
                      </span>
                    </p>
                    <label className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 select-none dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={(event) => toggleStep(step.id, event.target.checked)}
                        className="h-5 w-5 shrink-0 cursor-pointer rounded accent-amber-600"
                      />
                      Sudah saya coba di simulator
                    </label>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {allDone && (
          <p className="mt-4 flex min-w-0 items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-relaxed break-words text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
            <span className="min-w-0">
              Skenario selesai. Lanjutkan ke simulator di bawah, lalu coba sendiri variasi
              pilihannya di lembar hitung dan glosarium.
            </span>
          </p>
        )}

        <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2.5">
          <a
            href="#simulasi"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            Ke simulator di bawah
            <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={resetScenario}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            Ulangi skenario
          </button>
        </div>
      </div>
    </section>
  );
}
