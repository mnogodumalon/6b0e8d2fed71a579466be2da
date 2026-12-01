// Auto-generated. Per-entity form-enhancements config for "Eingefrorene Pläne".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["bezeichnung", {"row": ["zeitraum_von", "zeitraum_bis"]}, "eingefroren_am", "eingefroren", {"row": ["geplante_stunden", "geplanter_umsatz"], "cols": "1fr 1fr"}, {"row": ["tatsaechliche_stunden", "tatsaechlicher_umsatz"], "cols": "1fr 1fr"}],
  defaults: {
    'zeitraum_von': { kind: 'today' },
    'zeitraum_bis': { kind: 'todayOffset', days: 14 },
  },
  computed: {
    '_plan_dauer_tage': { kind: 'dateDiff', from: 'zeitraum_von', to: 'zeitraum_bis', unit: 'days' },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
