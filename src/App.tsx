import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Header, type WorkspaceMode } from './components/Header';
import { GlobalGlossarySearch } from './components/GlobalGlossarySearch';
import { CurriculumMap } from './components/CurriculumMap';
import { CurriculumSidebar, CurriculumSidebarContent } from './components/CurriculumSidebar';
import { StageNav } from './components/StageNav';
import { StageSection } from './components/ModuleStage';
import { TechnicalAccuracyPanel } from './components/TechnicalAccuracyPanel';
import { BeginnerStoryCard } from './components/BeginnerStoryCard';
import { ModuleTakeaways } from './components/ModuleTakeaways';
import { GlossaryTipProvider } from './components/GlossaryTip';
import { GuidedScenario } from './components/GuidedScenario';
import { LearningHub } from './components/LearningHub';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useTheme } from './hooks/useTheme';



import { GlossarySection } from './components/module1/GlossarySection';






import { GlossarySectionM2 } from './components/module2/GlossarySectionM2';





import { GlossarySectionM3 } from './components/module3/GlossarySectionM3';





import { GlossarySectionM4 } from './components/module4/GlossarySectionM4';




import { GlossarySectionM5 } from './components/module5/GlossarySectionM5';




import { GlossarySectionM6 } from './components/module6/GlossarySectionM6';






import { GlossarySectionM7 } from './components/module7/GlossarySectionM7';





import { GlossarySectionM8 } from './components/module8/GlossarySectionM8';





import { GlossarySectionM9 } from './components/module9/GlossarySectionM9';





import { GlossarySectionM10 } from './components/module10/GlossarySectionM10';





import { GlossarySectionM11 } from './components/module11/GlossarySectionM11';





import { GlossarySectionM12 } from './components/module12/GlossarySectionM12';


const ConceptSection = lazy(() => import('./components/module1/ConceptSection').then((m) => ({ default: m.ConceptSection })));
const HashSimulator = lazy(() => import('./components/module1/HashSimulator').then((m) => ({ default: m.HashSimulator })));
const ByteHexVisualizer = lazy(() => import('./components/module1/ByteHexVisualizer').then((m) => ({ default: m.ByteHexVisualizer })));
const CodeComparison = lazy(() => import('./components/module1/CodeComparison').then((m) => ({ default: m.CodeComparison })));
const QuizSection = lazy(() => import('./components/module1/QuizSection').then((m) => ({ default: m.QuizSection })));
const CalculatorSectionM1 = lazy(() => import('./components/module1/CalculatorSectionM1').then((m) => ({ default: m.CalculatorSectionM1 })));
const ConceptSectionM2 = lazy(() => import('./components/module2/ConceptSectionM2').then((m) => ({ default: m.ConceptSectionM2 })));
const KeyCurveSimulator = lazy(() => import('./components/module2/KeyCurveSimulator').then((m) => ({ default: m.KeyCurveSimulator })));
const CalculatorSectionM2 = lazy(() => import('./components/module2/CalculatorSectionM2').then((m) => ({ default: m.CalculatorSectionM2 })));
const CodeComparisonM2 = lazy(() => import('./components/module2/CodeComparisonM2').then((m) => ({ default: m.CodeComparisonM2 })));
const QuizSectionM2 = lazy(() => import('./components/module2/QuizSectionM2').then((m) => ({ default: m.QuizSectionM2 })));
const ConceptSectionM3 = lazy(() => import('./components/module3/ConceptSectionM3').then((m) => ({ default: m.ConceptSectionM3 })));
const AddressSimulator = lazy(() => import('./components/module3/AddressSimulator').then((m) => ({ default: m.AddressSimulator })));
const AddressFormatVisualizer = lazy(() => import('./components/module3/AddressFormatVisualizer').then((m) => ({ default: m.AddressFormatVisualizer })));
const CalculatorSectionM3 = lazy(() => import('./components/module3/CalculatorSectionM3').then((m) => ({ default: m.CalculatorSectionM3 })));
const CodeComparisonM3 = lazy(() => import('./components/module3/CodeComparisonM3').then((m) => ({ default: m.CodeComparisonM3 })));
const QuizSectionM3 = lazy(() => import('./components/module3/QuizSectionM3').then((m) => ({ default: m.QuizSectionM3 })));
const ConceptSectionM4 = lazy(() => import('./components/module4/ConceptSectionM4').then((m) => ({ default: m.ConceptSectionM4 })));
const TxSimulator = lazy(() => import('./components/module4/TxSimulator').then((m) => ({ default: m.TxSimulator })));
const UtxoSetVisualizer = lazy(() => import('./components/module4/UtxoSetVisualizer').then((m) => ({ default: m.UtxoSetVisualizer })));
const CalculatorSectionM4 = lazy(() => import('./components/module4/CalculatorSectionM4').then((m) => ({ default: m.CalculatorSectionM4 })));
const CodeComparisonM4 = lazy(() => import('./components/module4/CodeComparisonM4').then((m) => ({ default: m.CodeComparisonM4 })));
const QuizSectionM4 = lazy(() => import('./components/module4/QuizSectionM4').then((m) => ({ default: m.QuizSectionM4 })));
const ConceptSectionM5 = lazy(() => import('./components/module5/ConceptSectionM5').then((m) => ({ default: m.ConceptSectionM5 })));
const ScriptStackSimulator = lazy(() => import('./components/module5/ScriptStackSimulator').then((m) => ({ default: m.ScriptStackSimulator })));
const CodeComparisonM5 = lazy(() => import('./components/module5/CodeComparisonM5').then((m) => ({ default: m.CodeComparisonM5 })));
const QuizSectionM5 = lazy(() => import('./components/module5/QuizSectionM5').then((m) => ({ default: m.QuizSectionM5 })));
const ConceptSectionM6 = lazy(() => import('./components/module6/ConceptSectionM6').then((m) => ({ default: m.ConceptSectionM6 })));
const SignatureSimulator = lazy(() => import('./components/module6/SignatureSimulator').then((m) => ({ default: m.SignatureSimulator })));
const CodeComparisonM6 = lazy(() => import('./components/module6/CodeComparisonM6').then((m) => ({ default: m.CodeComparisonM6 })));
const QuizSectionM6 = lazy(() => import('./components/module6/QuizSectionM6').then((m) => ({ default: m.QuizSectionM6 })));
const CalculatorSectionM6 = lazy(() => import('./components/module6/CalculatorSectionM6').then((m) => ({ default: m.CalculatorSectionM6 })));
const PreimageSigningMap = lazy(() => import('./components/module6/PreimageSigningMap').then((m) => ({ default: m.PreimageSigningMap })));
const ConceptSectionM7 = lazy(() => import('./components/module7/ConceptSectionM7').then((m) => ({ default: m.ConceptSectionM7 })));
const SegwitTaprootSimulator = lazy(() => import('./components/module7/SegwitTaprootSimulator').then((m) => ({ default: m.SegwitTaprootSimulator })));
const WitnessStructureVisualizer = lazy(() => import('./components/module7/WitnessStructureVisualizer').then((m) => ({ default: m.WitnessStructureVisualizer })));
const CalculatorSectionM7 = lazy(() => import('./components/module7/CalculatorSectionM7').then((m) => ({ default: m.CalculatorSectionM7 })));
const CodeComparisonM7 = lazy(() => import('./components/module7/CodeComparisonM7').then((m) => ({ default: m.CodeComparisonM7 })));
const QuizSectionM7 = lazy(() => import('./components/module7/QuizSectionM7').then((m) => ({ default: m.QuizSectionM7 })));
const ConceptSectionM8 = lazy(() => import('./components/module8/ConceptSectionM8').then((m) => ({ default: m.ConceptSectionM8 })));
const MempoolFeeSimulator = lazy(() => import('./components/module8/MempoolFeeSimulator').then((m) => ({ default: m.MempoolFeeSimulator })));
const CalculatorSectionM8 = lazy(() => import('./components/module8/CalculatorSectionM8').then((m) => ({ default: m.CalculatorSectionM8 })));
const CodeComparisonM8 = lazy(() => import('./components/module8/CodeComparisonM8').then((m) => ({ default: m.CodeComparisonM8 })));
const QuizSectionM8 = lazy(() => import('./components/module8/QuizSectionM8').then((m) => ({ default: m.QuizSectionM8 })));
const ConceptSectionM9 = lazy(() => import('./components/module9/ConceptSectionM9').then((m) => ({ default: m.ConceptSectionM9 })));
const PowMiningSimulator = lazy(() => import('./components/module9/PowMiningSimulator').then((m) => ({ default: m.PowMiningSimulator })));
const CalculatorSectionM9 = lazy(() => import('./components/module9/CalculatorSectionM9').then((m) => ({ default: m.CalculatorSectionM9 })));
const CodeComparisonM9 = lazy(() => import('./components/module9/CodeComparisonM9').then((m) => ({ default: m.CodeComparisonM9 })));
const QuizSectionM9 = lazy(() => import('./components/module9/QuizSectionM9').then((m) => ({ default: m.QuizSectionM9 })));
const ConceptSectionM10 = lazy(() => import('./components/module10/ConceptSectionM10').then((m) => ({ default: m.ConceptSectionM10 })));
const BlockConsensusSimulator = lazy(() => import('./components/module10/BlockConsensusSimulator').then((m) => ({ default: m.BlockConsensusSimulator })));
const CalculatorSectionM10 = lazy(() => import('./components/module10/CalculatorSectionM10').then((m) => ({ default: m.CalculatorSectionM10 })));
const BlockValidationPipeline = lazy(() => import('./components/module10/BlockValidationPipeline').then((m) => ({ default: m.BlockValidationPipeline })));
const CodeComparisonM10 = lazy(() => import('./components/module10/CodeComparisonM10').then((m) => ({ default: m.CodeComparisonM10 })));
const QuizSectionM10 = lazy(() => import('./components/module10/QuizSectionM10').then((m) => ({ default: m.QuizSectionM10 })));
const ConceptSectionM11 = lazy(() => import('./components/module11/ConceptSectionM11').then((m) => ({ default: m.ConceptSectionM11 })));
const P2pNetworkSimulator = lazy(() => import('./components/module11/P2pNetworkSimulator').then((m) => ({ default: m.P2pNetworkSimulator })));
const CalculatorSectionM11 = lazy(() => import('./components/module11/CalculatorSectionM11').then((m) => ({ default: m.CalculatorSectionM11 })));
const CodeComparisonM11 = lazy(() => import('./components/module11/CodeComparisonM11').then((m) => ({ default: m.CodeComparisonM11 })));
const QuizSectionM11 = lazy(() => import('./components/module11/QuizSectionM11').then((m) => ({ default: m.QuizSectionM11 })));
const ConceptSectionM12 = lazy(() => import('./components/module12/ConceptSectionM12').then((m) => ({ default: m.ConceptSectionM12 })));
const LightningSimulator = lazy(() => import('./components/module12/LightningSimulator').then((m) => ({ default: m.LightningSimulator })));
const CalculatorSectionM12 = lazy(() => import('./components/module12/CalculatorSectionM12').then((m) => ({ default: m.CalculatorSectionM12 })));
const CodeComparisonM12 = lazy(() => import('./components/module12/CodeComparisonM12').then((m) => ({ default: m.CodeComparisonM12 })));
const QuizSectionM12 = lazy(() => import('./components/module12/QuizSectionM12').then((m) => ({ default: m.QuizSectionM12 })));
const UnifiedSandbox = lazy(() =>
  import('./components/UnifiedSandbox').then((m) => ({ default: m.UnifiedSandbox })),
);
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

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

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

  const quizScores: Record<number, number | null> = {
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
  };

  const handleSelectModule = (id: number) => {
    setActiveModuleId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeModuleInfo = CURRICULUM_MODULES.find((m) => m.id === activeModuleId) ?? null;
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
      <div className="flex min-h-screen overflow-x-clip bg-cream text-ink dark:bg-slate-950 dark:text-slate-100">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-amber-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Lewati ke konten utama
        </a>
        <CurriculumSidebar
          workspaceMode={workspaceMode}
          onChangeWorkspaceMode={setWorkspaceMode}
          activeModuleId={activeModuleId}
          onSelectModule={handleSelectModule}
          quizScores={quizScores}
          onOpenGlossarySearch={handleOpenGlossarySearch}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <div className="flex min-w-0 flex-1 flex-col">
        <Header
          workspaceMode={workspaceMode}
          onOpenGlossarySearch={handleOpenGlossarySearch}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          activeModule={activeModuleInfo}
        />

        <main id="konten" tabIndex={-1} className="flex-1 min-w-0 focus:outline-none">
          <GlossaryTipProvider onOpenGlossary={handleGlossaryNavigate}>
          <CurriculumMap
            workspaceMode={workspaceMode}
            activeModuleId={activeModuleId}
            quizScores={quizScores}
          />

          {workspaceMode === 'modules' && (
            <StageNav key={activeModuleId} activeModuleId={activeModuleId} />
          )}

          <LearningHub
            quizScores={quizScores}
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
            <ErrorBoundary label="Sandbox">
            <Suspense
              fallback={
                <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-10 sm:px-6" role="status">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    Memuat sandbox…
                  </p>
                </div>
              }
            >
              <UnifiedSandbox onOpenModule={handleOpenModuleFromSandbox} />
            </Suspense>
            </ErrorBoundary>
          ) : (
            <>
              <ErrorBoundary label="Modul">
              <Suspense
                fallback={
                  <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-10 sm:px-6" role="status">
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      Memuat modul…
                    </p>
                  </div>
                }
              >
          {activeModuleId === 1 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={1} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSection />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={1} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <HashSimulator />
              <ByteHexVisualizer />
              <CalculatorSectionM1 />
              </StageSection>
              <GlossarySection
                focusTerm={glossaryFocus?.moduleId === 1 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparison />
              <TechnicalAccuracyPanel moduleId={1} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={1} />
              <QuizSection savedAnswers={m1QuizAnswers} onSaveAnswers={setM1QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 2 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={2} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM2 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={2} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <KeyCurveSimulator />
              <CalculatorSectionM2 />
              </StageSection>
              <GlossarySectionM2
                focusTerm={glossaryFocus?.moduleId === 2 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM2 />
              <TechnicalAccuracyPanel moduleId={2} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={2} />
              <QuizSectionM2 savedAnswers={m2QuizAnswers} onSaveAnswers={setM2QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 3 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={3} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM3 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={3} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <AddressSimulator />
              <AddressFormatVisualizer />
              <CalculatorSectionM3 />
              </StageSection>
              <GlossarySectionM3
                focusTerm={glossaryFocus?.moduleId === 3 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM3 />
              <TechnicalAccuracyPanel moduleId={3} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={3} />
              <QuizSectionM3 savedAnswers={m3QuizAnswers} onSaveAnswers={setM3QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 4 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={4} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM4 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={4} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <TxSimulator />
              <UtxoSetVisualizer />
              <CalculatorSectionM4 />
              </StageSection>
              <GlossarySectionM4
                focusTerm={glossaryFocus?.moduleId === 4 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM4 />
              <TechnicalAccuracyPanel moduleId={4} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={4} />
              <QuizSectionM4 savedAnswers={m4QuizAnswers} onSaveAnswers={setM4QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 5 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={5} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM5 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={5} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <ScriptStackSimulator />
              </StageSection>
              <GlossarySectionM5
                focusTerm={glossaryFocus?.moduleId === 5 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM5 />
              <TechnicalAccuracyPanel moduleId={5} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={5} />
              <QuizSectionM5 savedAnswers={m5QuizAnswers} onSaveAnswers={setM5QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 6 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={6} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM6 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={6} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <SignatureSimulator />
              <PreimageSigningMap />
              <CalculatorSectionM6 />
              </StageSection>
              <GlossarySectionM6
                focusTerm={glossaryFocus?.moduleId === 6 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM6 />
              <TechnicalAccuracyPanel moduleId={6} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={6} />
              <QuizSectionM6 savedAnswers={m6QuizAnswers} onSaveAnswers={setM6QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 7 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={7} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM7 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={7} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <SegwitTaprootSimulator />
              <WitnessStructureVisualizer />
              <CalculatorSectionM7 />
              </StageSection>
              <GlossarySectionM7
                focusTerm={glossaryFocus?.moduleId === 7 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM7 />
              <TechnicalAccuracyPanel moduleId={7} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={7} />
              <QuizSectionM7 savedAnswers={m7QuizAnswers} onSaveAnswers={setM7QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 8 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={8} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM8 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={8} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <MempoolFeeSimulator />
              <CalculatorSectionM8 />
              </StageSection>
              <GlossarySectionM8
                focusTerm={glossaryFocus?.moduleId === 8 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM8 />
              <TechnicalAccuracyPanel moduleId={8} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={8} />
              <QuizSectionM8 savedAnswers={m8QuizAnswers} onSaveAnswers={setM8QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 9 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={9} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM9 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={9} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <PowMiningSimulator />
              <CalculatorSectionM9 />
              </StageSection>
              <GlossarySectionM9
                focusTerm={glossaryFocus?.moduleId === 9 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM9 />
              <TechnicalAccuracyPanel moduleId={9} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={9} />
              <QuizSectionM9 savedAnswers={m9QuizAnswers} onSaveAnswers={setM9QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 10 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={10} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM10 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={10} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <BlockConsensusSimulator />
              <BlockValidationPipeline />
              <CalculatorSectionM10 />
              </StageSection>
              <GlossarySectionM10
                focusTerm={glossaryFocus?.moduleId === 10 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM10 />
              <TechnicalAccuracyPanel moduleId={10} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={10} />
              <QuizSectionM10 savedAnswers={m10QuizAnswers} onSaveAnswers={setM10QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 11 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={11} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM11 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={11} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <P2pNetworkSimulator />
              <CalculatorSectionM11 />
              </StageSection>
              <GlossarySectionM11
                focusTerm={glossaryFocus?.moduleId === 11 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM11 />
              <TechnicalAccuracyPanel moduleId={11} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={11} />
              <QuizSectionM11 savedAnswers={m11QuizAnswers} onSaveAnswers={setM11QuizAnswers} />
              </StageSection>
            </>
          )}

          {activeModuleId === 12 && (
            <>
              <StageSection id="orientasi" stage={1} stageLabel="Orientasi">
              <BeginnerStoryCard moduleId={12} />
              </StageSection>
              <StageSection stage={2} stageLabel="Konsep">
              <ConceptSectionM12 />
              </StageSection>
              <StageSection id="mekanisme" stage={3} stageLabel="Mekanisme" description="Ikuti langkah berikut — kerjakan langsung di simulator pada tahap berikutnya.">
              <GuidedScenario moduleId={12} />
              </StageSection>
              <StageSection stage={4} stageLabel="Eksperimen">
              <LightningSimulator />
              <CalculatorSectionM12 />
              </StageSection>
              <GlossarySectionM12
                focusTerm={glossaryFocus?.moduleId === 12 ? glossaryFocus : null}
              />
              <StageSection stage={5} stageLabel="Implementasi">
              <CodeComparisonM12 />
              <TechnicalAccuracyPanel moduleId={12} />
              </StageSection>
              <StageSection stage={6} stageLabel="Evaluasi">
              <ModuleTakeaways moduleId={12} />
              <QuizSectionM12 savedAnswers={m12QuizAnswers} onSaveAnswers={setM12QuizAnswers} />
              </StageSection>
            </>
          )}

              </Suspense>
              </ErrorBoundary>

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

        <footer className="border-t border-line dark:border-slate-800">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-soft dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>
              Belajar Bitcoin · Materi mandiri berbasis kode Bitcoin Core, libsecp256k1, BOLTs,
              dan dokumen BIP.
            </span>
            <span>
              12 modul interaktif &amp; Sandbox Terpadu · Siap dipakai offline.
            </span>
          </div>
        </footer>

        </div>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Kurikulum">
            <button
              type="button"
              aria-label="Tutup kurikulum"
              onClick={() => setMobileNavOpen(false)}
              className="absolute inset-0 cursor-pointer bg-slate-950/50"
            />
            <aside className="absolute inset-y-0 left-0 w-[300px] max-w-[86vw] overflow-y-auto border-r border-line bg-white shadow-lift dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between px-4 pt-4">
                <span className="font-display text-sm font-bold text-ink dark:text-slate-100">Kurikulum</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup panel kurikulum"
                  className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-control border border-line bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <CurriculumSidebarContent
                workspaceMode={workspaceMode}
                onChangeWorkspaceMode={setWorkspaceMode}
                activeModuleId={activeModuleId}
                onSelectModule={handleSelectModule}
                quizScores={quizScores}
                onOpenGlossarySearch={() => {
                  setMobileNavOpen(false);
                  handleOpenGlossarySearch();
                }}
                theme={theme}
                onToggleTheme={toggleTheme}
                onNavigateModule={() => setMobileNavOpen(false)}
              />
            </aside>
          </div>
        )}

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
