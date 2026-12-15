import { MODULE1_GLOSSARY, type GlossaryTerm } from '../components/module1/GlossarySection';
import { MODULE2_GLOSSARY } from '../components/module2/GlossarySectionM2';
import { MODULE3_GLOSSARY } from '../components/module3/GlossarySectionM3';
import { MODULE4_GLOSSARY } from '../components/module4/GlossarySectionM4';
import { MODULE5_GLOSSARY } from '../components/module5/GlossarySectionM5';
import { MODULE6_GLOSSARY } from '../components/module6/GlossarySectionM6';
import { MODULE7_GLOSSARY } from '../components/module7/GlossarySectionM7';
import { MODULE8_GLOSSARY } from '../components/module8/GlossarySectionM8';
import { MODULE9_GLOSSARY } from '../components/module9/GlossarySectionM9';
import { MODULE10_GLOSSARY } from '../components/module10/GlossarySectionM10';
import { MODULE11_GLOSSARY } from '../components/module11/GlossarySectionM11';
import { MODULE12_GLOSSARY } from '../components/module12/GlossarySectionM12';
import { CURRICULUM_MODULES } from './curriculum';

export interface GlossaryEntry extends GlossaryTerm {
  moduleId: number;
  moduleShortTitle: string;
}

const MODULE_SOURCES: Array<{ moduleId: number; terms: GlossaryTerm[] }> = [
  { moduleId: 1, terms: MODULE1_GLOSSARY },
  { moduleId: 2, terms: MODULE2_GLOSSARY },
  { moduleId: 3, terms: MODULE3_GLOSSARY },
  { moduleId: 4, terms: MODULE4_GLOSSARY },
  { moduleId: 5, terms: MODULE5_GLOSSARY },
  { moduleId: 6, terms: MODULE6_GLOSSARY },
  { moduleId: 7, terms: MODULE7_GLOSSARY },
  { moduleId: 8, terms: MODULE8_GLOSSARY },
  { moduleId: 9, terms: MODULE9_GLOSSARY },
  { moduleId: 10, terms: MODULE10_GLOSSARY },
  { moduleId: 11, terms: MODULE11_GLOSSARY },
  { moduleId: 12, terms: MODULE12_GLOSSARY },
];

export const GLOSSARY_ENTRIES: GlossaryEntry[] = MODULE_SOURCES.flatMap(
  ({ moduleId, terms }) => {
    const module = CURRICULUM_MODULES.find((item) => item.id === moduleId);
    const moduleShortTitle = module?.shortTitle ?? `Modul ${moduleId}`;
    return terms.map((term) => ({ ...term, moduleId, moduleShortTitle }));
  }
);

export const GLOSSARY_MODULE_FILTERS = MODULE_SOURCES.map(({ moduleId }) => {
  const module = CURRICULUM_MODULES.find((item) => item.id === moduleId);
  return {
    id: moduleId,
    label: module?.shortTitle ?? `Modul ${moduleId}`,
  };
});
