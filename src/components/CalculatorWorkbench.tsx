import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  Sparkles,
} from 'lucide-react';
import type { CalcField, CalculatorDefinition, CalcResult } from '../calculators/types';

interface CalculatorWorkbenchProps {
  definition: CalculatorDefinition;
}

const STORAGE_PREFIX = 'btc_lab_calc_';

function readSavedValues(definition: CalculatorDefinition): Record<string, string> {
  const defaults = Object.fromEntries(
    definition.fields.map((field) => [field.id, field.defaultValue])
  );
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${definition.id}_v1`);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const merged = { ...defaults };
    for (const field of definition.fields) {
      const value = saved[field.id];
      if (typeof value === 'string') merged[field.id] = value;
    }
    return merged;
  } catch {
    return defaults;
  }
}

function formatHeadlineResult(result: CalcResult): string {
  const lines = result.headline.map(
    (item) => `${item.label}: ${item.value}${item.unit ? ` ${item.unit}` : ''}`
  );
  if (result.highlight) {
    lines.push(`${result.highlight.label}: ${result.highlight.value}`);
  }
  if (result.note) lines.push(`Catatan: ${result.note}`);
  return lines.join('\n');
}

function formatStepsResult(result: CalcResult): string {
  const lines = result.steps.map(
    (step, index) =>
      `${index + 1}. ${step.title}\nRumus: ${step.formula}\nSubstitusi: ${step.substitution}\nHasil: ${step.result}`
  );
  if (result.details?.length) {
    lines.push('', 'Detail teknis:', ...result.details.map((detail) => `- ${detail}`));
  }
  return lines.join('\n\n');
}

function toneClass(tone: 'default' | 'good' | 'warn' | undefined): string {
  if (tone === 'good')
    return 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100';
  if (tone === 'warn')
    return 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100';
  return 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';
}

export function CalculatorWorkbench({ definition }: CalculatorWorkbenchProps) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    readSavedValues(definition)
  );
  const [debouncedValues, setDebouncedValues] = useState(values);
  const [copied, setCopied] = useState<'result' | 'steps' | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValues(values), 150);
    return () => window.clearTimeout(timer);
  }, [values]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${definition.id}_v1`, JSON.stringify(values));
    } catch {
      // Ignore storage quota errors
    }
  }, [definition.id, values]);

  const result = useMemo(() => definition.compute(debouncedValues), [definition, debouncedValues]);

  const handleChange = useCallback((id: string, value: string) => {
    setValues((current) => ({ ...current, [id]: value }));
  }, []);

  const applyPreset = useCallback((presetValues: Record<string, string>) => {
    setValues((current) => ({ ...current, ...presetValues }));
  }, []);

  const copyText = useCallback(async (text: string, kind: 'result' | 'steps') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }, []);

  const renderField = (field: CalcField) => {
    const fieldError = result.fieldErrors?.[field.id];
    const inputId = `calc-${definition.id}-${field.id}`;
    const controlClass = `min-h-[42px] w-full min-w-0 rounded-lg border bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-sm outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-100 dark:focus:ring-amber-900/40 ${
      fieldError ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-700'
    } ${field.type === 'text' ? 'font-mono text-xs' : ''}`;

    return (
      <div key={field.id} className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <label htmlFor={inputId} className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {field.label}
          </label>
          {field.unit && (
            <span className="font-mono text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {field.unit}
            </span>
          )}
        </div>

        {field.type === 'select' ? (
          <select
            id={inputId}
            value={values[field.id] ?? field.defaultValue}
            onChange={(event) => handleChange(field.id, event.target.value)}
            className={controlClass}
          >
            {field.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={inputId}
            type={field.type === 'number' ? 'number' : 'text'}
            inputMode={field.type === 'number' ? 'numeric' : 'text'}
            min={field.min}
            max={field.max}
            step={field.step}
            placeholder={field.placeholder}
            value={values[field.id] ?? field.defaultValue}
            onChange={(event) => handleChange(field.id, event.target.value)}
            className={controlClass}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? `${inputId}-error` : undefined}
          />
        )}

        {field.hint && (
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {field.hint}
          </p>
        )}
        {fieldError && (
          <p id={`${inputId}-error`} className="text-[11px] font-medium text-red-700 dark:text-red-400">
            {fieldError}
          </p>
        )}
      </div>
    );
  };

  return (
    <section
      id="kalkulator"
      aria-labelledby="kalkulator-title"
      className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lembar Hitung Interaktif</span>
          </div>
          <h2
            id="kalkulator-title"
            className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl"
          >
            {definition.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">
            {definition.subtitle}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {definition.description}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-5 lg:self-start">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Input perhitungan
                </h3>
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Hitung otomatis
                </span>
              </div>

              {definition.presets && definition.presets.length > 0 && (
                <div className="mt-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Preset cepat
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {definition.presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.values)}
                        className="inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs sm:text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:border-amber-300 dark:hover:border-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-900 dark:hover:text-amber-200 cursor-pointer"
                      >
                        <Sparkles
                          className="h-3 w-3 shrink-0 text-amber-700 dark:text-amber-400"
                          aria-hidden="true"
                        />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-3.5">{definition.fields.map(renderField)}</div>

              <p className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                Perhitungan berjalan di browser. Nilai input disimpan lokal di perangkat ini dan
                tidak dikirim ke server.
              </p>
            </div>
          </div>

          <div className="min-w-0 space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Hasil
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Ringkasan perhitungan
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText(formatHeadlineResult(result), 'result')}
                    className="inline-flex min-h-[38px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copied === 'result' ? (
                      <Check
                        className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copied === 'result' ? 'Tersalin' : 'Salin hasil'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(formatStepsResult(result), 'steps')}
                    className="inline-flex min-h-[38px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs sm:text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copied === 'steps' ? (
                      <Check
                        className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copied === 'steps' ? 'Tersalin' : 'Salin langkah'}
                  </button>
                </div>
              </div>

              {result.error && (
                <div className="mt-3 flex gap-2 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 p-3 text-xs leading-relaxed text-red-800 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">{result.error}</span>
                </div>
              )}

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {result.headline.map((item) => (
                  <div
                    key={item.label}
                    className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1">
                      <span className="min-w-0 max-w-full break-words [overflow-wrap:anywhere] font-mono text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
                        {item.value}
                      </span>
                      {item.unit && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {item.unit}
                        </span>
                      )}
                    </div>
                    {item.hint && (
                      <div className="mt-0.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.hint}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {result.highlight && (
                <div className="mt-3 min-w-0 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 p-3 sm:p-3.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    {result.highlight.label}
                  </div>
                  <div className="mt-1 break-words [overflow-wrap:anywhere] font-mono text-xs font-semibold text-amber-950 dark:text-amber-100">
                    {result.highlight.value}
                  </div>
                  {result.highlight.hint && (
                    <div className="mt-1 break-words [overflow-wrap:anywhere] font-mono text-[10px] leading-relaxed text-amber-800 dark:text-amber-300">
                      {result.highlight.hint}
                    </div>
                  )}
                </div>
              )}

              {result.note && (
                <p className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 break-words">
                  {result.note}
                </p>
              )}
            </div>

            {result.steps.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Langkah perhitungan
                  </h3>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {result.steps.length} langkah
                  </span>
                </div>
                <ol className="mt-4 space-y-3">
                  {result.steps.map((step, index) => (
                    <li key={`${step.title}-${index}`} className="relative min-w-0 sm:pl-10">
                      <span className="hidden sm:flex absolute left-0 top-0 h-7 w-7 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      <div
                        className={`min-w-0 rounded-xl border p-3 sm:p-3.5 ${toneClass(step.tone)}`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-700 text-[11px] font-bold text-white sm:hidden">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1 pt-0.5 text-xs font-bold leading-snug sm:pt-0 sm:text-[13px]">
                            {step.title}
                          </div>
                        </div>
                        <div className="mt-2.5 overflow-x-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-amber-200 break-words [overflow-wrap:anywhere] sm:p-3 sm:text-xs">
                          {step.formula}
                        </div>
                        <div className="mt-2 break-words [overflow-wrap:anywhere] text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 sm:text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            Substitusi:
                          </span>{' '}
                          {step.substitution}
                        </div>
                        <div className="mt-2 overflow-x-auto break-words [overflow-wrap:anywhere] rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 p-2.5 font-mono text-[11px] font-semibold leading-relaxed text-emerald-900 dark:text-emerald-200 sm:text-xs">
                          = {step.result}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>

                {result.details && result.details.length > 0 && (
                  <details className="group mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Lihat detail teknis
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 px-3.5 py-3">
                      {result.details.map((detail, index) => (
                        <div
                          key={`${detail}-${index}`}
                          className="break-words [overflow-wrap:anywhere] font-mono text-[10px] leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[11px]"
                        >
                          {detail}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
