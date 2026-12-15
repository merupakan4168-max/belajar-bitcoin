import { Search } from 'lucide-react';

interface HeaderProps {
  onJumpToSimulator: () => void;
  onOpenGlossarySearch: () => void;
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

export function Header({ onJumpToSimulator, onOpenGlossarySearch }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
        <a
          href="#kurikulum"
          className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          Laboratorium Bitcoin
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden lg:flex items-center gap-4 xl:gap-5 text-sm font-medium text-slate-600"
        >
          <a
            href="#kurikulum"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Kurikulum
          </a>
          <a
            href="#penjelasan"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Penjelasan
          </a>
          <a
            href="#simulasi"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Simulasi
          </a>
          <a
            href="#kalkulator"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Hitung
          </a>
          <a
            href="#glosarium"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Glosarium
          </a>
          <a
            href="#kode"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Kode Asli
          </a>
          <a
            href="#kuis"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Kuis
          </a>
        </nav>

        <div className="flex items-center shrink-0 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenGlossarySearch}
            aria-label="Cari istilah di seluruh glosarium"
            title="Cari istilah (Ctrl+K atau /)"
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs sm:px-3 font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span className="hidden sm:inline">Cari Istilah</span>
            <kbd className="hidden lg:inline rounded border border-slate-300 bg-slate-50 px-1 font-mono text-[10px] text-slate-500">
              Ctrl K
            </kbd>
          </button>
          <button
            type="button"
            onClick={onJumpToSimulator}
            className="min-h-[38px] rounded-lg bg-amber-700 px-2.5 py-2 text-xs sm:text-sm sm:px-4 font-medium text-white hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Coba Simulasi
          </button>
        </div>
      </div>

      {/* Mobile / Android Quick-Jump Strip */}
      <nav
        aria-label="Navigasi cepat layar kecil"
        className="lg:hidden border-t border-slate-100 bg-slate-50/90 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={onOpenGlossarySearch}
          className="inline-flex min-h-[34px] items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 active:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          Cari Istilah
        </button>
        {MOBILE_ANCHORS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex min-h-[34px] items-center rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 active:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
