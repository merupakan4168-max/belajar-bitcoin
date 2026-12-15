import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, Info, X } from 'lucide-react';
import { GLOSSARY_ENTRIES } from '../data/glossaryIndex';

type OpenGlossaryHandler = (moduleId: number, termId: string) => void;

const GlossaryTipContext = createContext<OpenGlossaryHandler | null>(null);

export function GlossaryTipProvider({
  onOpenGlossary,
  children,
}: {
  onOpenGlossary: OpenGlossaryHandler;
  children: ReactNode;
}) {
  return (
    <GlossaryTipContext.Provider value={onOpenGlossary}>{children}</GlossaryTipContext.Provider>
  );
}

interface TermTipProps {
  moduleId: number;
  termId: string;
  children: ReactNode;
}

/**
 * Istilah yang bisa diketuk untuk arti singkat di tempat.
 *
 * Panel arti dirender inline (mengalir di dalam teks, bukan popover
 * absolut) sehingga tidak pernah keluar viewport, tidak menutupi
 * kontrol simulator, dan otomatis aman di layar 320px sampai desktop.
 */
export function TermTip({ moduleId, termId, children }: TermTipProps) {
  const onOpenGlossary = useContext(GlossaryTipContext);
  const [open, setOpen] = useState(false);
  const entry = useMemo(
    () => GLOSSARY_ENTRIES.find((item) => item.moduleId === moduleId && item.id === termId),
    [moduleId, termId]
  );

  if (!entry) return <>{children}</>;

  return (
    <span className="min-w-0 max-w-full">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Arti istilah ${entry.term}`}
        title={`Arti: ${entry.term}`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="-mx-0.5 inline cursor-pointer rounded-sm px-0.5 font-medium text-amber-900 underline decoration-amber-600 decoration-dotted decoration-2 underline-offset-4 transition-colors hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
      >
        {children}
        <Info className="ml-1 inline h-3.5 w-3.5 align-[-2px] text-amber-700" aria-hidden="true" />
      </button>
      {open && (
        <span className="mt-2 block w-full min-w-0 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-left shadow-sm">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0 break-words text-[13px] font-semibold leading-snug text-slate-900">
              {entry.term}
              <span className="ml-2 shrink-0 font-normal text-slate-500">
                Modul {String(entry.moduleId).padStart(2, '0')}
              </span>
            </span>
            <button
              type="button"
              aria-label="Tutup arti istilah"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
              }}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-amber-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
          <span className="mt-1 block min-w-0 break-words text-[13px] leading-relaxed text-slate-700">
            {entry.shortMeaning}
          </span>
          <span className="mt-1 block min-w-0 break-words text-xs leading-relaxed text-slate-500">
            {entry.specReference}
          </span>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onOpenGlossary(entry.moduleId, entry.id);
              }}
              className="mt-2.5 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              Buka di glosarium
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </span>
      )}
    </span>
  );
}
