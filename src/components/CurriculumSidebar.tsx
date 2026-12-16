import { Bitcoin, CheckCircle2, Layers, Moon, Search, Sun, Workflow } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';
import type { WorkspaceMode } from './Header';

interface CurriculumSidebarProps {
  workspaceMode: WorkspaceMode;
  onChangeWorkspaceMode: (mode: WorkspaceMode) => void;
  activeModuleId: number;
  onSelectModule: (moduleId: number) => void;
  quizScores: Record<number, number | null>;
  onOpenGlossarySearch: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateModule?: () => void;
}

const MODULE_GROUPS: { label: string; ids: number[] }[] = [
  { label: 'Fondasi Kriptografis', ids: [1, 2, 3] },
  { label: 'Transaksi, Script & Tanda Tangan', ids: [4, 5, 6, 7] },
  { label: 'Jaringan & Konsensus', ids: [8, 9, 10, 11] },
  { label: 'Skalabilitas', ids: [12] },
];

export function CurriculumSidebarContent({
  workspaceMode,
  onChangeWorkspaceMode,
  activeModuleId,
  onSelectModule,
  quizScores,
  onOpenGlossarySearch,
  theme,
  onToggleTheme,
  onNavigateModule,
}: CurriculumSidebarProps) {
  const unlocked = CURRICULUM_MODULES.filter((m) => m.status === 'active');
  const completedCount = unlocked.filter((m) => (quizScores[m.id] ?? null) !== null).length;
  const perfectCount = unlocked.filter((m) => quizScores[m.id] === 3).length;
  const progressPercent = Math.round((completedCount / Math.max(1, unlocked.length)) * 100);

  const handleSelect = (id: number) => {
    if (workspaceMode !== 'modules') onChangeWorkspaceMode('modules');
    onSelectModule(id);
    onNavigateModule?.();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Identitas produk */}
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-card">
          <Bitcoin className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-base font-bold leading-tight text-ink dark:text-slate-100">
            Belajar Bitcoin
          </span>
          <span className="block text-[11px] font-medium leading-tight text-ink-soft dark:text-slate-400">
            Cara Kerja Bitcoin
          </span>
        </span>
      </div>

      {/* Pemilih workspace */}
      <div className="px-4 pb-4">
        <div
          role="tablist"
          aria-label="Mode ruang belajar"
          className="grid grid-cols-2 gap-1 rounded-control border border-line bg-cream p-1 dark:border-slate-800 dark:bg-slate-950"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'modules'}
            onClick={() => onChangeWorkspaceMode('modules')}
            className={`inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              workspaceMode === 'modules'
                ? 'bg-white text-ink shadow-card dark:bg-slate-800 dark:text-slate-100'
                : 'text-ink-soft hover:text-ink dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-brand-deep dark:text-amber-400" aria-hidden="true" />
            <span className="truncate">12 Modul</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'sandbox'}
            onClick={() => onChangeWorkspaceMode('sandbox')}
            className={`inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              workspaceMode === 'sandbox'
                ? 'bg-white text-ink shadow-card dark:bg-slate-800 dark:text-slate-100'
                : 'text-ink-soft hover:text-ink dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Workflow className="h-3.5 w-3.5 shrink-0 text-brand-deep dark:text-amber-400" aria-hidden="true" />
            <span className="truncate">Sandbox</span>
          </button>
        </div>

        <div className="mt-4 rounded-card border border-line bg-surface-soft p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold text-ink dark:text-slate-100">Progres belajar</span>
            <span className="font-mono text-[11px] font-semibold text-brand-deep dark:text-amber-300">
              {progressPercent}%
            </span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-line dark:bg-slate-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            aria-label={`Progres belajar ${progressPercent} persen`}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-soft dark:text-slate-400">
            {completedCount}/12 modul kuis selesai · {perfectCount} sempurna
          </p>
        </div>
      </div>

      {/* Daftar modul */}
      <nav aria-label="Daftar modul" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {MODULE_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <h2 className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-soft dark:text-slate-500">
              {group.label}
            </h2>
            <ul className="space-y-1">
              {group.ids.map((id) => {
                const mod = CURRICULUM_MODULES.find((m) => m.id === id);
                if (!mod) return null;
                const isCurrent = workspaceMode === 'modules' && mod.id === activeModuleId;
                const score = quizScores[mod.id] ?? null;
                return (
                  <li key={mod.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(mod.id)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`flex min-h-[42px] w-full min-w-0 items-center gap-2.5 rounded-control border px-2.5 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-brand-deep/50 bg-brand-soft font-semibold text-ink dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-100'
                          : 'border-transparent text-slate-700 hover:border-line hover:bg-cream dark:text-slate-300 dark:hover:border-slate-800 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] font-bold shrink-0 ${
                          isCurrent ? 'text-brand-deep dark:text-amber-300' : 'text-ink-soft dark:text-slate-500'
                        }`}
                      >
                        {String(mod.id).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{mod.shortTitle}</span>
                      {score === 3 ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                          aria-label="Kuis sempurna 3 dari 3"
                        />
                      ) : score !== null ? (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-brand"
                          aria-label={`Kuis selesai ${score} dari 3 benar`}
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Aksi bawah */}
      <div className="space-y-2 border-t border-line px-4 py-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onOpenGlossarySearch}
          className="inline-flex min-h-[40px] w-full items-center gap-2 rounded-control border border-line bg-white px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-400" aria-hidden="true" />
          <span className="flex-1 text-left">Cari Istilah</span>
          <kbd className="hidden rounded border border-line bg-cream px-1.5 font-mono text-[10px] text-ink-soft dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 sm:inline">
            Ctrl K
          </kbd>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-control border border-line bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-surface-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 dark:text-slate-200" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
          <PWAInstallButton compact />
        </div>
      </div>
    </div>
  );
}

export function CurriculumSidebar(props: CurriculumSidebarProps) {
  return (
    <aside
      aria-label="Sidebar kurikulum"
      className="sticky top-0 hidden h-screen w-[272px] shrink-0 border-r border-line bg-white dark:border-slate-800 dark:bg-slate-900 lg:block"
    >
      <CurriculumSidebarContent {...props} />
    </aside>
  );
}
