/**
 * useZahlungErfassenFlow — the plumbing of the flow « Zahlung erfassen », generated from the plan.
 *
 * Changes `rechnungen`: the record to change is picked (`flow.pick('rechnungen')`), the form is prefilled with its values; asks `bezahlt_am`.
Changes `auftraege`: the record to change is picked (`flow.pick('auftraege')`), the form is prefilled with its values; ; sets `status` itself.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 4)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useZahlungErfassenFlow({
 *     steps: { rechnungen: 1, auftraege: 2, bezahlt_am: 3 },
 *     items: { rechnungen: r => ({ id: r.id, title: fieldText(r, 'rechnungsnummer') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.rechnungen.select} {...flow.pick('rechnungen')} />
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.auftraege.select} {...flow.pick('auftraege')} />
 *     <Bound form={flow.forms.rechnungen} name="bezahlt_am" />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion, refFilter, combineFilters,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { requestWizardStep } from '@/lib/journey/useStepForm';
import { reportReadFailure } from '@/lib/journey/readFailures';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type ZahlungErfassenFieldKey = 'auftraege' | 'bezahlt_am' | 'rechnungen';

export interface ZahlungErfassenForms {
  rechnungen: StepForm<'rechnungen'>;
  auftraege: StepForm<'auftraege'>;
}

// Alias so the option generics stay readable.
type Key = ZahlungErfassenFieldKey;

export interface ZahlungErfassenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    rechnungen?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    auftraege?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    rechnungen?: (record: JourneyRecord) => boolean;
    auftraege?: (record: JourneyRecord) => boolean;
  };
}

const DEFAULT_STEPS: Record<string, number> = {"auftraege": 2, "bezahlt_am": 3, "rechnungen": 1};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const ZAHLUNGERFASSEN_REVIEW_STEP = 4;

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

export function useZahlungErfassenFlow(options: ZahlungErfassenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const [rechnungenTargetId, setRechnungenTargetId] = useState<string | null>(null);
  const [auftraegeTargetId, setAuftraegeTargetId] = useState<string | null>(null);
  const rechnungen = useStepForm('rechnungen', {
    fields: ["bezahlt_am"],
    steps: only(steps, ["bezahlt_am"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["bezahlt_am"]),
    messages: only(options.messages as Record<string, string> | undefined, ["bezahlt_am"]),
  });
  const auftraege = useStepForm('auftraege', {
    fields: [],
    steps: only(steps, []) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, []),
    messages: only(options.messages as Record<string, string> | undefined, []),
  });
  const forms: ZahlungErfassenForms = { rechnungen, auftraege };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [rechnungen, auftraege];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  // a pick that belongs to another pick's record (A9): server filter + its client twin
  const dependsOn = (dep: unknown, field: string) => (typeof dep === 'string' && /^[a-f0-9]{24}$/i.test(dep) ? refFilter(field, dep) : undefined);
  const dependsWhere = (r: JourneyRecord, field: string, dep: unknown) => typeof dep !== 'string' || dep === '' || fieldRef(r, field) === dep;
  const searches = {
    rechnungen: useRecordSearch(servicePort, 'rechnungen', withPickPolicy('rechnungen', {
      searchFields: ["rechnungsnummer"] as never,
      // only the rechnungen of the auftraege picked before
      filter: combineFilters("r.v_bezahlt_am is None", dependsOn(auftraegeTargetId, 'auftrag')),
      where: (r: JourneyRecord) => (isEmptyValue(r.fields["bezahlt_am"])) && dependsWhere(r, 'auftrag', auftraegeTargetId) && (options.where?.rechnungen?.(r) ?? true),
      toItem: options.items?.rechnungen as never,
      includeTaken: true,
    })),
    auftraege: useRecordSearch(servicePort, 'auftraege', withPickPolicy('auftraege', {
      searchFields: ["titel"] as never,
      where: options.where?.auftraege,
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
    `#/verwaltung/anwendung?line=intent:zahlung-erfassen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:zahlung-erfassen:write:${entity}.${field}`,
  });
  const picks = {
    rechnungen: { ...searches.rechnungen, select: { ...searches.rechnungen.select, create: false as boolean, hint: hintFor('rechnungen', 'rechnungen', {"conditions": [{"field": "bezahlt_am", "op": "empty"}], "mode": "all"} as PickWhere | null) } },
    auftraege: { ...searches.auftraege, select: { ...searches.auftraege.select, create: false as boolean, hint: hintFor('auftraege', 'auftraege', null as PickWhere | null) } },
  };

  const plan: PlanStep[] = [
    {
      key: 'rechnungen', entity: 'rechnungen', form: rechnungen, label: nounOne('rechnungen', entityLabel('rechnungen')),
      updates: () => rechnungenTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => rechnungenTargetId
        ? { key: 'target:rechnungen', label: nounOne('rechnungen', entityLabel('rechnungen')), value: picks.rechnungen.labelOf(rechnungenTargetId) ?? rechnungenTargetId, step: steps.rechnungen }
        : undefined,    },
    {
      key: 'auftraege', entity: 'auftraege', form: auftraege, label: nounOne('auftraege', entityLabel('auftraege')), primary: true,
      updates: () => auftraegeTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => auftraegeTargetId
        ? { key: 'target:auftraege', label: nounOne('auftraege', entityLabel('auftraege')), value: picks.auftraege.labelOf(auftraegeTargetId) ?? auftraegeTargetId, step: steps.auftraege }
        : undefined,
      values: (): FormValues => ({
        status: policyFixedValue('auftraege', 'status') ?? "abgeschlossen",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('auftraege', 'status', policyFixedValue('auftraege', 'status') ?? "abgeschlossen")],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'zahlung-erfassen', onSuccess: (r) => {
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
    { const v = linkedParams.get('bezahlt_am'); if (v !== null && isEmptyValue(rechnungen.get('bezahlt_am'))) (rechnungen.set as (k: string, v: unknown) => void)('bezahlt_am', coerce(rechnungen, 'bezahlt_am', v)); }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** The record(s) this flow CHANGES: picked through {...flow.picks.<entity>.select} {...flow.pick('<entity>')};
   *  picking prefills the form with the record's current values, and the plan step updates that record. */
  const targets = {
    rechnungen: {
      selectedId: rechnungenTargetId,
      onSelect: (id: string) => {
        setRechnungenTargetId(id);
        const rec = picks.rechnungen.recordOf(id);
        if (rec) rechnungen.reset({ bezahlt_am: fieldDate(rec, "bezahlt_am"), });
        // survives a reload: in the draft's side data, and as `?record=` in the address (J-8)
        writeJourneyExtra('zahlung-erfassen', 'target:rechnungen', id);
        mirrorRecordParam(id);
      },
      get record(): JourneyRecord | undefined { return rechnungenTargetId ? picks.rechnungen.recordOf(rechnungenTargetId) : undefined; },
    },
    auftraege: {
      selectedId: auftraegeTargetId,
      onSelect: (id: string) => {
        setAuftraegeTargetId(id);
        const rec = picks.auftraege.recordOf(id);
        if (rec) auftraege.reset({ });
        // survives a reload: in the draft's side data, and (J-8)
        writeJourneyExtra('zahlung-erfassen', 'target:auftraege', id);
      },
      get record(): JourneyRecord | undefined { return auftraegeTargetId ? picks.auftraege.recordOf(auftraegeTargetId) : undefined; },
    },
  };
  // Opened for one record — `#/intents/zahlung-erfassen?record=<id>`, the dashboard's
  // flowActionFor(): that record is the one to change. Loaded, taken into the
  // pick and selected — when this flow may change it at all (the pick's rule).
  // After a reload the pick comes back the same way: from the address, else
  // from the draft's side data (J-8).
  const [linkedId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record')
    ?? readJourneyExtra<string>('zahlung-erfassen', 'target:rechnungen'));
  useEffect(() => {
    if (!linkedId) return;
    let on = true;
    void servicePort.get('rechnungen', linkedId).then(rec => {
      if (!on || !rec || !((r: JourneyRecord) => isEmptyValue(r.fields["bezahlt_am"]))(rec)) return;
      reportReadFailure('zahlung-erfassen:linked', null);
      picks.rechnungen.adopt(rec);
      targets.rechnungen.onSelect(rec.id);
      // the link named the record — start after the steps that pick it, without the start screen
      const after = Math.max(...Object.keys(targets).map(k => steps[k] ?? 1)) + 1;
      if (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') === linkedId) requestWizardStep(after);
    }).catch(() => { if (on) reportReadFailure('zahlung-erfassen:linked', 'rechnungen'); });
    return () => { on = false; reportReadFailure('zahlung-erfassen:linked', null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, [linkedId]);
  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: ZahlungErfassenFieldKey) => {
    if (field in targets) {
      const t = targets[field as keyof typeof targets];
      return { selectedId: t.selectedId, onSelect: t.onSelect };
    }
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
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
  const pickMany = (field: ZahlungErfassenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    && Object.entries(targets).every(([k, t]) => steps[k] !== n || !!t.selectedId);
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); setRechnungenTargetId(null); writeJourneyExtra('zahlung-erfassen', 'target:rechnungen', null); setAuftraegeTargetId(null); writeJourneyExtra('zahlung-erfassen', 'target:auftraege', null); mirrorRecordParam(null); };

  return {
    slug: 'zahlung-erfassen' as const,
    draftKey: 'zahlung-erfassen' as const,    entity: 'auftraege' as const,
    form: auftraege,
    forms, formList, picks, submit, steps, targets,    reviewStep: ZAHLUNGERFASSEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type ZahlungErfassenFlow = ReturnType<typeof useZahlungErfassenFlow>;
