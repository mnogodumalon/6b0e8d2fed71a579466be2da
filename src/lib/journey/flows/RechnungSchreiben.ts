/**
 * useRechnungSchreibenFlow — the plumbing of the flow « Rechnung schreiben », generated from the plan.
 *
 * Writes `rechnungen`: asks `betrag`, `auftrag`, `rechnung_pdf`; sets `waehrung`, `rechnungsdatum` itself.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 3)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *   compute   REQUIRED — the plan says these values are computed in the flow
 *             but leaves the rule to you: `faellig_am` (derived:computed:Rechnungsdatum plus Zahlungsziel in Tagen des Kunden des Auftrags) *
 *   const flow = useRechnungSchreibenFlow({
 *     steps: { auftrag: 1, betrag: 2, rechnung_pdf: 2 },
 *     items: { auftrag: r => ({ id: r.id, title: fieldText(r, 'titel') }) },
 *     compute: { faellig_am: forms => null },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.auftrag.select} {...flow.pick('auftrag')} />
 *     <Bound form={flow.forms.rechnungen} name="betrag" />
 *     <Bound form={flow.forms.rechnungen} name="rechnung_pdf" />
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
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type RechnungSchreibenFieldKey = 'auftrag' | 'betrag' | 'rechnung_pdf';

export interface RechnungSchreibenForms {
  rechnungen: StepForm<'rechnungen'>;
}

// Alias so the option generics stay readable.
type Key = RechnungSchreibenFieldKey;

export interface RechnungSchreibenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    auftrag?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    auftrag?: (record: JourneyRecord) => boolean;
  };
  /** The plan computes these in the flow but leaves the rule to the page. */
  compute: {
    faellig_am: (forms: RechnungSchreibenForms) => unknown;   // derived:computed:Rechnungsdatum plus Zahlungsziel in Tagen des Kunden des Auftrags
  };
}

const DEFAULT_STEPS: Record<string, number> = {"auftrag": 1, "betrag": 2, "rechnung_pdf": 2};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const RECHNUNGSCHREIBEN_REVIEW_STEP = 3;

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

export function useRechnungSchreibenFlow(options: RechnungSchreibenFlowOptions) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const rechnungen = useStepForm('rechnungen', {
    fields: ["betrag", "auftrag", "rechnung_pdf"],
    steps: only(steps, ["betrag", "auftrag", "rechnung_pdf"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["betrag", "auftrag", "rechnung_pdf"]),
    messages: only(options.messages as Record<string, string> | undefined, ["betrag", "auftrag", "rechnung_pdf"]),
  });
  const forms: RechnungSchreibenForms = { rechnungen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [rechnungen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
    auftrag: useRecordSearch(servicePort, 'auftraege', withPickPolicy('auftrag', {
      searchFields: ["titel"] as never,
      filter: "r.v_status == 'in_arbeit'",
      where: (r: JourneyRecord) => ((fieldLookup(r, "status")?.key ?? null) === "in_arbeit") && (options.where?.auftrag?.(r) ?? true),
      toItem: options.items?.auftrag as never,
      claim: 'rechnungen.auftrag',
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:rechnung-schreiben:read:${entity}`);
  const picks = {
    auftrag: { ...searches.auftrag, select: { ...searches.auftrag.select, create: false as boolean, hint: hintFor('auftrag', 'auftraege', {"conditions": [{"field": "status", "op": "eq", "value": "in_arbeit"}], "mode": "all"} as PickWhere | null) } },
  };

  const plan: PlanStep[] = [
    {
      key: 'rechnungen', entity: 'rechnungen', form: rechnungen, label: nounOne('rechnungen', entityLabel('rechnungen')), primary: true,
      values: (): FormValues => ({
        waehrung: policyFixedValue('rechnungen', 'waehrung') ?? fromPick(picks.auftrag, forms.rechnungen, "auftrag", r => fieldText(r, "kunde.waehrung")),
        rechnungsdatum: policyFixedValue('rechnungen', 'rechnungsdatum') ?? todayIso(),
        faellig_am: options.compute.faellig_am(forms),
      }),
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'rechnung-schreiben', onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    if (pickKey === 'auftrag' && isEmptyValue(forms.rechnungen.get('betrag'))) (forms.rechnungen.set as (k: string, v: unknown) => void)('betrag', fieldNumber(rec, 'preis') ?? '');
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
    { const v = linkedParams.get('betrag'); if (v !== null && isEmptyValue(rechnungen.get('betrag'))) (rechnungen.set as (k: string, v: unknown) => void)('betrag', coerce(rechnungen, 'betrag', v)); }
    { const v = linkedParams.get('rechnung_pdf'); if (v !== null && isEmptyValue(rechnungen.get('rechnung_pdf'))) (rechnungen.set as (k: string, v: unknown) => void)('rechnung_pdf', coerce(rechnungen, 'rechnung_pdf', v)); }
    {
      const cur = forms.rechnungen.get('auftrag');
      const fromLink = linkedParams.get('auftrag');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.rechnungen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('auftraege', id).then(rec => {
        if (!on || !rec) return;
        picks.auftrag.adopt(rec);
        const name = picks.auftrag.labelOf(rec.id) ?? rec.id;
        (forms.rechnungen.set as (k: string, v: unknown, l?: string) => void)('auftrag', rec.id, name);
        prefillFrom('auftrag', rec);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: RechnungSchreibenFieldKey) => {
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
  const pickMany = (field: RechnungSchreibenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); };

  return {
    slug: 'rechnung-schreiben' as const,
    draftKey: 'rechnung-schreiben' as const,    entity: 'rechnungen' as const,
    form: rechnungen,
    forms, formList, picks, submit, steps,    reviewStep: RECHNUNGSCHREIBEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type RechnungSchreibenFlow = ReturnType<typeof useRechnungSchreibenFlow>;
