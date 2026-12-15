import { Check, Lightbulb, ShieldAlert } from 'lucide-react';
import { MODULE_BEGINNER_CONTENT } from '../data/beginnerContent';

/**
 * Kotak "3 Intisari & Mitos yang Sering Salah" sebelum kuis (Fase A).
 * Grid satu kolom di HP dan dua kolom di layar besar; semua teks
 * dibungkus min-w-0/break-words agar tidak mendorong komponen lain.
 */
export function ModuleTakeaways({ moduleId }: { moduleId: number }) {
  const content = MODULE_BEGINNER_CONTENT[moduleId];
  if (!content) return null;

  return (
    <section
      aria-label={`Intisari dan mitos Modul ${moduleId}`}
      className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8"
    >
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-3">
          <div className="flex min-w-0 items-center gap-2 text-xs font-bold tracking-wide text-amber-800">
            <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
            3 INTISARI MODUL {String(moduleId).padStart(2, '0')}
          </div>
          <ol className="mt-4 space-y-3.5">
            {content.takeaways.map((item, index) => (
              <li key={index} className="flex min-w-0 items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-700 text-xs font-bold text-white">
                  {index + 1}
                </span>
                <span className="min-w-0 break-words pt-0.5 text-sm leading-relaxed text-slate-700">
                  {item}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="min-w-0 rounded-xl border border-red-200 bg-red-50/60 p-5 sm:p-6 lg:col-span-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-bold tracking-wide text-red-800">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            MITOS YANG SERING SALAH
          </div>
          <div className="mt-4 space-y-4">
            {content.myths.map((item, index) => (
              <div key={index} className="min-w-0">
                <p className="min-w-0 break-words text-sm font-semibold leading-relaxed text-red-950">
                  {item.myth}
                </p>
                <p className="mt-1.5 flex min-w-0 items-start gap-1.5 text-sm leading-relaxed text-slate-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span className="min-w-0 break-words">{item.truth}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
