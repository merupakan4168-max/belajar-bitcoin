import { Moon, Search, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';

export type WorkspaceMode = 'modules' | 'sandbox';

interface HeaderProps {
  workspaceMode: WorkspaceMode;
  onJumpToSimulator: () => void;
  onOpenGlossarySearch: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const MOBILE_ANCHORS = [
  { href: '#kurikulum', label: 'Kurikulum' },
  { href: '#penjelasan', label: 'Penjelasan' },
  { href: '#simulasi', label: 'Simulasi' },
  { href: '#kalkulator', label: 'Hitung' },
  { href: '#glosarium', label: 'Glosarium' },
  { href: '#kode', label: 'Kode Asli' },
  { href: '#kuis', label: 'Kuis' },
];

export function Header({
  workspaceMode,
  onJumpToSimulator,
  onOpenGlossarySearch,
  theme,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
        <a
          href="#kurikulum"
          className="min-w-0 truncate text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
        >
          Laboratorium Bitcoin
        </a>

        {workspaceMode === 'modules' ? (
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-4 xl:gap-5 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#kurikulum"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Kurikulum
            </a>
            <a
              href="#penjelasan"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Penjelasan
            </a>
            <a
              href="#simulasi"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi
            </a>
            <a
              href="#kalkulator"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Hitung
            </a>
            <a
              href="#glosarium"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Glosarium
            </a>
            <a
              href="#kode"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Kode Asli
            </a>
            <a
              href="#kuis"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Kuis
            </a>
          </nav>
        ) : (
          <nav
            aria-label="Navigasi sandbox"
            className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#kurikulum"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Mode Belajar
            </a>
            <a
              href="#sandbox-tahapan"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Alur 7 Tahap
            </a>
            <a
              href="#sandbox-kontrol"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Panel Parameter
            </a>
          </nav>
        )}

        <div className="flex items-center shrink-0 gap-1.5 sm:gap-2">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGlossarySearch}
            aria-label="Cari istilah di seluruh glosarium"
            title="Cari istilah (Ctrl+K atau /)"
            className="hidden lg:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <span>Cari Istilah</span>
            <kbd className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
              Ctrl K
            </kbd>
          </button>

          {workspaceMode === 'modules' && (
            <button
              type="button"
              onClick={onJumpToSimulator}
              className="hidden lg:inline-flex min-h-[38px] rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coba Simulasi
            </button>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Quick-Jump Strip */}
      <nav
        aria-label="Navigasi cepat layar kecil"
        className="lg:hidden border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={onOpenGlossarySearch}
          className="inline-flex min-h-[34px] items-center rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:text-amber-200 active:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          Cari Istilah
        </button>
        {workspaceMode === 'modules' ? (
          MOBILE_ANCHORS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[34px] items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))
        ) : (
          <>
            <a
              href="#kurikulum"
              className="inline-flex min-h-[34px] items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Mode Belajar
            </a>
            <a
              href="#sandbox-tahapan"
              className="inline-flex min-h-[34px] items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Alur 7 Tahap
            </a>
            <a
              href="#sandbox-kontrol"
              className="inline-flex min-h-[34px] items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Panel Parameter
            </a>
          </>
        )}
      </nav>
    </header>
  );
}
