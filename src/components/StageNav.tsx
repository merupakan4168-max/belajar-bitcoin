import { useEffect, useState } from 'react';

export const LEARNING_STAGES = [
  { id: 'orientasi', num: 1, label: 'Orientasi' },
  { id: 'penjelasan', num: 2, label: 'Konsep' },
  { id: 'mekanisme', num: 3, label: 'Mekanisme' },
  { id: 'simulasi', num: 4, label: 'Eksperimen' },
  { id: 'kode', num: 5, label: 'Implementasi' },
  { id: 'kuis', num: 6, label: 'Evaluasi' },
] as const;

/**
 * Navigasi tahap yang menempel di bawah topbar dengan penanda tahap aktif
 * (scrollspy via listener scroll yang mengueri ulang anchor tahap).
 * Dirender ulang per modul lewat `key`
 * dari pemanggil agar observer selalu mengamati elemen modul terbaru.
 */
export function StageNav({ activeModuleId }: { activeModuleId: number }) {
  const [activeId, setActiveId] = useState<string>('orientasi');

  useEffect(() => {
    let raf = 0;
    const update = () => {
      // Kueri elemen setiap kali: komponen tahap dimuat lazy (Suspense),
      // sehingga sebagian id-anchor belum ada saat StageNav pertama mount.
      const probe = window.scrollY + window.innerHeight * 0.35;
      let current: string = 'orientasi';
      for (const stage of LEARNING_STAGES) {
        const el = document.getElementById(stage.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top + window.scrollY <= probe) current = stage.id;
      }
      const nearBottom =
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight) < 80;
      if (nearBottom && document.getElementById('kuis')) current = 'kuis';
      setActiveId((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    const settleTimer = window.setTimeout(update, 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeModuleId]);

  const activeStage = LEARNING_STAGES.find((s) => s.id === activeId) ?? LEARNING_STAGES[0];

  return (
    <nav
      aria-label="Tahap pembelajaran"
      className="sticky top-14 z-20 border-b border-line bg-cream/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95"
    >
      <div className="mx-auto flex h-[45px] w-full max-w-6xl min-w-0 items-center gap-1.5 overflow-x-auto px-4 no-scrollbar sm:px-6">
        {LEARNING_STAGES.map((stage) => {
          const isActive = stage.id === activeId;
          return (
            <a
              key={stage.id}
              href={`#${stage.id}`}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => setActiveId(stage.id)}
              className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-brand-deep bg-brand-deep text-white dark:border-amber-500 dark:bg-amber-600'
                  : 'border-line bg-white text-ink-soft hover:border-brand-deep/40 hover:text-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
              }`}
            >
              <span className="font-mono text-[10px] font-bold">{stage.num}</span>
              {stage.label}
            </a>
          );
        })}
        <span className="ml-auto hidden shrink-0 pl-3 font-mono text-[11px] font-semibold text-ink-soft dark:text-slate-400 md:block" aria-hidden="true">
          TAHAP {activeStage.num}/6 · {activeStage.label.toUpperCase()}
        </span>
      </div>
    </nav>
  );
}
