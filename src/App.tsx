import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Header, type WorkspaceMode } from './components/Header';
import { GlobalGlossarySearch } from './components/GlobalGlossarySearch';
import { CurriculumMap } from './components/CurriculumMap';
import { TechnicalAccuracyPanel } from './components/TechnicalAccuracyPanel';
import { BeginnerStoryCard } from './components/BeginnerStoryCard';
import { ModuleTakeaways } from './components/ModuleTakeaways';
import { GlossaryTipProvider } from './components/GlossaryTip';
import { GuidedScenario } from './components/GuidedScenario';
import { LearningHub } from './components/LearningHub';
import { UnifiedSandbox } from './components/UnifiedSandbox';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useTheme } from './hooks/useTheme';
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
import { ConceptSectionM8 } from './components/module8/ConceptSectionM8';
import { MempoolFeeSimulator } from './components/module8/MempoolFeeSimulator';
import { CalculatorSectionM8 } from './components/module8/CalculatorSectionM8';
import { GlossarySectionM8 } from './components/module8/GlossarySectionM8';
import { CodeComparisonM8 } from './components/module8/CodeComparisonM8';
import { QuizSectionM8 } from './components/module8/QuizSectionM8';
import { ConceptSectionM9 } from './components/module9/ConceptSectionM9';
import { PowMiningSimulator } from './components/module9/PowMiningSimulator';
import { CalculatorSectionM9 } from './components/module9/CalculatorSectionM9';
import { GlossarySectionM9 } from './components/module9/GlossarySectionM9';
import { CodeComparisonM9 } from './components/module9/CodeComparisonM9';
import { QuizSectionM9 } from './components/module9/QuizSectionM9';
import { ConceptSectionM10 } from './components/module10/ConceptSectionM10';
import { BlockConsensusSimulator } from './components/module10/BlockConsensusSimulator';
import { CalculatorSectionM10 } from './components/module10/CalculatorSectionM10';
import { GlossarySectionM10 } from './components/module10/GlossarySectionM10';
import { CodeComparisonM10 } from './components/module10/CodeComparisonM10';
import { QuizSectionM10 } from './components/module10/QuizSectionM10';
import { ConceptSectionM11 } from './components/module11/ConceptSectionM11';
import { P2pNetworkSimulator } from './components/module11/P2pNetworkSimulator';
import { CalculatorSectionM11 } from './components/module11/CalculatorSectionM11';
import { GlossarySectionM11 } from './components/module11/GlossarySectionM11';
import { CodeComparisonM11 } from './components/module11/CodeComparisonM11';
import { QuizSectionM11 } from './components/module11/QuizSectionM11';
import { ConceptSectionM12 } from './components/module12/ConceptSectionM12';
import { LightningSimulator } from './components/module12/LightningSimulator';
import { CalculatorSectionM12 } from './components/module12/CalculatorSectionM12';
import { GlossarySectionM12 } from './components/module12/GlossarySectionM12';
import { CodeComparisonM12 } from './components/module12/CodeComparisonM12';
import { QuizSectionM12 } from './components/module12/QuizSectionM12';
import { CURRICULUM_MODULES } from './data/curriculum';
import { MODULE1_QUIZ } from './data/module1Content';
import { MODULE2_QUIZ } from './data/module2Content';
import { MODULE3_QUIZ } from './data/module3Content';
import { MODULE4_QUIZ } from './data/module4Content';
import { MODULE5_QUIZ } from './data/module5Content';
import { MODULE6_QUIZ } from './data/module6Content';
import { MODULE7_QUIZ } from './data/module7Content';
import { MODULE8_QUIZ } from './data/module8Content';
import { MODULE9_QUIZ } from './data/module9Content';
import { MODULE10_QUIZ } from './data/module10Content';
import { MODULE11_QUIZ } from './data/module11Content';
import { MODULE12_QUIZ } from './data/module12Content';

const STORAGE_KEY_ACTIVE_MODULE = 'btc_lab_active_module_v1';
const STORAGE_KEY_M1_QUIZ = 'btc_lab_module1_quiz_v1';
const STORAGE_KEY_M2_QUIZ = 'btc_lab_module2_quiz_v1';
const STORAGE_KEY_M3_QUIZ = 'btc_lab_module3_quiz_v1';
const STORAGE_KEY_M4_QUIZ = 'btc_lab_module4_quiz_v1';
const STORAGE_KEY_M5_QUIZ = 'btc_lab_module5_quiz_v1';
const STORAGE_KEY_M6_QUIZ = 'btc_lab_module6_quiz_v1';
const STORAGE_KEY_M7_QUIZ = 'btc_lab_module7_quiz_v1';
const STORAGE_KEY_M8_QUIZ = 'btc_lab_module8_quiz_v1';
const STORAGE_KEY_M9_QUIZ = 'btc_lab_module9_quiz_v1';
const STORAGE_KEY_M10_QUIZ = 'btc_lab_module10_quiz_v1';
const STORAGE_KEY_M11_QUIZ = 'btc_lab_module11_quiz_v1';
const STORAGE_KEY_M12_QUIZ = 'btc_lab_module12_quiz_v1';

const UNLOCKED_MODULES = CURRICULUM_MODULES.filter((m) => m.status === 'active');

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('modules');
  const [activeModuleId, setActiveModuleId] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY_ACTIVE_MODULE));
      if (UNLOCKED_MODULES.some((m) => m.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 1;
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
    setWorkspaceMode('modules');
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

  const [m8QuizAnswers, setM8QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M8_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m9QuizAnswers, setM9QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M9_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m10QuizAnswers, setM10QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M10_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m11QuizAnswers, setM11QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M11_QUIZ);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [m12QuizAnswers, setM12QuizAnswers] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_M12_QUIZ);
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M8_QUIZ, JSON.stringify(m8QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m8QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M9_QUIZ, JSON.stringify(m9QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m9QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M10_QUIZ, JSON.stringify(m10QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m10QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M11_QUIZ, JSON.stringify(m11QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m11QuizAnswers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_M12_QUIZ, JSON.stringify(m12QuizAnswers));
    } catch {
      // Ignore storage quota errors
    }
  }, [m12QuizAnswers]);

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

  const m8Score = MODULE8_QUIZ.every((q) => m8QuizAnswers[q.id] !== undefined)
    ? MODULE8_QUIZ.reduce((acc, q) => acc + (m8QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m9Score = MODULE9_QUIZ.every((q) => m9QuizAnswers[q.id] !== undefined)
    ? MODULE9_QUIZ.reduce((acc, q) => acc + (m9QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m10Score = MODULE10_QUIZ.every((q) => m10QuizAnswers[q.id] !== undefined)
    ? MODULE10_QUIZ.reduce((acc, q) => acc + (m10QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m11Score = MODULE11_QUIZ.every((q) => m11QuizAnswers[q.id] !== undefined)
    ? MODULE11_QUIZ.reduce((acc, q) => acc + (m11QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const m12Score = MODULE12_QUIZ.every((q) => m12QuizAnswers[q.id] !== undefined)
    ? MODULE12_QUIZ.reduce((acc, q) => acc + (m12QuizAnswers[q.id] === q.correctIndex ? 1 : 0), 0)
    : null;

  const handleSelectModule = (id: number) => {
    setActiveModuleId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentIdx = UNLOCKED_MODULES.findIndex((m) => m.id === activeModuleId);
  const prevModule = currentIdx > 0 ? UNLOCKED_MODULES[currentIdx - 1] : null;
  const nextModule =
    currentIdx >= 0 && currentIdx < UNLOCKED_MODULES.length - 1
      ? UNLOCKED_MODULES[currentIdx + 1]
      : null;

  const handleOpenModuleFromSandbox = (moduleId: number) => {
    setWorkspaceMode('modules');
    setActiveModuleId(moduleId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
        <Header
          workspaceMode={workspaceMode}
          onOpenGlossarySearch={handleOpenGlossarySearch}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="flex-1 min-w-0">
          <GlossaryTipProvider onOpenGlossary={handleGlossaryNavigate}>
          <CurriculumMap
            workspaceMode={workspaceMode}
            onChangeWorkspaceMode={setWorkspaceMode}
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
              8: m8Score,
              9: m9Score,
              10: m10Score,
              11: m11Score,
              12: m12Score,
            }}
          />

          <LearningHub
            quizScores={{
              1: m1Score,
              2: m2Score,
              3: m3Score,
              4: m4Score,
              5: m5Score,
              6: m6Score,
              7: m7Score,
              8: m8Score,
              9: m9Score,
              10: m10Score,
              11: m11Score,
              12: m12Score,
            }}
            quizAnswers={{
              1: m1QuizAnswers,
              2: m2QuizAnswers,
              3: m3QuizAnswers,
              4: m4QuizAnswers,
              5: m5QuizAnswers,
              6: m6QuizAnswers,
              7: m7QuizAnswers,
              8: m8QuizAnswers,
              9: m9QuizAnswers,
              10: m10QuizAnswers,
              11: m11QuizAnswers,
              12: m12QuizAnswers,
            }}
            activeModuleId={activeModuleId}
            onSelectModule={handleSelectModule}
            onOpenGlossary={handleGlossaryNavigate}
          />

          {workspaceMode === 'sandbox' ? (
            <UnifiedSandbox onOpenModule={handleOpenModuleFromSandbox} />
          ) : (
            <>

          {activeModuleId === 1 && (
            <>
              <BeginnerStoryCard moduleId={1} />
              <ConceptSection />
              <GuidedScenario moduleId={1} />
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
              <GuidedScenario moduleId={2} />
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
              <GuidedScenario moduleId={3} />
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
              <GuidedScenario moduleId={4} />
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
              <GuidedScenario moduleId={5} />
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
              <GuidedScenario moduleId={6} />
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
              <GuidedScenario moduleId={7} />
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

          {activeModuleId === 8 && (
            <>
              <BeginnerStoryCard moduleId={8} />
              <ConceptSectionM8 />
              <GuidedScenario moduleId={8} />
              <MempoolFeeSimulator />
              <CalculatorSectionM8 />
              <GlossarySectionM8
                focusTerm={glossaryFocus?.moduleId === 8 ? glossaryFocus : null}
              />
              <CodeComparisonM8 />
              <TechnicalAccuracyPanel moduleId={8} />
              <ModuleTakeaways moduleId={8} />
              <QuizSectionM8 savedAnswers={m8QuizAnswers} onSaveAnswers={setM8QuizAnswers} />
            </>
          )}

          {activeModuleId === 9 && (
            <>
              <BeginnerStoryCard moduleId={9} />
              <ConceptSectionM9 />
              <GuidedScenario moduleId={9} />
              <PowMiningSimulator />
              <CalculatorSectionM9 />
              <GlossarySectionM9
                focusTerm={glossaryFocus?.moduleId === 9 ? glossaryFocus : null}
              />
              <CodeComparisonM9 />
              <TechnicalAccuracyPanel moduleId={9} />
              <ModuleTakeaways moduleId={9} />
              <QuizSectionM9 savedAnswers={m9QuizAnswers} onSaveAnswers={setM9QuizAnswers} />
            </>
          )}

          {activeModuleId === 10 && (
            <>
              <BeginnerStoryCard moduleId={10} />
              <ConceptSectionM10 />
              <GuidedScenario moduleId={10} />
              <BlockConsensusSimulator />
              <CalculatorSectionM10 />
              <GlossarySectionM10
                focusTerm={glossaryFocus?.moduleId === 10 ? glossaryFocus : null}
              />
              <CodeComparisonM10 />
              <TechnicalAccuracyPanel moduleId={10} />
              <ModuleTakeaways moduleId={10} />
              <QuizSectionM10 savedAnswers={m10QuizAnswers} onSaveAnswers={setM10QuizAnswers} />
            </>
          )}

          {activeModuleId === 11 && (
            <>
              <BeginnerStoryCard moduleId={11} />
              <ConceptSectionM11 />
              <GuidedScenario moduleId={11} />
              <P2pNetworkSimulator />
              <CalculatorSectionM11 />
              <GlossarySectionM11
                focusTerm={glossaryFocus?.moduleId === 11 ? glossaryFocus : null}
              />
              <CodeComparisonM11 />
              <TechnicalAccuracyPanel moduleId={11} />
              <ModuleTakeaways moduleId={11} />
              <QuizSectionM11 savedAnswers={m11QuizAnswers} onSaveAnswers={setM11QuizAnswers} />
            </>
          )}

          {activeModuleId === 12 && (
            <>
              <BeginnerStoryCard moduleId={12} />
              <ConceptSectionM12 />
              <GuidedScenario moduleId={12} />
              <LightningSimulator />
              <CalculatorSectionM12 />
              <GlossarySectionM12
                focusTerm={glossaryFocus?.moduleId === 12 ? glossaryFocus : null}
              />
              <CodeComparisonM12 />
              <TechnicalAccuracyPanel moduleId={12} />
              <ModuleTakeaways moduleId={12} />
              <QuizSectionM12 savedAnswers={m12QuizAnswers} onSaveAnswers={setM12QuizAnswers} />
            </>
          )}

              {/* Bottom Prev/Next Module Navigation */}
              <section
                aria-label="Navigasi antar modul"
                className="border-t border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60"
              >
                <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  {prevModule ? (
                    <button
                      type="button"
                      onClick={() => handleSelectModule(prevModule.id)}
                      className="min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-950 dark:text-emerald-200 text-center sm:text-right">
                      Seluruh kurikulum <strong>Modul 01–12</strong> aktif dan siap dipelajari kapan
                      saja.
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
          </GlossaryTipProvider>
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>
              Laboratorium Bitcoin · Materi mandiri berbasis kode Bitcoin Core, libsecp256k1, BOLTs,
              dan dokumen BIP.
            </span>
            <span>
              12 modul interaktif &amp; Sandbox Terpadu · Siap dipakai offline.
            </span>
          </div>
        </footer>

        <OfflineIndicator />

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
