import type { ReactNode } from 'react';

interface StageSectionProps {
  id?: string;
  /** Nomor tahap 1–6; kosongkan untuk label referensi (mis. glosarium). */
  stage?: number;
  stageLabel: string;
  description?: string;
  children: ReactNode;
}

/**
 * Pembungkus tahap pembelajaran (Orientasi → Evaluasi) di sekitar blok
 * komponen modul yang sudah ada. Hanya menambah label tahap visual;
 * heading internal komponen tidak diubah agar hierarki tetap valid.
 */
export function StageSection({ id, stage, stageLabel, description, children }: StageSectionProps) {
  return (
    <div id={id} className="scroll-mt-[7.25rem]">
      <div className="mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 pb-1 pt-8">
          {stage !== undefined && (
            <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 font-mono text-[11px] font-bold text-brand-deep ring-1 ring-inset ring-brand-deep/25 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-500/30">
              TAHAP {stage}
            </span>
          )}
          <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-brand-deep dark:text-amber-300">
            {stageLabel}
          </span>
          <span className="h-px min-w-4 flex-1 bg-line dark:bg-slate-800" aria-hidden="true" />
        </div>
        {description && (
          <p className="max-w-2xl pb-2 text-sm leading-relaxed text-ink-soft dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
