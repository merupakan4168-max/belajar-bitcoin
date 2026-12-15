import { useState } from 'react';
import { ExternalLink, Code2 } from 'lucide-react';
import { MODULE1_CODE_EXAMPLES } from '../../data/module1Content';

export function CodeComparison() {
  const [selectedId, setSelectedId] = useState<string>(MODULE1_CODE_EXAMPLES[0].id);

  const activeExample =
    MODULE1_CODE_EXAMPLES.find((ex) => ex.id === selectedId) ?? MODULE1_CODE_EXAMPLES[0];

  return (
    <section id="kode" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Code2 className="h-4 w-4 text-amber-800" aria-hidden="true" />
            <span>04. Cuplikan Kode Asli vs Versi Belajar</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Bagaimana Bitcoin Core Menulisnya?
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Anda tidak perlu menguasai bahasa C++ untuk memahami bagian ini—cukup lihat alur
            langkahnya di ringkasan kanan, lalu cocokkan dengan file asli di sebelah kiri.
          </p>
        </div>
      </div>

      {/* File Selector Tabs */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {MODULE1_CODE_EXAMPLES.map((ex) => {
          const isActive = ex.id === activeExample.id;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => setSelectedId(ex.id)}
              className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {ex.filePath}
            </button>
          );
        })}
      </div>

      {/* Plain-language guide before showing code */}
      <div className="mt-4 flex flex-col gap-3 rounded-t-xl border border-b-0 border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900">{activeExample.title}</h3>
          <p className="text-sm text-slate-700">{activeExample.plainGuide}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-0.5">
            <span>
              File: <code className="font-mono text-slate-800">{activeExample.filePath}</code>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Fungsi: <code className="font-mono text-slate-800">{activeExample.functionName}</code>
            </span>
          </div>
        </div>

        <a
          href={activeExample.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <span>Lihat di GitHub</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        </a>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-b-xl border border-slate-200 bg-white lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <div className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3">
              <span className="text-xs font-semibold text-amber-900">
                KODE ASLI BITCOIN CORE ({activeExample.languageNote})
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-[10px] sm:text-xs leading-relaxed text-slate-100 break-all sm:break-normal">
              <code className="whitespace-pre-wrap">{activeExample.originalCode}</code>
            </pre>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {activeExample.originalSummary}
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3">
              <span className="text-xs font-semibold text-sky-900">
                VERSI DISEDERHANAKAN (Alur Logika)
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-4 font-mono text-[10px] sm:text-xs leading-relaxed text-slate-800 break-all sm:break-normal">
              <code className="whitespace-pre-wrap">{activeExample.simplifiedCode}</code>
            </pre>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            {activeExample.simplifiedSummary}
          </p>
        </div>
      </div>
    </section>
  );
}
