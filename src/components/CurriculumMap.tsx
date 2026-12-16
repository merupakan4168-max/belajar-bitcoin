import { CURRICULUM_MODULES } from '../data/curriculum';
import type { WorkspaceMode } from './Header';

interface CurriculumMapProps {
  workspaceMode: WorkspaceMode;
  activeModuleId: number;
  quizScores: Record<number, number | null>;
}

/**
 * Header modul yang ringkas di awal konten: judul, ringkasan, skor kuis,
 * dan progres kurikulum. Pemilihan modul berpindah ke sidebar kurikulum.
 */
export function CurriculumMap({ workspaceMode, activeModuleId, quizScores }: CurriculumMapProps) {
  const activeModule =
    CURRICULUM_MODULES.find((m) => m.id === activeModuleId) ?? CURRICULUM_MODULES[0];
  const unlockedModules = CURRICULUM_MODULES.filter((m) => m.status === 'active');
  const completedCount = unlockedModules.filter((m) => (quizScores[m.id] ?? null) !== null).length;
  const activeQuizScore = quizScores[activeModuleId] ?? null;

  return (
    <section id="kurikulum" className="scroll-mt-[7.25rem]">
      <div className="mx-auto w-full max-w-6xl min-w-0 px-4 pb-2 pt-6 sm:px-6 sm:pt-8">
        {workspaceMode === 'modules' ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-ink-soft dark:text-slate-400">
              <span>
                Modul {activeModule.id} dari {unlockedModules.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Belajar Mandiri Cara Kerja Bitcoin</span>
              <span aria-hidden="true">·</span>
              <span>
                {completedCount}/{unlockedModules.length} modul kuis selesai
              </span>
            </div>
            <h1 className="mt-2 max-w-3xl text-[26px] font-bold leading-tight tracking-tight text-ink [text-wrap:balance] dark:text-slate-100 sm:text-4xl sm:leading-[1.15]">
              {activeModule.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <p className="max-w-2xl text-sm leading-relaxed text-ink-soft dark:text-slate-300 sm:text-base">
                {activeModule.summary}
              </p>
              <div className="inline-flex min-h-[38px] shrink-0 items-center rounded-control border border-line bg-white px-3.5 py-2 text-xs shadow-card dark:border-slate-800 dark:bg-slate-900 sm:text-sm">
                <span className="mr-1.5 text-ink-soft dark:text-slate-400">
                  Kuis Modul {activeModule.id}:
                </span>
                <span className="font-mono font-semibold text-ink dark:text-slate-100">
                  {activeQuizScore !== null ? `${activeQuizScore}/3 benar` : 'Belum dicoba'}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-ink-soft dark:text-slate-400">
              <span>Mode Eksperimen Terhubung</span>
              <span aria-hidden="true">·</span>
              <span>Menggabungkan Modul 01 sampai Modul 12</span>
            </div>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-ink [text-wrap:balance] dark:text-slate-100 sm:text-4xl sm:leading-[1.15]">
              Sandbox Terpadu End-to-End Bitcoin
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft dark:text-slate-300 sm:text-base">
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
