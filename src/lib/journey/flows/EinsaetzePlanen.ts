/**
 * useEinsaetzePlanenFlow — the plumbing of the flow « Einsätze planen », generated from the plan.
 *
 * Writes `einsaetze` SEVERAL times — one record per entry of `flow.lists.einsaetze`; the form is the editor of one entry: asks `auftrag`, `bemerkung`, `mitarbeiter`, `geplantes_ende`, `geplanter_beginn`; sets `bestaetigt` itself.
Changes `auftraege`: the record to change is picked (`flow.pick('auftraege')`), the form is prefilled with its values; ; sets `status` itself.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 5)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   Lists (several records of one entity per run): `flow.lists.<key>` holds the
 *   entries — `add()` validates the editor form and takes its values as one more
 *   record, `remove(id)`, `edit(id)` (back into the editor), `entries`, `count`.
 *   Render the editor's fields INSIDE <ListEntries list={flow.lists.<key>}> (the
 *   block adds „Hinzufügen“ and the entry list); „Weiter“ on that step takes a
 *   filled editor as one more entry and needs at least one entry.
 *
 *   const flow = useEinsaetzePlanenFlow({
 *     steps: { auftraege: 1, auftrag: 2, mitarbeiter: 3, bemerkung: 4, geplantes_ende: 4, geplanter_beginn: 4 },
 *     items: { auftrag: r => ({ id: r.id, title: fieldText(r, 'titel') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.auftrag.select} {...flow.pick('auftrag')} />
 *     <EntitySelectStep {...flow.picks.mitarbeiter.select} {...flow.pick('mitarbeiter')} />
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.auftraege.select} {...flow.pick('auftraege')} />
 *     <ListEntries list={flow.lists.einsaetze}><Bound form={flow.forms.einsaetze} name="bemerkung" /><Bound form={flow.forms.einsaetze} name="geplantes_ende" /><Bound form={flow.forms.einsaetze} name="geplanter_beginn" /></ListEntries>
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} undo={flow.undo} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { requestWizardStep } from '@/lib/journey/useStepForm';
import { reportReadFailure } from '@/lib/journey/readFailures';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type EinsaetzePlanenFieldKey = 'auftraege' | 'auftrag' | 'bemerkung' | 'geplanter_beginn' | 'geplantes_ende' | 'mitarbeiter';

export interface EinsaetzePlanenForms {
  einsaetze: StepForm<'einsaetze'>;
  auftraege: StepForm<'auftraege'>;
}

// Alias so the option generics stay readable.
type Key = EinsaetzePlanenFieldKey;

export interface EinsaetzePlanenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    auftrag?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    mitarbeiter?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    auftraege?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    auftrag?: (record: JourneyRecord) => boolean;
    mitarbeiter?: (record: JourneyRecord) => boolean;
    auftraege?: (record: JourneyRecord) => boolean;
  };
}

/** One entry of a list the flow creates several records from (`flow.lists.<key>`). */
export interface ListEntry { id: string; values: FormValues; labels: Record<string, string>; rows: SummaryItem[] }

const DEFAULT_STEPS: Record<string, number> = {"auftraege": 1, "auftrag": 2, "bemerkung": 4, "geplanter_beginn": 4, "geplantes_ende": 4, "mitarbeiter": 3};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const EINSAETZEPLANEN_REVIEW_STEP = 5;
// a label of the plan in the page's language
function labelIn(m: Record<string, string>): string {
  const l = (typeof document !== 'undefined' ? document.documentElement.lang : '') || 'de';
  return m[l.slice(0, 2)] ?? m.de ?? Object.values(m)[0] ?? '';
}
// the counter-action (plan: undo) — what puts the changed record back
const UNDO_SETS: Record<string, unknown> = {"status": "anfrage"};

function fromPick<T>(pick: { recordOf(id: string): JourneyRecord | undefined }, form: StepForm, field: string, read: (r: JourneyRecord) => T): T | undefined {
  const id = form.get(field);
  const rec = typeof id === 'string' && id ? pick.recordOf(id) : undefined;
  return rec ? read(rec) : undefined;
}
// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}
// The picked record as `?record=<id>` in the address — a reload or a shared
// address opens the flow on the same record (J-8). replaceState: no navigation.
function mirrorRecordParam(id: string | null): void {
  try {
    const [base, query = ''] = window.location.hash.split('?');
    const q = new URLSearchParams(query);
    if (id) q.set('record', id); else q.delete('record');
    const qs = q.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${base}${qs ? `?${qs}` : ''}`);
  } catch {
    /* ignore */
  }
}

export function useEinsaetzePlanenFlow(options: EinsaetzePlanenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const [auftraegeTargetId, setAuftraegeTargetId] = useState<string | null>(null);
  const einsaetze = useStepForm('einsaetze', {
    fields: ["auftrag", "bemerkung", "mitarbeiter", "geplantes_ende", "geplanter_beginn"],
    steps: only(steps, ["auftrag", "bemerkung", "mitarbeiter", "geplantes_ende", "geplanter_beginn"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["auftrag", "bemerkung", "mitarbeiter", "geplantes_ende", "geplanter_beginn"]),
    messages: only(options.messages as Record<string, string> | undefined, ["auftrag", "bemerkung", "mitarbeiter", "geplantes_ende", "geplanter_beginn"]),
  });
  const auftraege = useStepForm('auftraege', {
    fields: [],
    steps: only(steps, []) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, []),
    messages: only(options.messages as Record<string, string> | undefined, []),
  });
  const [einsaetzeEntries, setEinsaetzeEntries] = useState<ListEntry[]>(() => readJourneyExtra<ListEntry[]>('einsaetze-planen', 'list:einsaetze') ?? []);
  useEffect(() => { writeJourneyExtra('einsaetze-planen', 'list:einsaetze', einsaetzeEntries.length ? einsaetzeEntries : null); }, [einsaetzeEntries]);
  const forms: EinsaetzePlanenForms = { einsaetze, auftraege };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [auftraege];
  const allForms: StepForm[] = [einsaetze, auftraege];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
    auftrag: useRecordSearch(servicePort, 'auftraege', withPickPolicy('auftrag', {
      searchFields: ["titel"] as never,
      filter: "r.v_status in ['anfrage', 'geplant']",
      where: (r: JourneyRecord) => (["anfrage", "geplant"].includes(fieldLookup(r, "status")?.key ?? '')) && (options.where?.auftrag?.(r) ?? true),
      toItem: options.items?.auftrag as never,
      claim: 'einsaetze.auftrag',
    })),
    mitarbeiter: useRecordSearch(servicePort, 'mitarbeiter', withPickPolicy('mitarbeiter', {
      searchFields: ["vorname", "nachname"] as never,
      filter: "r.v_aktiv == True",
      where: (r: JourneyRecord) => (r.fields["aktiv"] === true) && (options.where?.mitarbeiter?.(r) ?? true),
      toItem: options.items?.mitarbeiter as never,
      claim: 'einsaetze.mitarbeiter',
    })),
    auftraege: useRecordSearch(servicePort, 'auftraege', withPickPolicy('auftraege', {
      searchFields: ["titel"] as never,
      filter: "r.v_status in ['anfrage', 'geplant']",
      where: (r: JourneyRecord) => (["anfrage", "geplant"].includes(fieldLookup(r, "status")?.key ?? '')) && (options.where?.auftraege?.(r) ?? true),
      toItem: options.items?.auftraege as never,
      includeTaken: true,
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:einsaetze-planen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:einsaetze-planen:write:${entity}.${field}`,
  });
  // the numbers a choice is made with: how many `rechnungen` point at each card, per `waehrung`
  const [tally_auftrag, setTally_auftrag] = useState<Record<string, Record<string, number>>>({});
  useEffect(() => {
    let alive = true;
    servicePort.list('rechnungen').then(rows => {
      const out: Record<string, Record<string, number>> = {};
      for (const r of rows) {
        const id = fieldRef(r, 'auftrag');
        const k = fieldLookup(r, 'waehrung')?.key;
        if (!id || !k) continue;
        (out[id] ??= {})[k] = (out[id][k] ?? 0) + 1;
      }
      if (alive) setTally_auftrag(out);
    }).catch(() => { /* the cards stay without numbers — the pick itself still works */ });
    return () => { alive = false; };
  }, []);
  const withTally_auftrag = <T extends { id: string; stats?: { label: string; value: string | number }[] }>(items: T[]): T[] => items.map(it => ({
    ...it,
    stats: [...optionsOf('rechnungen', 'waehrung').slice(0, 3).map(o => ({ label: o.label, value: tally_auftrag[it.id]?.[o.key] ?? 0 })), ...(it.stats ?? [])],
  }));
  const picks = {
    auftrag: { ...searches.auftrag, select: { ...searches.auftrag.select, items: withTally_auftrag(searches.auftrag.select.items), create: false as boolean, hint: hintFor('auftrag', 'auftraege', {"conditions": [{"field": "status", "op": "in", "value": ["anfrage", "geplant"]}], "mode": "all"} as PickWhere | null) } },
    mitarbeiter: { ...searches.mitarbeiter, select: { ...searches.mitarbeiter.select, create: true as boolean, hint: hintFor('mitarbeiter', 'mitarbeiter', {"conditions": [{"field": "aktiv", "op": "eq", "value": "true"}], "mode": "all"} as PickWhere | null) } },
    auftraege: { ...searches.auftraege, select: { ...searches.auftraege.select, create: false as boolean, hint: hintFor('auftraege', 'auftraege', {"conditions": [{"field": "status", "op": "in", "value": ["anfrage", "geplant"]}], "mode": "all"} as PickWhere | null) } },
  };

  // Lists — several records of one entity in one run („ein paar Termine“): the
  // editor form takes one entry at a time, `add()` validates it and puts it on
  // the list, the plan creates one record per entry (02.11.2026: the wish said
  // several, the flow made exactly one and nobody reported the difference)
  const lists = {
    einsaetze: {
      entries: einsaetzeEntries,
      count: einsaetzeEntries.length,
      label: nounOne('einsaetze', entityLabel('einsaetze')),
      /** Validates the editor and takes its values as one more `einsaetze`; false when a required field is empty. */
      add: (): boolean => {
        if (!einsaetze.validate()) return false;
        const rows = einsaetze.summary().filter(r => r.value !== '—');
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        // the snapshot is taken HERE, never inside the updater: React may run the updater in the
        // next render, after reset() below emptied the editor — and payload() reads the latest
        // values (EF-38), so every entry arrived without its dates (EF-41, Doodle KB 5)
        const values = einsaetze.payload();
        const labels = { ...einsaetze.labels };
        setEinsaetzeEntries(list => [...list, { id, values, labels, rows }]);
        einsaetze.reset();
        return true;
      },
      remove: (id: string) => setEinsaetzeEntries(list => list.filter(e => e.id !== id)),
      /** Takes an entry back into the editor to change it. */
      edit: (id: string) => {
        const e = einsaetzeEntries.find(x => x.id === id);
        if (!e) return;
        setEinsaetzeEntries(list => list.filter(x => x.id !== id));
        einsaetze.reset(e.values, e.labels);
      },
    },
  };
  const plan: PlanStep[] = [
    ...einsaetzeEntries.map((entry, i) => ({
      key: `einsaetze:${entry.id}`, entity: 'einsaetze', label: `${nounOne('einsaetze', entityLabel('einsaetze'))} ${i + 1}`,
      values: (): FormValues => ({
        ...entry.values,
        bestaetigt: policyFixedValue('einsaetze', 'bestaetigt') ?? false,
      }),
      // the review lists every entry („1. Termin: …“); „Ändern“ leads back to the list's step
      review: () => entry.rows.map(r => ({ ...r, key: `einsaetze:${entry.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: steps[r.key] })),
    } as PlanStep)),
    {
      key: 'auftraege', entity: 'auftraege', form: auftraege, label: nounOne('auftraege', entityLabel('auftraege')), primary: true,
      updates: () => auftraegeTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => auftraegeTargetId
        ? { key: 'target:auftraege', label: nounOne('auftraege', entityLabel('auftraege')), value: picks.auftraege.labelOf(auftraegeTargetId) ?? auftraegeTargetId, step: steps.auftraege }
        : undefined,
      values: (): FormValues => ({
        status: policyFixedValue('auftraege', 'status') ?? "geplant",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('auftraege', 'status', policyFixedValue('auftraege', 'status') ?? "geplant")],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'einsaetze-planen', onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    {
      const cur = forms.einsaetze.get('auftrag');
      const fromLink = linkedParams.get('auftrag');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.einsaetze.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('auftraege', id).then(rec => {
        if (!on || !rec) return;
        picks.auftrag.adopt(rec);
        const name = picks.auftrag.labelOf(rec.id) ?? rec.id;
        (forms.einsaetze.set as (k: string, v: unknown, l?: string) => void)('auftrag', rec.id, name);
        prefillFrom('auftrag', rec);
      }).catch(() => undefined);
    }
    {
      const cur = forms.einsaetze.get('mitarbeiter');
      const fromLink = linkedParams.get('mitarbeiter');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.einsaetze.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('mitarbeiter', id).then(rec => {
        if (!on || !rec) return;
        picks.mitarbeiter.adopt(rec);
        const name = picks.mitarbeiter.labelOf(rec.id) ?? rec.id;
        (forms.einsaetze.set as (k: string, v: unknown, l?: string) => void)('mitarbeiter', rec.id, name);
        prefillFrom('mitarbeiter', rec);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** The record(s) this flow CHANGES: picked through {...flow.picks.<entity>.select} {...flow.pick('<entity>')};
   *  picking prefills the form with the record's current values, and the plan step updates that record. */
  const targets = {
    auftraege: {
      selectedId: auftraegeTargetId,
      onSelect: (id: string) => {
        setAuftraegeTargetId(id);
        const rec = picks.auftraege.recordOf(id);
        if (rec) auftraege.reset({ });
        // survives a reload: in the draft's side data, and as `?record=` in the address (J-8)
        writeJourneyExtra('einsaetze-planen', 'target:auftraege', id);
        mirrorRecordParam(id);
      },
      get record(): JourneyRecord | undefined { return auftraegeTargetId ? picks.auftraege.recordOf(auftraegeTargetId) : undefined; },
    },
  };
  // Opened for one record — `#/intents/einsaetze-planen?record=<id>`, the dashboard's
  // flowActionFor(): that record is the one to change. Loaded, taken into the
  // pick and selected — when this flow may change it at all (the pick's rule).
  // After a reload the pick comes back the same way: from the address, else
  // from the draft's side data (J-8).
  const [linkedId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record')
    ?? readJourneyExtra<string>('einsaetze-planen', 'target:auftraege'));
  useEffect(() => {
    if (!linkedId) return;
    let on = true;
    void servicePort.get('auftraege', linkedId).then(rec => {
      if (!on || !rec || !((r: JourneyRecord) => ["anfrage", "geplant"].includes(fieldLookup(r, "status")?.key ?? ''))(rec)) return;
      reportReadFailure('einsaetze-planen:linked', null);
      picks.auftraege.adopt(rec);
      targets.auftraege.onSelect(rec.id);
      // the link named the record — start after the steps that pick it, without the start screen
      const after = Math.max(...Object.keys(targets).map(k => steps[k] ?? 1)) + 1;
      if (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') === linkedId) requestWizardStep(after);
    }).catch(() => { if (on) reportReadFailure('einsaetze-planen:linked', 'auftraege'); });
    return () => { on = false; reportReadFailure('einsaetze-planen:linked', null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, [linkedId]);
  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: EinsaetzePlanenFieldKey) => {
    if (field in targets) {
      const t = targets[field as keyof typeof targets];
      return { selectedId: t.selectedId, onSelect: t.onSelect };
    }
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: EinsaetzePlanenFieldKey) => {
    const owner = allForms.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    // the list's step: a filled editor is taken as one more entry; at least one entry is needed
    && (steps['auftrag'] !== n || (hasValues(einsaetze) ? lists.einsaetze.add() : einsaetzeEntries.length > 0 || einsaetze.validate()))    && Object.entries(targets).every(([k, t]) => steps[k] !== n || !!t.selectedId);
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); einsaetze.reset(); setEinsaetzeEntries([]); setAuftraegeTargetId(null); writeJourneyExtra('einsaetze-planen', 'target:auftraege', null); mirrorRecordParam(null); };

  /** The counter-action of the changed record — `undo={flow.undo}` on <SuccessStep> (PV-15). */
  const flowUndo = auftraegeTargetId
    ? { label: labelIn({"de": "Auftrag zur\u00fcck auf Anfrage setzen", "en": "Set job back to request"}), run: async () => {
        const id = auftraegeTargetId;
        await servicePort.update('auftraege', id, UNDO_SETS);
        // the way back is a write like any other: the record's doors follow (a reopened record
        // takes submissions again, EF-58) and the overview re-reads
        if (Object.values(DOOR_PARENTS).some(d => d.entity === 'auftraege')) await syncDoorsAfterWrite('auftraege', id, UNDO_SETS);
        window.dispatchEvent(new CustomEvent('assistant:data-changed'));
      } }
    : undefined;
  return {
    slug: 'einsaetze-planen' as const,
    draftKey: 'einsaetze-planen' as const,    undo: flowUndo,    entity: 'auftraege' as const,
    form: auftraege,
    forms, formList, picks, submit, steps, targets, lists,    reviewStep: EINSAETZEPLANEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type EinsaetzePlanenFlow = ReturnType<typeof useEinsaetzePlanenFlow>;
