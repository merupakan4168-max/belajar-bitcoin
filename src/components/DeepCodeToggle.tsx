import { ChevronDown, FileCode2 } from 'lucide-react';

interface DeepCodeToggleProps {
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Fase D — Mode Pemula/Mendalam untuk panel perbandingan kode.
 * Secara default pemula hanya melihat versi edukatif; kode asli
 * Bitcoin Core tampil setelah tombol ini ditekan. Tidak ada
 * konten yang dihapus — panel asli hanya disembunyikan sementara.
 */
export function DeepCodeToggle({ expanded, onToggle }: DeepCodeToggleProps) {
  return (
    <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={`inline-flex min-h-[42px] max-w-full min-w-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold break-words transition sm:text-[13px] ${
          expanded
            ? 'border-amber-600 bg-amber-700 text-white hover:bg-amber-800 dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400'
            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
        }`}
      >
        <FileCode2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          {expanded
            ? 'Mode Mendalam aktif — kode asli tampil'
            : 'Mode Mendalam: tampilkan kode asli Bitcoin Core'}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {!expanded && (
        <span className="min-w-0 text-[11px] leading-snug break-words text-slate-500 dark:text-slate-400">
          Untuk pemula, Versi Edukatif di bawah sudah cukup; kode asli bersifat referensi.
        </span>
      )}
    </div>
  );
}
