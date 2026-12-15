import { useState } from 'react';
import { BookOpen, CheckCircle2, Lock, ChevronDown, ChevronUp } from 'lucide-react';
import { CURRICULUM_MODULES, CurriculumModule } from '../data/curriculum';

interface CurriculumMapProps {
  activeModuleId: number;
  onSelectModule: (moduleId: number) => void;
  quizScores: Record<number, number | null>;
}

export function CurriculumMap({
  activeModuleId,
  onSelectModule,
  quizScores,
}: CurriculumMapProps) {
  const [expanded, setExpanded] = useState(false);
  const [selectedUpcoming, setSelectedUpcoming] = useState<CurriculumModule | null>(null);

  const activeModule =
    CURRICULUM_MODULES.find((m) => m.id === activeModuleId) ?? CURRICULUM_MODULES[0];
  const unlockedModules = CURRICULUM_MODULES.filter((m) => m.status === 'active');
  const activeQuizScore = quizScores[activeModuleId] ?? null;

  return (
    <section id="kurikulum" className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Unlocked Module Switcher Bar: horizontally swipeable on smartphone, wraps cleanly on tablet/desktop */}
        <div className="mb-5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
          <span className="text-xs font-medium text-slate-500 shrink-0 sm:hidden">
            Modul Aktif (geser ke samping di HP):
          </span>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {unlockedModules.map((mod) => {
              const isCurrent = mod.id === activeModuleId;
              const modScore = quizScores[mod.id] ?? null;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'border-amber-700 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>
                    {String(mod.id).padStart(2, '0')}. {mod.shortTitle}
                  </span>
                  {modScore === 3 && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                      aria-label="Kuis sempurna 3 dari 3"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>Modul {activeModule.id} dari 12</span>
              <span aria-hidden="true">·</span>
              <span>Belajar Mandiri Cara Kerja Bitcoin</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              {activeModule.title}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              {activeModule.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="min-h-[42px] inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm">
              <span className="text-slate-500 mr-1.5">Kuis Modul {activeModule.id}:</span>
              <span className="font-mono font-semibold text-slate-900">
                {activeQuizScore !== null ? `${activeQuizScore}/3 benar` : 'Belum dicoba'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>{expanded ? 'Tutup Daftar 12 Modul' : 'Daftar 12 Modul'}</span>
              {expanded ? (
                <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-6 border-t border-slate-200 pt-6">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Urutan Belajar (12 Modul)
              </h2>
              <p className="text-xs text-slate-500">
                Modul 01 sampai {String(unlockedModules.length).padStart(2, '0')} sudah terbuka.
                Ketik &ldquo;lanjut&rdquo; di chat kapan saja untuk membuka modul berikutnya.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CURRICULUM_MODULES.map((mod) => {
                const isCurrent = mod.id === activeModuleId;
                const isUnlocked = mod.status === 'active';
                const modScore = quizScores[mod.id] ?? null;

                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      if (isUnlocked) {
                        onSelectModule(mod.id);
                        setSelectedUpcoming(null);
                        setExpanded(false);
                      } else {
                        setSelectedUpcoming(mod);
                      }
                    }}
                    className={`flex flex-col items-start justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-amber-600 bg-amber-50/40'
                        : isUnlocked
                          ? 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="w-full space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-500">
                          {String(mod.id).padStart(2, '0')}.
                        </span>
                        <div className="flex items-center gap-2">
                          {isUnlocked && modScore !== null && (
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                modScore === 3 ? 'text-emerald-700' : 'text-amber-800'
                              }`}
                            >
                              Kuis {modScore}/3
                            </span>
                          )}
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Sedang Dipelajari</span>
                            </span>
                          ) : isUnlocked ? (
                            <span className="inline-flex items-center gap-1 font-medium text-sky-800">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Terbuka</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Berikutnya</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-600">{mod.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedUpcoming && (
              <div
                role="status"
                className="mt-4 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span className="font-semibold">
                    Modul {String(selectedUpcoming.id).padStart(2, '0')} ({selectedUpcoming.shortTitle})
                  </span>{' '}
                  belum dibuka. Jika sudah selesai dengan Modul {unlockedModules.length}, ketik{' '}
                  <span className="font-mono font-semibold">&quot;lanjut&quot;</span> di chat untuk
                  membuka modul berikutnya.
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUpcoming(null)}
                  className="min-h-[36px] self-start rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
