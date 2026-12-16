import { Bitcoin, ChevronRight, Menu, Moon, Search, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';

export type WorkspaceMode = 'modules' | 'sandbox';

interface HeaderProps {
  workspaceMode: WorkspaceMode;
  onOpenGlossarySearch: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  activeModule: { id: number; shortTitle: string } | null;
}

export function Header({
  workspaceMode,
  onOpenGlossarySearch,
  theme,
  onToggleTheme,
  onOpenMobileNav,
  activeModule,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Buka kurikulum"
          className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-control border border-line bg-white p-2 text-slate-700 transition-colors hover:bg-surface-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <a
          href="#kurikulum"
          className="flex min-w-0 items-center gap-2 lg:hidden"
          aria-label="Belajar Bitcoin — ke ringkasan modul"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
            <Bitcoin className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate font-display text-sm font-bold text-ink dark:text-slate-100">
            Belajar Bitcoin
          </span>
        </a>

        {workspaceMode === 'modules' && activeModule ? (
          <nav aria-label="Posisi modul" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
            <span className="font-mono text-xs font-bold text-brand-deep dark:text-amber-300">
              MODUL {String(activeModule.id).padStart(2, '0')}
            </span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-soft dark:text-slate-500" aria-hidden="true" />
            <span className="truncate font-semibold text-ink dark:text-slate-100">{activeModule.shortTitle}</span>
            <span className="shrink-0 text-ink-soft dark:text-slate-500">dari 12 modul</span>
          </nav>
        ) : (
          <nav aria-label="Posisi modul" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
            <span className="truncate font-semibold text-ink dark:text-slate-100">Sandbox Terpadu End-to-End</span>
          </nav>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onOpenGlossarySearch}
            aria-label="Cari istilah (Ctrl+K atau /)"
            title="Cari istilah (Ctrl+K atau /)"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-control border border-line bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-surface-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 md:px-3 cursor-pointer"
          >
            <Search className="h-4 w-4 shrink-0 text-brand-deep dark:text-amber-400" aria-hidden="true" />
            <span className="hidden md:inline">Cari Istilah</span>
            <kbd className="hidden rounded border border-line bg-cream px-1 font-mono text-[10px] text-ink-soft dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 lg:inline">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-control border border-line bg-white p-2 text-slate-700 transition-colors hover:bg-surface-soft dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 dark:text-slate-200" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
