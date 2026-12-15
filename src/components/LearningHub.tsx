import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  GraduationCap,
  Layers,
  ListChecks,
  RotateCcw,
  Shuffle,
  Target,
  Trophy,
} from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { GLOSSARY_ENTRIES } from '../data/glossaryIndex';
import { GUIDED_SCENARIOS } from '../data/guidedScenarios';
import { MODULE1_QUIZ } from '../data/module1Content';
import { MODULE2_QUIZ } from '../data/module2Content';
import { MODULE3_QUIZ } from '../data/module3Content';
import { MODULE4_QUIZ } from '../data/module4Content';
import { MODULE5_QUIZ } from '../data/module5Content';
import { MODULE6_QUIZ } from '../data/module6Content';
import { MODULE7_QUIZ } from '../data/module7Content';
import { MODULE8_QUIZ } from '../data/module8Content';
import { MODULE9_QUIZ } from '../data/module9Content';
import { MODULE10_QUIZ } from '../data/module10Content';
import { MODULE11_QUIZ } from '../data/module11Content';
import { MODULE12_QUIZ } from '../data/module12Content';

interface LearningHubProps {
  quizScores: Record<number, number | null>;
  quizAnswers: Record<number, Record<string, number>>;
  activeModuleId: number;
  onSelectModule: (id: number) => void;
  onOpenGlossary: (moduleId: number, termId: string) => void;
}

interface ReviewQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const QUIZ_BANK: Record<number, ReviewQuestion[]> = {
  1: MODULE1_QUIZ,
  2: MODULE2_QUIZ,
  3: MODULE3_QUIZ,
  4: MODULE4_QUIZ,
  5: MODULE5_QUIZ,
  6: MODULE6_QUIZ,
  7: MODULE7_QUIZ,
  8: MODULE8_QUIZ,
  9: MODULE9_QUIZ,
  10: MODULE10_QUIZ,
  11: MODULE11_QUIZ,
  12: MODULE12_QUIZ,
};

const KNOWN_STORAGE_KEY = 'btc_lab_review_known_v1';
const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];

function readScenarioDone(moduleId: number): number {
  const content = GUIDED_SCENARIOS[moduleId];
  if (!content) return 0;
  try {
    const raw = window.localStorage.getItem(`btc_lab_scenario_m${moduleId}_v1`);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return 0;
    const saved = parsed.filter((item): item is string => typeof item === 'string');
    return content.steps.filter((step) => saved.includes(step.id)).length;
  } catch {
    return 0;
  }
}

function readKnownTerms(): string[] {
  try {
    const raw = window.localStorage.getItem(KNOWN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function LearningHub({
  quizScores,
  quizAnswers,
  activeModuleId,
  onSelectModule,
  onOpenGlossary,
}: LearningHubProps) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<'terms' | 'wrong'>('terms');
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [wrongSelected, setWrongSelected] = useState<number | null>(null);
  const [hideKnown, setHideKnown] = useState(false);
  const [knownTerms, setKnownTerms] = useState<string[]>(() => readKnownTerms());
  const [termOrder, setTermOrder] = useState<number[] | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(KNOWN_STORAGE_KEY, JSON.stringify(knownTerms));
    } catch {
      // Penyimpanan lokal tidak tersedia; tanda hanya berlaku sesi ini.
    }
  }, [knownTerms]);

  const moduleProgress = useMemo(() => {
    return CURRICULUM_MODULES.filter((m) => m.status === 'active').map((module) => {
      const bank = QUIZ_BANK[module.id] ?? [];
      const answers = quizAnswers[module.id] ?? {};
      const answeredCount = bank.filter((q) => answers[q.id] !== undefined).length;
      const score = quizScores[module.id] ?? null;
      const scenarioDone = readScenarioDone(module.id);
      const scenarioTotal = GUIDED_SCENARIOS[module.id]?.steps.length ?? 0;
      const quizFraction = bank.length > 0 ? answeredCount / bank.length : 0;
      const scenarioFraction = scenarioTotal > 0 ? scenarioDone / scenarioTotal : 0;
      const percent = Math.round(((quizFraction + scenarioFraction) / 2) * 100);
      const completed =
        score !== null && scenarioTotal > 0 && scenarioDone === scenarioTotal;
      return {
        module,
        bank,
        answeredCount,
        score,
        scenarioDone,
        scenarioTotal,
        percent,
        completed,
      };
    });
    // activeModuleId ikut menjadi dependensi agar progres skenario yang baru
    // dicentang di modul aktif terbaca ulang saat pengguna berpindah modul.
  }, [quizScores, quizAnswers, activeModuleId]);

  const stats = useMemo(() => {
    const completedModules = moduleProgress.filter((p) => p.completed).length;
    const perfectQuizzes = moduleProgress.filter(
      (p) => p.score !== null && p.bank.length > 0 && p.score === p.bank.length,
    ).length;
    const overallPercent =
      moduleProgress.length > 0
        ? Math.round(
            moduleProgress.reduce((acc, p) => acc + p.percent, 0) / moduleProgress.length,
          )
        : 0;
    return { completedModules, perfectQuizzes, overallPercent };
  }, [moduleProgress]);

  const wrongQuestions = useMemo(() => {
    const items: Array<{ moduleId: number; moduleShortTitle: string; question: ReviewQuestion }> =
      [];
    for (const module of CURRICULUM_MODULES) {
      const bank = QUIZ_BANK[module.id] ?? [];
      const answers = quizAnswers[module.id] ?? {};
      for (const question of bank) {
        const picked = answers[question.id];
        if (picked !== undefined && picked !== question.correctIndex) {
          items.push({ moduleId: module.id, moduleShortTitle: module.shortTitle, question });
        }
      }
    }
    return items;
  }, [quizAnswers]);

  const visibleTerms = useMemo(() => {
    const known = new Set(knownTerms);
    const base = termOrder
      ? termOrder.map((i) => GLOSSARY_ENTRIES[i]).filter(Boolean)
      : GLOSSARY_ENTRIES;
    return hideKnown ? base.filter((t) => !known.has(`${t.moduleId}:${t.id}`)) : base;
  }, [termOrder, hideKnown, knownTerms]);

  const deckLength = mode === 'terms' ? visibleTerms.length : wrongQuestions.length;
  const safeIndex = deckLength === 0 ? 0 : Math.min(cardIndex, deckLength - 1);
  const activeTerm = mode === 'terms' ? visibleTerms[safeIndex] : undefined;
  const activeWrong = mode === 'wrong' ? wrongQuestions[safeIndex] : undefined;
  const activeTermKey = activeTerm ? `${activeTerm.moduleId}:${activeTerm.id}` : null;
  const isActiveTermKnown = activeTermKey !== null && knownTerms.includes(activeTermKey);

  const goToCard = (next: number) => {
    if (deckLength === 0) return;
    setCardIndex(((next % deckLength) + deckLength) % deckLength);
    setRevealed(false);
    setWrongSelected(null);
  };

  const switchMode = (nextMode: 'terms' | 'wrong') => {
    setMode(nextMode);
    setCardIndex(0);
    setRevealed(false);
    setWrongSelected(null);
  };

  const toggleKnown = () => {
    if (!activeTermKey) return;
    setKnownTerms((current) =>
      current.includes(activeTermKey)
        ? current.filter((key) => key !== activeTermKey)
        : [...current, activeTermKey],
    );
  };

  const shuffleTerms = () => {
    const indices = GLOSSARY_ENTRIES.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    setTermOrder(indices);
    setCardIndex(0);
    setRevealed(false);
  };

  return (
    <section
      aria-label="Pusat Belajar"
      className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 sm:px-6 sm:pt-8"
    >
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 grow basis-56">
            <p className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-[10px] font-bold tracking-widest text-amber-300 uppercase dark:bg-amber-400 dark:text-slate-950">
              <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Pusat Belajar
            </p>
            <h2 className="mt-3 min-w-0 text-xl font-bold break-words text-slate-900 sm:text-2xl dark:text-slate-50">
              Progres &amp; Ulasan Belajar
            </h2>
            <p className="mt-2 min-w-0 text-sm leading-relaxed break-words text-slate-600 dark:text-slate-300">
              Ringkasan kuis dan skenario terpandu yang sudah Anda kerjakan, ditambah kartu
              ulasan untuk mengulang istilah glosarium dan soal yang pernah salah. Semua
              tersimpan lokal di perangkat ini.
            </p>
          </div>
          <div className="min-w-0 shrink-0 rounded-xl bg-amber-50 px-3 py-2 text-right dark:bg-slate-800">
            <p className="text-sm font-bold whitespace-nowrap text-amber-900 dark:text-amber-200">
              {stats.overallPercent}% selesai
            </p>
            <p className="mt-0.5 text-[11px] font-medium whitespace-nowrap text-amber-700 dark:text-amber-300/80">
              {stats.completedModules}/12 modul tuntas
            </p>
          </div>
        </div>

        <div
          className="mt-4 h-2 min-w-0 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={stats.overallPercent}
          aria-label={`Progres belajar keseluruhan ${stats.overallPercent} persen`}
        >
          <div
            className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
            style={{ width: `${stats.overallPercent}%` }}
          />
        </div>

        <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            {expanded ? 'Tutup Pusat Belajar' : 'Buka Pusat Belajar'}
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          <span className="min-w-0 text-xs leading-relaxed break-words text-slate-500 dark:text-slate-400">
            Kuis sempurna: {stats.perfectQuizzes} · Istilah dikenal: {knownTerms.length}/
            {GLOSSARY_ENTRIES.length} · Soal salah untuk diulang: {wrongQuestions.length}
          </span>
        </div>

        {expanded && (
          <div className="mt-6 min-w-0 space-y-8">
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {moduleProgress.map((p) => (
                <article
                  key={p.module.id}
                  className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <h3 className="min-w-0 text-sm font-bold break-words text-slate-900 dark:text-slate-50">
                      Modul {pad2(p.module.id)} — {p.module.shortTitle}
                    </h3>
                    {p.completed ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                        <Trophy className="h-3 w-3" aria-hidden="true" />
                        Tuntas
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 min-w-0 text-xs leading-relaxed break-words text-slate-600 dark:text-slate-300">
                    Kuis:{' '}
                    {p.score === null
                      ? `belum selesai (${p.answeredCount}/${p.bank.length} dijawab)`
                      : `${p.score}/${p.bank.length} benar`}
                    <br />
                    Skenario terpandu: {p.scenarioDone}/{p.scenarioTotal} langkah
                  </p>
                  <div
                    className="mt-3 h-1.5 min-w-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={p.percent}
                    aria-label={`Progres Modul ${pad2(p.module.id)} ${p.percent} persen`}
                  >
                    <div
                      className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
                      style={{ width: `${p.percent}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectModule(p.module.id)}
                    className="mt-3 inline-flex min-h-[38px] items-center justify-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {p.module.id === activeModuleId ? 'Sedang dibuka' : 'Buka modul'}
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>

            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <h3 className="inline-flex min-w-0 items-center gap-2 text-lg font-bold break-words text-slate-900 dark:text-slate-50">
                  <Layers className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  Mode Ulasan
                </h3>
                <div
                  className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
                  role="tablist"
                  aria-label="Jenis kartu ulasan"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'terms'}
                    onClick={() => switchMode('terms')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      mode === 'terms'
                        ? 'bg-slate-900 text-amber-200 dark:bg-amber-400 dark:text-slate-950'
                        : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-900'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Istilah Glosarium
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'wrong'}
                    onClick={() => switchMode('wrong')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      mode === 'wrong'
                        ? 'bg-slate-900 text-amber-200 dark:bg-amber-400 dark:text-slate-950'
                        : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-900'
                    }`}
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Soal Salah Saya ({wrongQuestions.length})
                  </button>
                </div>
              </div>

              <div className="mt-4 min-w-0 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-900/60 dark:bg-slate-800/60">
                {mode === 'terms' ? (
                  activeTerm ? (
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold tracking-widest text-amber-800 uppercase dark:text-amber-300">
                        Kartu {safeIndex + 1} dari {visibleTerms.length} · Modul{' '}
                        {pad2(activeTerm.moduleId)} — {activeTerm.moduleShortTitle}
                      </p>
                      <h4 className="mt-2 min-w-0 text-xl font-bold break-words text-slate-950 dark:text-slate-50">
                        {activeTerm.term}
                      </h4>
                      {!revealed ? (
                        <p className="mt-2 min-w-0 text-sm leading-relaxed break-words text-slate-600 dark:text-slate-300">
                          Coba sebutkan artinya dengan kata-kata sendiri, lalu buka jawabannya.
                        </p>
                      ) : (
                        <div className="mt-3 min-w-0 space-y-2 text-sm leading-relaxed break-words text-slate-800 dark:text-slate-100">
                          <p>
                            <strong className="font-semibold">Arti singkat:</strong>{' '}
                            {activeTerm.shortMeaning}
                          </p>
                          <p>{activeTerm.plainExplanation}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Referensi: {activeTerm.specReference}
                          </p>
                        </div>
                      )}
                      <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
                        {!revealed && (
                          <button
                            type="button"
                            onClick={() => setRevealed(true)}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                          >
                            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Lihat arti
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={toggleKnown}
                          aria-pressed={isActiveTermKnown}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <CheckCircle2
                            className={`h-4 w-4 shrink-0 ${
                              isActiveTermKnown
                                ? 'text-emerald-600 dark:text-emerald-300'
                                : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          {isActiveTermKnown ? 'Sudah dikenal' : 'Tandai sudah dikenal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenGlossary(activeTerm.moduleId, activeTerm.id)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
                        >
                          Buka di glosarium
                          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="min-w-0 text-sm leading-relaxed break-words text-slate-700 dark:text-slate-200">
                      Semua istilah sudah ditandai dikenal. Matikan opsi “Sembunyikan yang
                      sudah dikenal” bila ingin mengulang lagi.
                    </p>
                  )
                ) : activeWrong ? (
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-widest text-amber-800 uppercase dark:text-amber-300">
                      Kartu {safeIndex + 1} dari {wrongQuestions.length} · Modul{' '}
                      {pad2(activeWrong.moduleId)} — {activeWrong.moduleShortTitle}
                    </p>
                    <h4 className="mt-2 min-w-0 text-base font-bold break-words text-slate-950 dark:text-slate-50">
                      {activeWrong.question.question}
                    </h4>
                    <div className="mt-3 grid min-w-0 grid-cols-1 gap-2">
                      {activeWrong.question.options.map((option, index) => {
                        const isCorrect = index === activeWrong.question.correctIndex;
                        const isPicked = index === wrongSelected;
                        const answered = wrongSelected !== null;
                        return (
                          <button
                            key={`${activeWrong.question.id}-${index}`}
                            type="button"
                            disabled={answered}
                            onClick={() => setWrongSelected(index)}
                            className={`flex min-h-[44px] w-full min-w-0 items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm leading-relaxed break-words transition ${
                              answered && isCorrect
                                ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-100'
                                : answered && isPicked
                                  ? 'border-red-300 bg-red-50 font-semibold text-red-950 dark:border-red-700 dark:bg-red-950/40 dark:text-red-100'
                                  : 'border-slate-200 bg-white text-slate-800 hover:border-amber-300 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-amber-600'
                            }`}
                          >
                            <span
                              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-amber-200 dark:bg-amber-400 dark:text-slate-950"
                              aria-hidden="true"
                            >
                              {OPTION_LABELS[index] ?? index + 1}
                            </span>
                            <span className="min-w-0">{option}</span>
                          </button>
                        );
                      })}
                    </div>
                    {wrongSelected !== null && (
                      <p className="mt-3 min-w-0 rounded-lg border-l-4 border-amber-400 bg-white px-3 py-2 text-[13px] leading-relaxed break-words text-slate-800 dark:bg-slate-900 dark:text-slate-100">
                        <strong className="font-semibold">
                          {wrongSelected === activeWrong.question.correctIndex
                            ? 'Benar. '
                            : 'Belum tepat. '}
                        </strong>
                        {activeWrong.question.explanation}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="flex min-w-0 items-start gap-2 text-sm leading-relaxed break-words text-slate-700 dark:text-slate-200">
                    <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                    <span className="min-w-0">
                      Belum ada soal yang salah dari kuis yang sudah dikerjakan. Kerjakan kuis
                      di modul mana pun — jawaban yang keliru akan muncul di sini untuk
                      diulang.
                    </span>
                  </p>
                )}

                <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToCard(safeIndex - 1)}
                    disabled={deckLength <= 1}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => goToCard(safeIndex + 1)}
                    disabled={deckLength <= 1}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                  {mode === 'terms' && (
                    <>
                      <button
                        type="button"
                        onClick={shuffleTerms}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Acak kartu
                      </button>
                      <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 select-none dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={hideKnown}
                          onChange={(event) => {
                            setHideKnown(event.target.checked);
                            setCardIndex(0);
                            setRevealed(false);
                          }}
                          className="h-5 w-5 shrink-0 cursor-pointer rounded accent-amber-600"
                        />
                        Sembunyikan yang sudah dikenal
                      </label>
                    </>
                  )}
                  {mode === 'wrong' && wrongQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex(Math.floor(Math.random() * wrongQuestions.length));
                        setWrongSelected(null);
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Soal acak
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
