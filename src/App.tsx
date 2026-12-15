import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Header } from './components/Header';
import { GlobalGlossarySearch } from './components/GlobalGlossarySearch';
import { CurriculumMap } from './components/CurriculumMap';
import { TechnicalAccuracyPanel } from './components/TechnicalAccuracyPanel';
import { BeginnerStoryCard } from './components/BeginnerStoryCard';
import { ModuleTakeaways } from './components/ModuleTakeaways';
import { GlossaryTipProvider } from './components/GlossaryTip';
import { ConceptSection } from './components/module1/ConceptSection';
import { HashSimulator } from './components/module1/HashSimulator';
import { ByteHexVisualizer } from './components/module1/ByteHexVisualizer';
import { GlossarySection } from './components/module1/GlossarySection';
import { CodeComparison } from './components/module1/CodeComparison';
import { QuizSection } from './components/module1/QuizSection';
import { CalculatorSectionM1 } from './components/module1/CalculatorSectionM1';
import { ConceptSectionM2 } from './components/module2/ConceptSectionM2';
import { KeyCurveSimulator } from './components/module2/KeyCurveSimulator';
import { CalculatorSectionM2 } from './components/module2/CalculatorSectionM2';
import { GlossarySectionM2 } from './components/module2/GlossarySectionM2';
import { CodeComparisonM2 } from './components/module2/CodeComparisonM2';
import { QuizSectionM2 } from './components/module2/QuizSectionM2';
import { ConceptSectionM3 } from './components/module3/ConceptSectionM3';
import { AddressSimulator } from './components/module3/AddressSimulator';
import { CalculatorSectionM3 } from './components/module3/CalculatorSectionM3';
import { GlossarySectionM3 } from './components/module3/GlossarySectionM3';
import { CodeComparisonM3 } from './components/module3/CodeComparisonM3';
import { QuizSectionM3 } from './components/module3/QuizSectionM3';
import { ConceptSectionM4 } from './components/module4/ConceptSectionM4';
import { TxSimulator } from './components/module4/TxSimulator';
import { CalculatorSectionM4 } from './components/module4/CalculatorSectionM4';
import { GlossarySectionM4 } from './components/module4/GlossarySectionM4';
import { CodeComparisonM4 } from './components/module4/CodeComparisonM4';
import { QuizSectionM4 } from './components/module4/QuizSectionM4';
import { ConceptSectionM5 } from './components/module5/ConceptSectionM5';
import { ScriptStackSimulator } from './components/module5/ScriptStackSimulator';
import { GlossarySectionM5 } from './components/module5/GlossarySectionM5';
import { CodeComparisonM5 } from './components/module5/CodeComparisonM5';
import { QuizSectionM5 } from './components/module5/QuizSectionM5';
import { ConceptSectionM6 } from './components/module6/ConceptSectionM6';
import { SignatureSimulator } from './components/module6/SignatureSimulator';
import { GlossarySectionM6 } from './components/module6/GlossarySectionM6';
import { CodeComparisonM6 } from './components/module6/CodeComparisonM6';
import { QuizSectionM6 } from './components/module6/QuizSectionM6';
import { CalculatorSectionM6 } from './components/module6/CalculatorSectionM6';
import { ConceptSectionM7 } from './components/module7/ConceptSectionM7';
import { SegwitTaprootSimulator } from './components/module7/SegwitTaprootSimulator';
import { CalculatorSectionM7 } from './components/module7/CalculatorSectionM7';
import { GlossarySectionM7 } from './components/module7/GlossarySectionM7';
import { CodeComparisonM7 } from './components/module7/CodeComparisonM7';
import { QuizSectionM7 } from './components/module7/QuizSectionM7';
import { CURRICULUM_MODULES } from './data/curriculum';
import { MODULE1_QUIZ } from './data/module1Content';
import { MODULE2_QUIZ } from './data/module2Content';
import { MODULE3_QUIZ } from './data/module3Content';
import { MODULE4_QUIZ } from './data/module4Content';
import { MODULE5_QUIZ } from './data/module5Content';
import { MODULE6_QUIZ } from './data/module6Content';
import { MODULE7_QUIZ } from './data/module7Content';

const STORAGE_KEY_ACTIVE_MODULE = 'btc_lab_active_module_v1';
const STORAGE_KEY_M1_QUIZ = 'btc_lab_module1_quiz_v1';
const STORAGE_KEY_M2_QUIZ = 'btc_lab_module2_quiz_v1';
const STORAGE_KEY_M3_QUIZ = 'btc_lab_module3_quiz_v1';
const STORAGE_KEY_M4_QUIZ = 'btc_lab_module4_quiz_v1';
const STORAGE_KEY_M5_QUIZ = 'btc_lab_module5_quiz_v1';
const STORAGE_KEY_M6_QUIZ = 'btc_lab_module6_quiz_v1';
const STORAGE_KEY_M7_QUIZ = 'btc_lab_module7_quiz_v1';

const UNLOCKED_MODULES = CURRICULUM_MODULES.filter((m) => m.status === 'active');

export default function App() {
  const [activeModuleId, setActiveModuleId] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY_ACTIVE_MODULE));
      if (UNLOCKED_MODULES.some((m) => m.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 7;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_MODULE, String(activeModuleId));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeModuleId]);

  const [glossarySearchOpen, setGlossarySearchOpen] = useState(false);
  const [glossaryFocus, setGlossaryFocus] = useState<{
    moduleId: number;
    termId: string;
    nonce: number;
  } | null>(null);

  const handleOpenGlossarySearch = useCallback(() => setGlossarySearchOpen(true), []);
  const handleCloseGlossarySearch = useCallback(() => setGlossarySearchOpen(false), []);

  const handleGlossaryNavigate = useCallback((moduleId: number, termId: string) => {
    setGlossarySearchOpen(false);
    setActiveModuleId(moduleId);
    setGlossaryFocus({ moduleId, termId, nonce: Date.now() });
  }, []);

  useEffect(() => {
    if (!glossaryFocus) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById('glosarium')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [glossaryFocus]);

  const [m1QuizAnswers, setM1QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M1_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m2QuizAnswers, setM2QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M2_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m3QuizAnswers, setM3QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M3_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m4QuizAnswers, setM4QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M4_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m5QuizAnswers, setM5QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M5_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m6QuizAnswers, setM6QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M6_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m7QuizAnswers, setM7QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M7_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M1_QUIZ, JSON.stringify(m1QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m1QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M2_QUIZ, JSON.stringify(m2QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m2QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M3_QUIZ, JSON.stringify(m3QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m3QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M4_QUIZ, JSON.stringify(m4QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m4QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M5_QUIZ, JSON.stringify(m5QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m5QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M6_QUIZ, JSON.stringify(m6QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m6QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M7_QUIZ, JSON.stringify(m7QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m7QuizAnswers]);

  const m1Score = MODULE1_QUIZ.every((q) => m1QuizAnswers[q.id] !== undefined)
    ? MODULE1_QUIZ.reduce((acc, q) => acc + (m1QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m2Score = MODULE2_QUIZ.every((q) => m2QuizAnswers[q.id] !== undefined)
    ? MODULE2_QUIZ.reduce((acc, q) => acc + (m2QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m3Score = MODULE3_QUIZ.every((q) => m3QuizAnswers[q.id] !== undefined)
    ? MODULE3_QUIZ.reduce((acc, q) => acc + (m3QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m4Score = MODULE4_QUIZ.every((q) => m4QuizAnswers[q.id] !== undefined)
    ? MODULE4_QUIZ.reduce((acc, q) => acc + (m4QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m5Score = MODULE5_QUIZ.every((q) => m5QuizAnswers[q.id] !== undefined)
    ? MODULE5_QUIZ.reduce((acc, q) => acc + (m5QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m6Score = MODULE6_QUIZ.every((q) => m6QuizAnswers[q.id] !== undefined)
    ? MODULE6_QUIZ.reduce((acc, q) => acc + (m6QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m7Score = MODULE7_QUIZ.every((q) => m7QuizAnswers[q.id] !== undefined)
    ? MODULE7_QUIZ.reduce((acc, q) => acc + (m7QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const handleSelectModule = (id: number) => {
    setActiveModuleId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToSimulator = () => {
    document.getElementById('simulasi')?.scrollIntoView({ behavior: 'smooth' });
  };

  const currentIdx = UNLOCKED_MODULES.findIndex((m) => m.id === activeModuleId);
  const prevModule = currentIdx > 0 ? UNLOCKED_MODULES[currentIdx - 1] : null;
  const nextModule =
    currentIdx >= 0 && currentIdx < UNLOCKED_MODULES.length - 1
      ? UNLOCKED_MODULES[currentIdx + 1]
      : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Header
          onJumpToSimulator={handleJumpToSimulator}
          onOpenGlossarySearch={handleOpenGlossarySearch}
        />

        <main className="flex-1">
          <GlossaryTipProvider onOpenGlossary={handleGlossaryNavigate}>
          <CurriculumMap
            activeModuleId={activeModuleId}
            onSelectModule={handleSelectModule}
            quizScores={{
              1: m1Score,
              2: m2Score,
              3: m3Score,
              4: m4Score,
              5: m5Score,
              6: m6Score,
              7: m7Score,
            }}
          />

          {activeModuleId === 1 && (
            <>
              <BeginnerStoryCard moduleId={1} />
              <ConceptSection />
              <HashSimulator />
              <ByteHexVisualizer />
              <CalculatorSectionM1 />
              <GlossarySection
                focusTerm={glossaryFocus?.moduleId === 1 ? glossaryFocus : null}
              />
              <CodeComparison />
              <TechnicalAccuracyPanel moduleId={1} />
              <ModuleTakeaways moduleId={1} />
              <QuizSection savedAnswers={m1QuizAnswers} onSaveAnswers={setM1QuizAnswers} />
            </>
          )}

          {activeModuleId === 2 && (
            <>
              <BeginnerStoryCard moduleId={2} />
              <ConceptSectionM2 />
              <KeyCurveSimulator />
              <CalculatorSectionM2 />
              <GlossarySectionM2
                focusTerm={glossaryFocus?.moduleId === 2 ? glossaryFocus : null}
              />
              <CodeComparisonM2 />
              <TechnicalAccuracyPanel moduleId={2} />
              <ModuleTakeaways moduleId={2} />
              <QuizSectionM2 savedAnswers={m2QuizAnswers} onSaveAnswers={setM2QuizAnswers} />
            </>
          )}

          {activeModuleId === 3 && (
            <>
              <BeginnerStoryCard moduleId={3} />
              <ConceptSectionM3 />
              <AddressSimulator />
              <CalculatorSectionM3 />
              <GlossarySectionM3
                focusTerm={glossaryFocus?.moduleId === 3 ? glossaryFocus : null}
              />
              <CodeComparisonM3 />
              <TechnicalAccuracyPanel moduleId={3} />
              <ModuleTakeaways moduleId={3} />
              <QuizSectionM3 savedAnswers={m3QuizAnswers} onSaveAnswers={setM3QuizAnswers} />
            </>
          )}

          {activeModuleId === 4 && (
            <>
              <BeginnerStoryCard moduleId={4} />
              <ConceptSectionM4 />
              <TxSimulator />
              <CalculatorSectionM4 />
              <GlossarySectionM4
                focusTerm={glossaryFocus?.moduleId === 4 ? glossaryFocus : null}
              />
              <CodeComparisonM4 />
              <TechnicalAccuracyPanel moduleId={4} />
              <ModuleTakeaways moduleId={4} />
              <QuizSectionM4 savedAnswers={m4QuizAnswers} onSaveAnswers={setM4QuizAnswers} />
            </>
          )}

          {activeModuleId === 5 && (
            <>
              <BeginnerStoryCard moduleId={5} />
              <ConceptSectionM5 />
              <ScriptStackSimulator />
              <GlossarySectionM5
                focusTerm={glossaryFocus?.moduleId === 5 ? glossaryFocus : null}
              />
              <CodeComparisonM5 />
              <TechnicalAccuracyPanel moduleId={5} />
              <ModuleTakeaways moduleId={5} />
              <QuizSectionM5 savedAnswers={m5QuizAnswers} onSaveAnswers={setM5QuizAnswers} />
            </>
          )}

          {activeModuleId === 6 && (
            <>
              <BeginnerStoryCard moduleId={6} />
              <ConceptSectionM6 />
              <SignatureSimulator />
              <CalculatorSectionM6 />
              <GlossarySectionM6
                focusTerm={glossaryFocus?.moduleId === 6 ? glossaryFocus : null}
              />
              <CodeComparisonM6 />
              <TechnicalAccuracyPanel moduleId={6} />
              <ModuleTakeaways moduleId={6} />
              <QuizSectionM6 savedAnswers={m6QuizAnswers} onSaveAnswers={setM6QuizAnswers} />
            </>
          )}

          {activeModuleId === 7 && (
            <>
              <BeginnerStoryCard moduleId={7} />
              <ConceptSectionM7 />
              <SegwitTaprootSimulator />
              <CalculatorSectionM7 />
              <GlossarySectionM7
                focusTerm={glossaryFocus?.moduleId === 7 ? glossaryFocus : null}
              />
              <CodeComparisonM7 />
              <TechnicalAccuracyPanel moduleId={7} />
              <ModuleTakeaways moduleId={7} />
              <QuizSectionM7 savedAnswers={m7QuizAnswers} onSaveAnswers={setM7QuizAnswers} />
            </>
          )}

          {/* Bottom Prev/Next Module Navigation */}
          <section
            aria-label="Navigasi antar modul"
            className="border-t border-slate-200 bg-slate-100/70"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              {prevModule ? (
                <button
                  type="button"
                  onClick={() => handleSelectModule(prevModule.id)}
                  className="min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Modul {String(prevModule.id).padStart(2, '0')}: {prevModule.shortTitle}
                  </span>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextModule ? (
                <button
                  type="button"
                  onClick={() => handleSelectModule(nextModule.id)}
                  className="min-h-[44px] inline-flex items-center justify-center sm:justify-end gap-2 rounded-xl bg-amber-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-amber-800 transition-colors cursor-pointer"
                >
                  <span>
                    Lanjut ke Modul {String(nextModule.id).padStart(2, '0')}: {nextModule.shortTitle}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 text-center sm:text-right">
                  Kamu sudah berada di modul terbaru (<strong>Modul 07</strong>). Ketik{' '}
                  <span className="font-mono font-semibold">&ldquo;lanjut&rdquo;</span> di chat
                  untuk membuka Modul 08.
                </div>
              )}
            </div>
          </section>
          </GlossaryTipProvider>
        </main>

        <footer className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>
              Laboratorium Bitcoin · Materi mandiri berbasis kode Bitcoin Core, libsecp256k1, dan
              dokumen BIP.
            </span>
            <span>
              Modul terbuka: 01–07 dari 12 · Ketik &ldquo;lanjut&rdquo; di percakapan untuk membuka
              Modul 08.
            </span>
          </div>
        </footer>

        <GlobalGlossarySearch
          open={glossarySearchOpen}
          onOpen={handleOpenGlossarySearch}
          onClose={handleCloseGlossarySearch}
          onNavigate={handleGlossaryNavigate}
        />
      </div>
    </MotionConfig>
  );
}
