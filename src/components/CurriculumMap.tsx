import { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Layers, Workflow } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import type { WorkspaceMode } from './Header';

interface CurriculumMapProps {
  workspaceMode: WorkspaceMode;
  onChangeWorkspaceMode: (mode: WorkspaceMode) => void;
  activeModuleId: number;
  onSelectModule: (moduleId: number) => void;
  quizScores: Record<number, number | null>;
}

export function CurriculumMap({
  workspaceMode,
  onChangeWorkspaceMode,
  activeModuleId,
  onSelectModule,
  quizScores,
}: CurriculumMapProps) {
  const [expanded, setExpanded] = useState(false);

  const activeModule =
    CURRICULUM_MODULES.find((m) => m.id === activeModuleId) ?? CURRICULUM_MODULES[0];
  const unlockedModules = CURRICULUM_MODULES.filter((m) => m.status === 'active');
  const activeQuizScore = quizScores[activeModuleId] ?? null;

  return (
    <section
      id="kurikulum"
      className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="mx-auto max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8">
        {/* Workspace Mode Switcher: full-width 2-col grid on mobile, inline pill deck on sm+ */}
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <div
            role="tablist"
            aria-label="Mode ruang belajar"
            className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-1 gap-1 sm:gap-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'modules'}
              onClick={() => onChangeWorkspaceMode('modules')}
              className={`min-w-0 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceMode === 'modules'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Layers
                className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="truncate sm:hidden">12 Modul</span>
              <span className="hidden sm:inline">Kurikulum 12 Modul</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'sandbox'}
              onClick={() => onChangeWorkspaceMode('sandbox')}
              className={`min-w-0 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceMode === 'sandbox'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Workflow
                className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="truncate sm:hidden">Sandbox Terpadu</span>
              <span className="hidden sm:inline">Sandbox Terpadu End-to-End</span>
            </button>
          </div>

          <span className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            {workspaceMode === 'modules'
              ? '12 modul belajar mandiri berbasis Bitcoin Core & BIP'
              : '7 tahap alur penuh dari Private Key hingga Lightning HTLC'}
          </span>
        </div>

        {workspaceMode === 'modules' ? (
          <>
            {/* Module Switcher Bar */}
            <div className="mb-5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 sm:hidden">
                Modul Aktif (geser ke samping di HP):
              </span>
              <div className="flex min-w-0 w-full items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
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
                          ? 'border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>
                        {String(mod.id).padStart(2, '0')}. {mod.shortTitle}
                      </span>
                      {modScore === 3 && (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0"
                          aria-label="Kuis sempurna 3 dari 3"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0 max-w-2xl space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Modul {activeModule.id} dari 12</span>
                  <span aria-hidden="true">·</span>
                  <span>Belajar Mandiri Cara Kerja Bitcoin</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl [text-wrap:balance]">
                  {activeModule.title}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeModule.summary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                <div className="min-h-[42px] inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs sm:text-sm">
                  <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                    Kuis Modul {activeModule.id}:
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {activeQuizScore !== null ? `${activeQuizScore}/3 benar` : 'Belum dicoba'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>{expanded ? 'Tutup Daftar 12 Modul' : 'Daftar 12 Modul'}</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {expanded && (
              <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-6">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Daftar Lengkap 12 Modul
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pilih modul mana saja untuk mempelajari materi konsep, simulator, glosarium, dan
                    kuisnya.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CURRICULUM_MODULES.map((mod) => {
                    const isCurrent = mod.id === activeModuleId;
                    const modScore = quizScores[mod.id] ?? null;

                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => {
                          onSelectModule(mod.id);
                          setExpanded(false);
                        }}
                        className={`flex flex-col items-start justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'border-amber-600 dark:border-amber-500 bg-amber-50/40 dark:bg-amber-950/35'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="w-full space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
                              {String(mod.id).padStart(2, '0')}.
                            </span>
                            <div className="flex items-center gap-2">
                              {modScore !== null && (
                                <span
                                  className={`font-mono text-[11px] font-semibold ${
                                    modScore === 3
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  Kuis {modScore}/3
                                </span>
                              )}
                              {isCurrent ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Sedang Dipelajari</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-sky-800 dark:text-sky-300">
                                  <span>Buka Modul</span>
                                </span>
                              )}
                            </div>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {mod.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {mod.summary}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Mode Eksperimen Terhubung</span>
              <span aria-hidden="true">·</span>
              <span>Menggabungkan Modul 01 sampai Modul 12</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl [text-wrap:balance]">
              Sandbox Terpadu End-to-End Bitcoin
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Lihat bagaimana seluruh komponen Bitcoin saling tersambung dalam satu aliran nyata:
              ubah kunci privat di tahap awal dan amati perubahan alamat, tanda tangan transaksi,
              antrean mempool, hash blok PoW, pesan P2P, hingga pembayaran Lightning Network.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
