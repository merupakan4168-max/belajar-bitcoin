import { MousePointerClick, Sparkles, Timer } from 'lucide-react';
import { MODULE_BEGINNER_CONTENT } from '../data/beginnerContent';
import { CURRICULUM_MODULES } from '../data/curriculum';

/**
 * Kartu "Cerita 30 Detik" di awal tiap modul (Fase A).
 * Diresponsifkan dengan min-w-0/break-words dan satu kolom di HP;
 * tidak mengubah komponen penjelasan lama di bawahnya.
 */
export function BeginnerStoryCard({ moduleId }: { moduleId: number }) {
  const content = MODULE_BEGINNER_CONTENT[moduleId];
  if (!content) return null;
  const module = CURRICULUM_MODULES.find((item) => item.id === moduleId);

  return (
    <section
      aria-label={`Cerita 30 detik Modul ${moduleId}`}
      className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 sm:px-6 sm:pt-8"
    >
      <div className="min-w-0 overflow-hidden rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm sm:p-6">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white sm:h-11 sm:w-11">
            <Timer className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-800">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                CERITA 30 DETIK
              </span>
              {module && (
                <span className="text-[11px] font-medium text-slate-500">
                  Modul {String(moduleId).padStart(2, '0')} · {module.shortTitle}
                </span>
              )}
            </div>
            <p className="mt-2 min-w-0 break-words text-[15px] leading-relaxed text-slate-800">
              {content.storyBody}
            </p>
            <p className="mt-3 min-w-0 break-words border-l-2 border-amber-500 pl-3 text-sm font-medium leading-relaxed text-amber-950">
              Ingat intinya: {content.storyTakeaway}
            </p>
            <p className="mt-3 flex min-w-0 items-start gap-1.5 text-xs leading-relaxed text-slate-500">
              <MousePointerClick className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">
                Di penjelasan teknis di bawah, istilah bertitik bawah berwarna kuning bisa diketuk
                untuk melihat arti singkatnya di tempat itu juga.
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
