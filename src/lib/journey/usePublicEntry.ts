/**
 * usePublicEntry — the WORKINGS of „a visitor makes one entry“, without a single pixel
 * (public-page-design, shape `entry`).
 *
 * What the page sends is the plan's, never a surface's decision: the visitor's typed fields
 * from the form; the reference to the record the page SHOWS (`shownRef` — the linked event's
 * one active question) from the record shown or picked here; the reference to the linked
 * record (`linkRef`) from the link unless the door presets it; the submission's key (one per
 * send, renewed by `another()`); the device code. The shown record is the subject list
 * narrowed IN CODE to the linked record and the plan's filter, and it is read FRESH before
 * every send — a record that is no longer active is never sent for.
 *
 *   const entry = usePublicEntry({ port, spec: ENTRIES['<slug>'], linkedId, draftKey: '<slug>' });
 *
 * `ENTRIES` (`@/config/entries`) is generated from plan + structure (`orchestrator/entries.py`).
 *   switch (entry.status) { case 'form': …; case 'done': …; case 'empty': …; … }
 *
 * What this device sent stays across a reload (as `useOptionVote` does): kept per page and
 * linked record, with the record the entry answered — a reload shows the sent state with the
 * device code and „another“; once the page shows ANOTHER record (the active question moved on)
 * the form is open again for it. `another()` forgets it.
 *
 * Steps (`steps`, the design's, checked against the page before the code): each step's check is
 * the fields of THAT step (and, on the first, the pick of the record the entry answers) — never
 * a field another step shows. The send checks the steps in order and goes to the first that is
 * not complete, so an error is always next to its input.
 *
 * Several records in one send (stage 2, `spec.parent` / `spec.children`): the record the main one
 * references is created FIRST (the contact before the request), then the main record with the link,
 * then each of the 1..n children with a link to it (the positions of the order). The plan runner keeps
 * the steps that succeeded: a failure midway shows which part is saved, and „Erneut senden“ sends only
 * the rest — never a second contact. The public door cannot delete, so a send abandoned midway leaves
 * the parts that succeeded; the page says so.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { tx } from '@/i18n';
import { rangeIsFree } from '@/components/blocks/AvailabilityRangePicker';
import { clearJourneyDraft } from './draft';
import { occupancyFor, takenIdsFrom, type OccupancyRange } from './occupancy';
import { useOccupancy } from './useOccupancy';
import { fieldLookup, fieldRef, fieldText } from './fields';
import { newRecordKey, rememberSubmission } from './ownSubmissions';
import type { JourneyPort, JourneyRecord, ReadPort } from './port';
import { entityLabel, isEmptyValue, type EntityKey } from './rules';
import { useJourneySubmit, type JourneySubmit, type PlanStep } from './useJourneySubmit';
import { useLiveList } from './useLiveList';
import { useStepForm, type StepForm, type SummaryItem } from './useStepForm';
import { rememberOwnRecord, useVisitorKey } from './visitorKey';

/** One entry page's pattern, generated from plan + structure (`@/config/entries`). */
export interface EntrySpec {
  /** the entity one send creates */
  entity: string;
  /** the visitor's typed fields, in the plan's order, with the page's required flag */
  fields: Array<{ key: string; required: boolean }>;
  /** → the record the link names; `preset`: the record's door fills it in (never sent) */
  linkRef: { field: string; preset: boolean } | null;
  /** → the record the page shows (the subject) */
  shownRef: string | null;
  /** the records the page shows: of the linked record (`parentRef`), holding the plan's filter */
  subject: {
    entity: string;
    parentRef: string | null;
    mode: 'all' | 'any';
    conditions: Array<{ field: string; value: string | boolean }>;
    /** 1 = the page shows the first one; otherwise several are offered for a pick */
    maxRecords: number | null;
    title: string | null;
    body: string[];
    scopedByDoor: boolean;
  } | null;
  /** the submission's secret key field (EF-50) */
  keyField: string | null;
  /** fields the device fills (its code) */
  deviceFields: string[];
  /** the entries so far: the listed columns and how they are narrowed */
  entries: { columns: string[]; by: 'shown' | 'link' | 'none'; ref: string | null } | null;
  /** entity → fields the code reads (the declaration's projection carries them) */
  reads: Record<string, string[]>;
  /** fields the SERVER sets (a stamp tool, a grant preset) — never asked, never sent */
  systemFields?: Array<{ key: string; source: string }>;
  /** the one field whose value is several records of a list the page shows (checkboxes) */
  multiRef?: { key: string; entity: string; title: string | null } | null;
  /** stage 2: the record created FIRST, which the main record references through `ref` */
  parent?: EntryPart | null;
  /** stage 2: the kind created 1..n times, each referencing the main record through `ref` */
  children?: EntryPart | null;
  /** stage 3: a BOOKING — the period the visitor books (the plan's no_overlap rule) and the resource it
   *  occupies (the shown or picked record); `listed` = the page's own list is that occupancy */
  booking?: { from: string; to: string; resource: string | null; statusField: string | null; freeKeys: string[]; listed?: boolean } | null;
  /** gap a: a SLOT — the shown record is taken once an entry points at it through `field` (the plan's
   *  unique rule on that reference): taken ones are not offered, the send reads them fresh */
  slot?: { field: string } | null;
}

/** A second kind of record in the same send (not exported: the lanes' index stays one read). */
interface EntryPart {
  entity: string;
  ref: string;
  fields: Array<{ key: string; required: boolean }>;
  systemFields: Array<{ key: string; source: string }>;
  deviceFields: string[];
  keyField: string | null;
}

/** The children's list editor — the shape `ListEntries` takes. */
interface EntryChildren {
  form: StepForm;
  fields: string[];
  entries: { id: string; rows: SummaryItem[] }[];
  count: number;
  label: string;
  add(): boolean;
  remove(id: string): void;
  edit(id: string): void;
}

export interface UsePublicEntryOptions {
  /** The page's door (`usePublicPage(slug).port`). */
  port: JourneyPort | null | undefined;
  /** The page's pattern: `ENTRIES['<slug>']`. */
  spec: EntrySpec;
  /** The record the page's link names, null for a page without one. */
  linkedId?: string | null;
  /** Keeps a half-sent submission across a reload (the plan runner's draft). */
  draftKey: string;
  /** The form in steps: the visitor fields per step (the design's); absent or [] = one form. */
  steps?: string[][];
  /** A last step „Alles richtig?“ before the send (the design's `review`). */
  review?: boolean;
}

/** The form in steps — the step shown, the way between them, the check of one step. */
export interface EntryWizard {
  /** the visitor fields per step, every field in exactly one */
  steps: string[][];
  /** 1-based */
  step: number;
  go: (step: number) => void;
  /** the current step's check (for StepNav's onNext): true = complete, a sentence = what is missing, false = a field is marked */
  check: () => boolean | string;
  /** the draft key the send keeps the entry under — the shell must keep its steps under the same one */
  draftKey: string;
  /** a last step „Alles richtig?“ follows the input steps; its confirm sends */
  review: boolean;
  /** what each input step asks: the record created first, the main record, the children */
  kinds: Array<'parent' | 'main' | 'children'>;
  /** the step that holds the pick of the record the entry answers (the first main step) */
  pickStep: number;
}

export interface PublicEntryView {
  /** loading · error (the shown records could not be read) · empty (nothing to answer) · form · done (this device sent — for the record shown) */
  status: 'loading' | 'error' | 'empty' | 'form' | 'done';
  reload: () => void;
  spec: EntrySpec;
  /** the records the visitor may answer about (after narrowing); one = it is shown, several = pick one */
  subjects: JourneyRecord[];
  /** the shown or picked record, null while several wait for a pick (or without a subject) */
  subject: JourneyRecord | null;
  /** several candidates: the visitor picks one before sending */
  needsPick: boolean;
  picked: string | null;
  pick: (id: string) => void;
  // ── the visitor's input ──
  form: StepForm;
  /** the typed fields, in the plan's order */
  fields: string[];
  /** a send was tried: what is missing may be marked */
  tried: boolean;
  send: (e?: FormEvent) => Promise<void>;
  submit: JourneySubmit;
  // ── after sending ──
  /** the typed answers as sent (kept across a reload) */
  sent: SummaryItem[];
  /** the device code the entry carries (a page shows it so the visitor finds it again), null without one */
  code: string | null;
  another: () => void;
  /** the entries so far (the plan's list of the created entity), newest first; [] when the page lists none */
  entries: JourneyRecord[];
  /** the form in steps, null for one form */
  wizard: EntryWizard | null;
  /** the records the visitor may tick for the page's several-records field, with their names */
  choices: { key: string; items: Array<{ id: string; label: string }> } | null;
  /** stage 2: the form of the record created first */
  parent: { form: StepForm; fields: string[]; label: string } | null;
  /** stage 2: the children's list editor */
  children: EntryChildren | null;
  /** a send failed after some parts were saved: what is saved (the retry sends only the rest) */
  partial: string[];
  /** „at least one entry“ — said when a one-card send found the children's list empty */
  childError: string | null;
  /** stage 3: the booking's period — taken periods of the chosen resource, and which resources are taken
   *  in the period chosen so far */
  booking: { from: string; to: string; blocked: OccupancyRange[]; taken: (resourceId: string) => boolean } | null;
}

function holds(rec: JourneyRecord, spec: NonNullable<EntrySpec['subject']>, linkedId: string | null | undefined): boolean {
  if (spec.parentRef && linkedId && fieldRef(rec, spec.parentRef) !== linkedId) return false;
  if (spec.conditions.length === 0) return true;
  const ok = spec.conditions.map(c => {
    const v = (rec.fields as Record<string, unknown>)[c.field];
    if (typeof c.value === 'boolean') return (v === true || v === 'true' || v === 1) === c.value;
    return fieldLookup(rec, c.field)?.key === c.value;
  });
  return spec.mode === 'any' ? ok.some(Boolean) : ok.every(Boolean);
}

/** What this device sent on a page (per page slug + linked record), kept in its storage. */
interface EntrySent {
  /** the record the entry answered (the shown subject), null on a page without one */
  subject: string | null;
  /** the typed answers as sent */
  sent: SummaryItem[];
  at: string;
}

function readSent(storeKey: string): EntrySent | null {
  try {
    const raw = window.localStorage.getItem(storeKey);
    const v = raw ? (JSON.parse(raw) as Partial<EntrySent>) : null;
    if (!v || typeof v !== 'object' || !Array.isArray(v.sent)) return null;
    return { subject: typeof v.subject === 'string' ? v.subject : null, sent: v.sent as SummaryItem[], at: String(v.at ?? '') };
  } catch {
    return null;
  }
}

function writeSent(storeKey: string, value: EntrySent | null): void {
  try {
    if (value) window.localStorage.setItem(storeKey, JSON.stringify(value));
    else window.localStorage.removeItem(storeKey);
  } catch { /* private mode: the page still works, the sent state lasts until a reload */ }
}

function newestFirst(a: JourneyRecord, b: JourneyRecord): number {
  return (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || b.id.localeCompare(a.id);
}

const NO_STEPS: string[][] = [];
const NO_KEYS: string[] = [];
const NO_TAKEN: Set<string> = new Set();
// before the page's door exists: nothing to read
const NO_PORT = { list: async () => [], count: async () => null, get: async () => null } as unknown as ReadPort;

interface ChildItem { id: string; values: Record<string, unknown>; rows: SummaryItem[] }

export function usePublicEntry({ port, spec, linkedId, draftKey, steps: stepsIn = NO_STEPS, review = false }: UsePublicEntryOptions): PublicEntryView {
  const E = spec.entity as EntityKey;
  const S = spec.subject;
  const visitor = useVisitorKey();
  const subjectList = useLiveList(port, (S?.entity ?? spec.entity) as EntityKey, { enabled: Boolean(S) });
  const entryList = useLiveList(port, E, { enabled: Boolean(spec.entries) });
  const M = spec.multiRef ?? null;
  const multiList = useLiveList(port, (M?.entity ?? spec.entity) as EntityKey, { enabled: Boolean(M) });
  const choices = useMemo(() => (M ? {
    key: M.key,
    items: multiList.records.map(r => ({ id: r.id, label: (M.title ? fieldText(r, M.title) : '') || '—' })),
  } : null), [M, multiList.records]);

  // what this device sent here — the sent state holds while the page shows the record it answered
  const storeKey = `klar:entry:${draftKey}:${linkedId ?? ''}`;
  const [memory, setMemory] = useState<EntrySent | null>(() => readSent(storeKey));
  useEffect(() => { setMemory(readSent(storeKey)); }, [storeKey]);

  // gap a: a slot page reads which records are taken (only the reference of the entries, never who took them)
  const SL = spec.slot ?? null;
  const takenList = useLiveList(port, E, { enabled: Boolean(SL) });
  const taken = useMemo(
    () => (SL ? takenIdsFrom({ entity: E, field: SL.field }, takenList.records) : NO_TAKEN),
    [SL, E, takenList.records],
  );

  // the records this page may be about: the linked record's, holding the plan's filter — and on a slot
  // page not taken (the one this device took stays, so its sent state still shows it)
  const mine = memory?.subject ?? null;
  const subjects = useMemo(() => {
    if (!S) return [];
    const rows = subjectList.records.filter(r => holds(r, S, linkedId) && (!taken.has(r.id) || r.id === mine));
    return S.maxRecords === 1 ? rows.slice(0, 1) : rows;
  }, [subjectList.records, S, linkedId, taken, mine]);
  const [picked, setPicked] = useState<string | null>(null);
  const needsPick = subjects.length > 1;
  const remembered = memory !== null && (!S || (memory.subject !== null && subjects.some(r => r.id === memory.subject)));
  const subject = !S ? null
    : remembered ? subjects.find(r => r.id === memory?.subject) ?? null
      : needsPick ? subjects.find(r => r.id === picked) ?? null : subjects[0] ?? null;
  const subjectRef = useRef<JourneyRecord | null>(subject);
  subjectRef.current = subject;
  // stage 3: the taken periods of the chosen resource (the whole entity without a resource)
  const B = spec.booking ?? null;
  const occ = useOccupancy((port ?? NO_PORT) as ReadPort, E, { resource: B?.resource ? subject?.id ?? null : null });

  // ── the visitor's input ──────────────────────────────────────────────────────
  const fields = useMemo(() => spec.fields.map(f => f.key), [spec.fields]);
  const required = useMemo(() => Object.fromEntries(spec.fields.map(f => [f.key, f.required])), [spec.fields]);
  // the input steps: the design's, or — for a review or a second record without steps — all fields on one step
  const stepped = stepsIn.length > 1 || review;
  const steps = useMemo(() => (stepsIn.length > 1 ? stepsIn : stepped ? [spec.fields.map(f => f.key)] : NO_STEPS), [stepsIn, stepped, spec.fields]);
  // field → its step: the form's error summary and „Ändern“ read it, the shell's draft keeps it
  const stepOf = useMemo(
    () => (stepped ? Object.fromEntries(steps.flatMap((keys, i) => keys.map(k => [k, i + 1]))) : undefined),
    [steps, stepped],
  );
  const form = useStepForm(E, { fields, required, autoComplete: true, ...(stepOf ? { steps: stepOf } : {}) });
  // stage 2: the record created first, and the children's editor
  const P = spec.parent ?? null;
  const C = spec.children ?? null;
  const pKeys = useMemo(() => (P ? P.fields.map(f => f.key) : NO_KEYS), [P]);
  const cKeys = useMemo(() => (C ? C.fields.map(f => f.key) : NO_KEYS), [C]);
  const parentForm = useStepForm((P?.entity ?? spec.entity) as EntityKey, {
    fields: pKeys, required: Object.fromEntries((P?.fields ?? []).map(f => [f.key, f.required])), autoComplete: true });
  const childForm = useStepForm((C?.entity ?? spec.entity) as EntityKey, {
    fields: cKeys, required: Object.fromEntries((C?.fields ?? []).map(f => [f.key, f.required])) });
  const [items, setItems] = useState<ChildItem[]>([]);
  const itemsRef = useRef<ChildItem[]>(items);
  itemsRef.current = items;
  const [sendSoon, setSendSoon] = useState(false);
  const childFilled = () => cKeys.some(k => !isEmptyValue(childForm.values[k]));
  const addChild = (): boolean => {
    if (!C || !childForm.validate(cKeys)) return false;
    // snapshot BEFORE the updater (EF-41): the editor is reset right after
    const item: ChildItem = { id: newRecordKey(), values: childForm.payload(), rows: childForm.summary() };
    itemsRef.current = [...itemsRef.current, item];
    setItems(itemsRef.current);
    childForm.reset();
    return true;
  };
  const childLabel = C ? entityLabel(C.entity as EntityKey) : '';
  const childrenMissing = tx('Bitte mindestens einen Eintrag „{label}“ hinzufügen.').replace('{label}', childLabel);
  /** the children's part of a check: a filled editor counts as one more entry, at least one entry */
  const checkChildren = (): boolean | string => {
    if (!C) return true;
    if (childFilled() && !addChild()) return false;
    return itemsRef.current.length > 0 ? true : childrenMissing;
  };
  const extrasOf = (x: EntryPart): Record<string, unknown> => ({
    ...(x.keyField ? { [x.keyField]: keyRef.current } : {}),
    ...Object.fromEntries(x.deviceFields.map(k => [k, visitor])),
  });
  const [step, setStep] = useState(1);
  const keyRef = useRef<string>(newRecordKey());

  const plan: PlanStep[] = useMemo(() => [
    // the record the main one references comes FIRST (its id is linked into the main record)
    ...(P ? [{ key: 'parent', entity: P.entity as EntityKey, form: parentForm, values: () => extrasOf(P) } as PlanStep] : []),
    {
      key: 'entry',
      entity: E,
      form,
      primary: true,
      values: () => ({
        ...(spec.shownRef && subjectRef.current ? { [spec.shownRef]: subjectRef.current.id } : {}),
        ...(spec.linkRef && !spec.linkRef.preset && linkedId ? { [spec.linkRef.field]: linkedId } : {}),
        ...(spec.keyField ? { [spec.keyField]: keyRef.current } : {}),
        ...Object.fromEntries(spec.deviceFields.map(k => [k, visitor])),
      }),
      ...(P ? { link: { [P.ref]: 'parent' } } : {}),
    },
    // the children after the main record, each with its link — keyed by entry, so a retry skips the done ones
    ...(C ? items.map(it => ({
      key: `child-${it.id}`, entity: C.entity as EntityKey,
      values: () => ({ ...it.values, ...extrasOf(C) }),
      link: { [C.ref]: 'entry' },
      review: () => it.rows,
    } as PlanStep)) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [E, spec, linkedId, visitor, items]);

  const submit = useJourneySubmit(port as JourneyPort, plan, {
    draftKey,
    // read fresh at every send and resend: the shown record must still be the linked record's
    // and still hold the filter — never send for a record that changed meanwhile. A failed
    // read throws: offline is the layer's way (saved, sent when back online)
    check: async () => {
      const shown = subjectRef.current;
      if (port && B) {
        // the period must still be free when it is sent — read the taken periods again, never the page's copy
        const values = form.payload() as Record<string, unknown>;
        const from = String(values[B.from] ?? ''), to = String(values[B.to] ?? '');
        const rows = await port.list(E, { fields: [B.from, B.to, B.resource, B.statusField].filter((f): f is string => Boolean(f)) });
        const taken = occupancyFor(E, rows, { resource: B.resource ? shown?.id ?? null : null });
        if (from && to && !rangeIsFree(from, to, taken)) {
          void occ.reload();
          return tx('Dieser Zeitraum ist inzwischen belegt. Bitte wähle einen anderen.');
        }
      }
      if (port && SL && shown) {
        // the slot must still be free when it is sent — read who points at it again, never the page's copy
        const rows = await port.list(E, { fields: [SL.field] });
        if (takenIdsFrom({ entity: E, field: SL.field }, rows).has(shown.id)) {
          void takenList.reload();
          return tx('Dieser Termin ist inzwischen vergeben. Bitte wähle einen anderen.');
        }
      }
      if (!port || !S || !shown) return null;
      const now = await port.get(S.entity as EntityKey, shown.id);
      if (now && holds(now, S, linkedId)) return null;
      void subjectList.reload();
      return tx('Das ist inzwischen nicht mehr aktiv. Die Seite wurde aktualisiert.');
    },
  });

  const [tried, setTried] = useState(false);
  const handled = useRef<unknown>(null);
  useEffect(() => {
    const result = submit.result;
    if (!result || handled.current === result) return;
    handled.current = result;
    const ids = Object.values(result.records).map(r => r.id).filter(Boolean);
    for (const id of ids) rememberOwnRecord(E, id);
    if (spec.keyField) rememberSubmission(E, ids, keyRef.current, { linkedId: linkedId ?? null });
    const next: EntrySent = { subject: subjectRef.current?.id ?? null,
      sent: [...(P ? parentForm.summary() : []), ...form.summary(), ...itemsRef.current.flatMap(it => it.rows)],
      at: new Date().toISOString() };
    writeSent(storeKey, next);
    setMemory(next);
    setTried(false);
    if (spec.entries) void entryList.reload();
    if (SL) void takenList.reload();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submit.result]);

  const pickMissing = tx('Bitte wähle zuerst aus, worauf sich dein Eintrag bezieht.');
  // the input steps of the wizard: the record created first, the main record's steps, the children
  const kinds = useMemo<Array<'parent' | 'main' | 'children'>>(
    () => [...(P ? ['parent' as const] : []), ...steps.map(() => 'main' as const), ...(C ? ['children' as const] : [])],
    [P, C, steps]);
  const wizardSteps = useMemo(() => [...(P ? [pKeys] : []), ...steps, ...(C ? [cKeys] : [])], [P, C, steps, pKeys, cKeys]);
  const pickStep = P ? 2 : 1;
  // one step's check: its own fields, the pick on the first main step, the children's list on theirs
  const checkStep = (n: number): boolean | string => {
    const kind = kinds[n - 1];
    if (kind === 'parent') return parentForm.validate(pKeys);
    if (kind === 'children') return checkChildren();
    const ok = form.validate(wizardSteps[n - 1] ?? []);
    if (!ok) return false;
    if (n === pickStep && S && !subjectRef.current) { setTried(true); return pickMissing; }
    return true;
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (submit.submitting || remembered) return;
    setTried(true);
    const before = itemsRef.current.length;
    if (stepped) {
      // every step in order — the first incomplete one is shown, its error next to its input
      for (let n = 1; n <= wizardSteps.length; n++) {
        if (checkStep(n) !== true) { setStep(n); return; }
      }
    } else {
      const okParent = P ? parentForm.validate(pKeys) : true;
      const ok = form.validate();
      const kids = checkChildren();
      if (kids !== true) setChildError(typeof kids === 'string' ? kids : null);
      if (!okParent || !ok || kids !== true || (S && !subjectRef.current)) return;
    }
    setChildError(null);
    // a child taken from the editor just now is in the plan only after the next render
    if (itemsRef.current.length !== before) { setSendSoon(true); return; }
    await submit.run();
  };
  const [childError, setChildError] = useState<string | null>(null);
  useEffect(() => {
    if (!sendSoon) return;
    setSendSoon(false);
    void submit.run();
  }, [sendSoon, submit]);

  const another = useCallback(() => {
    submit.reset();
    form.reset();
    parentForm.reset();
    childForm.reset();
    itemsRef.current = [];
    setItems([]);
    keyRef.current = newRecordKey();
    handled.current = null;
    // a fresh entry: the steps' draft of the last one is never restored into it
    clearJourneyDraft(draftKey);
    writeSent(storeKey, null);
    setMemory(null);
    setTried(false);
    setStep(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submit, form, storeKey, draftKey]);

  const entries = useMemo(() => {
    const by = spec.entries;
    if (!by) return [];
    const want = by.by === 'shown' ? subject?.id ?? null : by.by === 'link' ? linkedId ?? null : null;
    const rows = by.ref && by.by !== 'none' ? entryList.records.filter(r => want !== null && fieldRef(r, by.ref as string) === want) : entryList.records;
    return [...rows].sort(newestFirst);
  }, [entryList.records, spec.entries, subject, linkedId]);

  const status: PublicEntryView['status'] =
    !port ? 'loading'
      : S && subjectList.loading && !subjectList.loaded ? 'loading'
        // a slot page never offers a record before it knows which are taken
        : SL && takenList.loading && !takenList.loaded ? 'loading'
        : S && subjectList.error && !subjectList.loaded ? 'error'
          : remembered ? 'done'
            : S && subjects.length === 0 ? 'empty' : 'form';

  return {
    status,
    reload: () => { void subjectList.reload(); void entryList.reload(); },
    spec, subjects, subject, needsPick, picked, pick: setPicked,
    form, fields, tried, send, submit,
    sent: remembered && memory ? memory.sent : [], code: spec.deviceFields.length ? visitor : null, another,
    entries,
    wizard: stepped ? { steps: wizardSteps, step, go: setStep, check: () => checkStep(step), draftKey, review, kinds, pickStep } : null,
    choices,
    parent: P ? { form: parentForm, fields: pKeys, label: entityLabel(P.entity as EntityKey) } : null,
    children: C ? {
      form: childForm, fields: cKeys, entries: items.map(it => ({ id: it.id, rows: it.rows })), count: items.length, label: childLabel,
      add: () => { const ok = addChild(); if (ok) setChildError(null); return ok; },
      remove: id => { itemsRef.current = itemsRef.current.filter(it => it.id !== id); setItems(itemsRef.current); },
      edit: id => {
        const it = itemsRef.current.find(x => x.id === id);
        if (!it) return;
        itemsRef.current = itemsRef.current.filter(x => x.id !== id);
        setItems(itemsRef.current);
        childForm.reset(it.values as never);
      },
    } : null,
    partial: submit.error && submit.doneCount > 0
      ? plan.slice(0, submit.doneCount).map(st => (st.entity ? entityLabel(st.entity) : st.key))
      : [],
    childError,
    booking: B ? {
      from: B.from, to: B.to, blocked: occ.blocked,
      taken: (resourceId: string) => {
        const f = form.values[B.from], t = form.values[B.to];
        return Boolean(f && t) && !occ.isFree(String(f), String(t), resourceId);
      },
    } : null,
  };
}
