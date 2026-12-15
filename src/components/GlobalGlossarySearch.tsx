import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  ChevronRight,
  CornerDownLeft,
  Search,
  X,
} from 'lucide-react';
import {
  GLOSSARY_ENTRIES,
  GLOSSARY_MODULE_FILTERS,
  type GlossaryEntry,
} from '../data/glossaryIndex';

interface GlobalGlossarySearchProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onNavigate: (moduleId: number, termId: string) => void;
}

interface IndexedEntry {
  entry: GlossaryEntry;
  term: string;
  short: string;
  haystack: string;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = useMemo(
    () =>
      normalizeText(query)
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  if (tokens.length === 0) return <>{text}</>;

  const tokenSet = new Set(tokens);
  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');

  return (
    <>
      {text.split(pattern).map((part, idx) =>
        tokenSet.has(normalizeText(part)) ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/80 px-0.5 text-amber-950"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

const INDEXED_ENTRIES: IndexedEntry[] = GLOSSARY_ENTRIES.map((entry) => ({
  entry,
  term: normalizeText(entry.term),
  short: normalizeText(entry.shortMeaning),
  haystack: normalizeText(
    [
      entry.term,
      entry.shortMeaning,
      entry.plainExplanation,
      entry.bitcoinRole,
      entry.specReference,
      entry.example,
      entry.moduleShortTitle,
      `modul ${entry.moduleId}`,
    ].join(' ')
  ),
}));

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function GlobalGlossarySearch({
  open,
  onOpen,
  onClose,
  onNavigate,
}: GlobalGlossarySearchProps) {
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<number | 'all'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const results = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

    const scoped = INDEXED_ENTRIES.filter(
      (item) => moduleFilter === 'all' || item.entry.moduleId === moduleFilter
    );

    if (tokens.length === 0) return scoped.map((item) => item.entry);

    const score = (item: IndexedEntry) => {
      let value = 0;
      for (const token of tokens) {
        if (item.term.startsWith(token)) value += 8;
        else if (item.term.includes(token)) value += 5;
        if (item.short.includes(token)) value += 3;
        if (item.haystack.includes(token)) value += 1;
      }
      if (tokens.length > 1 && item.term.includes(normalizedQuery)) value += 10;
      return value;
    };

    return scoped
      .filter((item) => tokens.every((token) => item.haystack.includes(token)))
      .sort((a, b) => score(b) - score(a) || a.entry.moduleId - b.entry.moduleId)
      .map((item) => item.entry);
  }, [query, moduleFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, moduleFilter]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setModuleFilter('all');
      setActiveIndex(0);
      return;
    }

    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (!open) {
        const isShortcut =
          (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) ||
          (event.key === '/' && !isTypingTarget(event.target));
        if (isShortcut) {
          event.preventDefault();
          onOpen();
        }
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
        );
        return;
      }
      if (event.key === 'Enter' && results.length > 0) {
        event.preventDefault();
        const target = results[Math.min(activeIndex, results.length - 1)];
        onNavigate(target.moduleId, target.id);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [open, onOpen, onClose, onNavigate, results, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/60 p-2.5 backdrop-blur-[2px] sm:p-6 sm:pt-[8vh]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian glosarium global"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl sm:max-h-[88dvh]"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
            <BookMarked className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Cari Istilah Bitcoin
            </h2>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {GLOSSARY_ENTRIES.length} istilah dari {GLOSSARY_MODULE_FILTERS.length} modul · cari
              istilah, BIP, atau acuan kode Bitcoin Core
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian glosarium"
            className="min-h-[40px] sm:min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Tutup</span>
          </button>
        </div>

        <div className="shrink-0 space-y-3 border-b border-slate-200 dark:border-slate-800 px-3.5 py-3 sm:px-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Contoh: HASH160, Bech32m, sighash, BIP 341..."
              aria-label="Kata kunci pencarian glosarium"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-2.5 pl-9 pr-10 text-sm text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amber-600 focus:bg-white dark:focus:bg-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Hapus kata kunci"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setModuleFilter('all')}
              className={`min-h-[36px] sm:min-h-[32px] shrink-0 rounded-lg border px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                moduleFilter === 'all'
                  ? 'border-amber-700 bg-amber-700 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              Semua Modul
            </button>
            {GLOSSARY_MODULE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setModuleFilter(filter.id)}
                className={`min-h-[36px] sm:min-h-[32px] shrink-0 rounded-lg border px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                  moduleFilter === filter.id
                    ? 'border-amber-700 bg-amber-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {String(filter.id).padStart(2, '0')}. {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <Search className="h-6 w-6 text-slate-300 dark:text-slate-600" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Tidak ada istilah yang cocok
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Coba kata kunci lain seperti &ldquo;hash&rdquo;, &ldquo;alamat&rdquo;,
                &ldquo;script&rdquo;, atau nama BIP.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setModuleFilter('all');
                }}
                className="mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                Reset pencarian
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {results.map((entry, idx) => (
                <li key={`${entry.moduleId}-${entry.id}`}>
                  <button
                    type="button"
                    data-active={idx === Math.min(activeIndex, results.length - 1)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => onNavigate(entry.moduleId, entry.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      idx === Math.min(activeIndex, results.length - 1)
                        ? 'border-amber-600 dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/35'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-900 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            Modul {String(entry.moduleId).padStart(2, '0')}
                          </span>
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {entry.moduleShortTitle}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                          <Highlight text={entry.term} query={query} />
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          <Highlight text={entry.shortMeaning} query={query} />
                        </p>
                        <p className="mt-1.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {entry.specReference}
                        </p>
                      </div>
                      <ChevronRight
                        className="mt-1 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400 sm:px-5">
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-200">
              {results.length}
            </strong>{' '}
            istilah ditemukan
          </span>
          <span className="hidden sm:flex flex-wrap items-center gap-2.5">
            <span>↑↓ pilih</span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" /> buka di modul
            </span>
            <span>Esc tutup</span>
          </span>
        </div>
      </div>
    </div>
  );
}
