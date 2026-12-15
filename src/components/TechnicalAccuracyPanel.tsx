import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ExternalLink, FileCode2, Info } from 'lucide-react';
import { MODULE_TECHNICAL_NOTES } from '../data/technicalNotes';

interface TechnicalAccuracyPanelProps {
  moduleId: number;
}

export function TechnicalAccuracyPanel({ moduleId }: TechnicalAccuracyPanelProps) {
  const [expanded, setExpanded] = useState<boolean>(false);
  const note = MODULE_TECHNICAL_NOTES[moduleId];

  if (!note) return null;

  return (
    <section
      aria-labelledby={`tech-note-heading-${moduleId}`}
      className="mx-auto max-w-6xl px-4 pb-8 sm:px-6"
    >
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="w-full px-4 py-4 sm:px-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
              <FileCode2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Catatan Teknis Mendalam &amp; Keakuratan Sistem Asli Bitcoin</span>
            </div>
            <h3
              id={`tech-note-heading-${moduleId}`}
              className="text-sm font-semibold text-slate-900"
            >
              {note.title}
            </h3>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 self-start sm:self-center shrink-0">
            <span>{expanded ? 'Tutup Rincian' : 'Lihat Fungsi Core & Standar BIP/RFC'}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {expanded && (
          <div className="p-4 sm:p-6 space-y-6 border-t border-slate-200">
            <p className="text-sm leading-relaxed text-slate-700">{note.intro}</p>

            {/* Fungsi Bitcoin Core & Standar BIP/RFC */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Fungsi Spesifik di Kode Sumber Bitcoin Core
                </div>
                <div className="space-y-2.5">
                  {note.coreFunctions.map((fn) => (
                    <div
                      key={fn.symbol}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs font-bold text-slate-900">
                            {fn.symbol}
                          </div>
                          <div className="font-mono text-[11px] text-amber-900">{fn.filePath}</div>
                        </div>
                        <a
                          href={fn.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-800 hover:underline shrink-0"
                        >
                          <span>GitHub</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">{fn.role}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Dokumen Standar Resmi (RFC / FIPS / SEC / BIP)
                </div>
                <div className="space-y-2.5">
                  {note.standards.map((std) => (
                    <div
                      key={std.code}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-sky-900">{std.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900">{std.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">{std.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Audit Transparan: Apa yang 100% Sama vs Penyesuaian Belajar */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-200 pt-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>100% Sama dengan Cara Kerja Bitcoin Asli</span>
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 list-disc pl-4">
                  {note.exactMatches.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Info className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>Yang Disesuaikan Khusus untuk Latihan Belajar</span>
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 list-disc pl-4">
                  {note.learningAdjustments.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
