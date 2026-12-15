export interface CalcFieldOption {
  value: string;
  label: string;
}

export interface CalcField {
  id: string;
  label: string;
  type: 'number' | 'text' | 'select';
  unit?: string;
  hint?: string;
  placeholder?: string;
  defaultValue: string;
  min?: number;
  max?: number;
  step?: number;
  options?: CalcFieldOption[];
}

export interface CalcPreset {
  id: string;
  label: string;
  values: Record<string, string>;
}

export type CalcStepTone = 'default' | 'good' | 'warn';

export interface CalcStep {
  title: string;
  formula: string;
  substitution: string;
  result: string;
  tone?: CalcStepTone;
}

export interface CalcHeadline {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
}

export interface CalcHighlight {
  label: string;
  value: string;
  hint?: string;
}

export interface CalcResult {
  headline: CalcHeadline[];
  highlight?: CalcHighlight;
  steps: CalcStep[];
  details?: string[];
  note?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface CalculatorDefinition {
  id: string;
  moduleId: number;
  title: string;
  subtitle: string;
  description: string;
  fields: CalcField[];
  presets?: CalcPreset[];
  compute: (values: Record<string, string>) => CalcResult;
}
