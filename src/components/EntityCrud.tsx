/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'teams'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.teams.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.teams.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.teams.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.teams              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   teams: teamname, teamleiter_vorname, teamleiter_nachname, teamleiter_telefon, teamleiter_email  ·  ← mitarbeiter (list + contextual +)
 *   mitarbeiter: vorname, nachname, telefon, team, qualifikationen, sprachen, aktiv, rolle, …  ·  → teams · ← einsaetze (list + contextual +)
 *   kunden: firmenname, ansprechpartner_vorname, ansprechpartner_nachname, telefon, email, strasse, hausnummer, plz, …  ·  ← auftraege (list + contextual +)
 *   wechselkurse: waehrung, kurs_zu_euro, gueltig_ab
 *   auftraege: titel, beschreibung, kunde, beginn, ende, preis, status  ·  → kunden · ← einsaetze (list + contextual +) · ← rechnungen (list + contextual +)
 *   einsaetze: auftrag, mitarbeiter, geplanter_beginn, geplantes_ende, bestaetigt, tatsaechlicher_beginn, tatsaechliches_ende, bemerkung  ·  → auftraege · → mitarbeiter
 *   rechnungen: auftrag, rechnungsnummer, betrag, waehrung, rechnungsdatum, faellig_am, bezahlt_am, rechnung_pdf  ·  → auftraege
 *   eingefrorene_plaene: bezeichnung, zeitraum_von, zeitraum_bis, eingefroren_am, eingefroren, geplante_stunden, geplanter_umsatz, tatsaechliche_stunden, …
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Teams, Mitarbeiter, Kunden, Wechselkurse, Auftraege, Einsaetze, Rechnungen, EingefrorenePlaene } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichMitarbeiter, enrichAuftraege, enrichEinsaetze, enrichRechnungen } from '@/lib/enrich';
import type { EnrichedMitarbeiter, EnrichedAuftraege, EnrichedEinsaetze, EnrichedRechnungen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { TeamsDialog, type TeamsDialogDefaults } from '@/components/dialogs/TeamsDialog';
import { TeamsDetails } from '@/components/details/TeamsDetails';
import { MitarbeiterDialog, type MitarbeiterDialogDefaults } from '@/components/dialogs/MitarbeiterDialog';
import { MitarbeiterDetails } from '@/components/details/MitarbeiterDetails';
import { KundenDialog, type KundenDialogDefaults } from '@/components/dialogs/KundenDialog';
import { KundenDetails } from '@/components/details/KundenDetails';
import { WechselkurseDialog, type WechselkurseDialogDefaults } from '@/components/dialogs/WechselkurseDialog';
import { WechselkurseDetails } from '@/components/details/WechselkurseDetails';
import { AuftraegeDialog, type AuftraegeDialogDefaults } from '@/components/dialogs/AuftraegeDialog';
import { AuftraegeDetails } from '@/components/details/AuftraegeDetails';
import { EinsaetzeDialog, type EinsaetzeDialogDefaults } from '@/components/dialogs/EinsaetzeDialog';
import { EinsaetzeDetails } from '@/components/details/EinsaetzeDetails';
import { RechnungenDialog, type RechnungenDialogDefaults } from '@/components/dialogs/RechnungenDialog';
import { RechnungenDetails } from '@/components/details/RechnungenDetails';
import { EingefrorenePlaeneDialog, type EingefrorenePlaeneDialogDefaults } from '@/components/dialogs/EingefrorenePlaeneDialog';
import { EingefrorenePlaeneDetails } from '@/components/details/EingefrorenePlaeneDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'teams'; record: Teams }
  | { type: 'mitarbeiter'; record: EnrichedMitarbeiter }
  | { type: 'kunden'; record: Kunden }
  | { type: 'wechselkurse'; record: Wechselkurse }
  | { type: 'auftraege'; record: EnrichedAuftraege }
  | { type: 'einsaetze'; record: EnrichedEinsaetze }
  | { type: 'rechnungen'; record: EnrichedRechnungen }
  | { type: 'eingefrorenePlaene'; record: EingefrorenePlaene };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  teams: EntityCrudApi<Teams, TeamsDialogDefaults>;
  mitarbeiter: EntityCrudApi<Mitarbeiter, MitarbeiterDialogDefaults>;
  kunden: EntityCrudApi<Kunden, KundenDialogDefaults>;
  wechselkurse: EntityCrudApi<Wechselkurse, WechselkurseDialogDefaults>;
  auftraege: EntityCrudApi<Auftraege, AuftraegeDialogDefaults>;
  einsaetze: EntityCrudApi<Einsaetze, EinsaetzeDialogDefaults>;
  rechnungen: EntityCrudApi<Rechnungen, RechnungenDialogDefaults>;
  eingefrorenePlaene: EntityCrudApi<EingefrorenePlaene, EingefrorenePlaeneDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { teams: Teams[]; mitarbeiter: EnrichedMitarbeiter[]; kunden: Kunden[]; wechselkurse: Wechselkurse[]; auftraege: EnrichedAuftraege[]; einsaetze: EnrichedEinsaetze[]; rechnungen: EnrichedRechnungen[]; eingefrorenePlaene: EingefrorenePlaene[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [teamsDialog, setTeamsDialog] = useState<{ defaults?: TeamsDialogDefaults; editing?: Teams } | null>(null);
  const [mitarbeiterDialog, setMitarbeiterDialog] = useState<{ defaults?: MitarbeiterDialogDefaults; editing?: Mitarbeiter } | null>(null);
  const [kundenDialog, setKundenDialog] = useState<{ defaults?: KundenDialogDefaults; editing?: Kunden } | null>(null);
  const [wechselkurseDialog, setWechselkurseDialog] = useState<{ defaults?: WechselkurseDialogDefaults; editing?: Wechselkurse } | null>(null);
  const [auftraegeDialog, setAuftraegeDialog] = useState<{ defaults?: AuftraegeDialogDefaults; editing?: Auftraege } | null>(null);
  const [einsaetzeDialog, setEinsaetzeDialog] = useState<{ defaults?: EinsaetzeDialogDefaults; editing?: Einsaetze } | null>(null);
  const [rechnungenDialog, setRechnungenDialog] = useState<{ defaults?: RechnungenDialogDefaults; editing?: Rechnungen } | null>(null);
  const [eingefrorenePlaeneDialog, setEingefrorenePlaeneDialog] = useState<{ defaults?: EingefrorenePlaeneDialogDefaults; editing?: EingefrorenePlaene } | null>(null);
  const enrichedMitarbeiter = useMemo(() => enrichMitarbeiter(data.mitarbeiter, { teamsMap: data.teamsMap }), [data.mitarbeiter, data.teamsMap]);
  const enrichedAuftraege = useMemo(() => enrichAuftraege(data.auftraege, { kundenMap: data.kundenMap }), [data.auftraege, data.kundenMap]);
  const enrichedEinsaetze = useMemo(() => enrichEinsaetze(data.einsaetze, { auftraegeMap: data.auftraegeMap, mitarbeiterMap: data.mitarbeiterMap }), [data.einsaetze, data.auftraegeMap, data.mitarbeiterMap]);
  const enrichedRechnungen = useMemo(() => enrichRechnungen(data.rechnungen, { auftraegeMap: data.auftraegeMap }), [data.rechnungen, data.auftraegeMap]);

  function detailTeams(record: Teams, push = false) {
    const item: OverlayItem = { type: 'teams', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitTeams(fields: Teams['fields']) {
    const editing = teamsDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setTeams(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateTeam(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('teams')} — ${t('crud_updated')}`, async () => {
        data.setTeams(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateTeam(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('teams', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createTeam(fields);
      undoToast(`${appLabel('teams')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('teams', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailMitarbeiter(record: Mitarbeiter, push = false) {
    const rec = enrichedMitarbeiter.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'mitarbeiter', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitMitarbeiter(fields: Mitarbeiter['fields']) {
    const editing = mitarbeiterDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setMitarbeiter(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateMitarbeiterEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('mitarbeiter')} — ${t('crud_updated')}`, async () => {
        data.setMitarbeiter(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateMitarbeiterEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('mitarbeiter', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createMitarbeiterEntry(fields);
      undoToast(`${appLabel('mitarbeiter')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('mitarbeiter', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailKunden(record: Kunden, push = false) {
    const item: OverlayItem = { type: 'kunden', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitKunden(fields: Kunden['fields']) {
    const editing = kundenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setKunden(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateKundenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('kunden')} — ${t('crud_updated')}`, async () => {
        data.setKunden(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateKundenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('kunden', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createKundenEntry(fields);
      undoToast(`${appLabel('kunden')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('kunden', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailWechselkurse(record: Wechselkurse, push = false) {
    const item: OverlayItem = { type: 'wechselkurse', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitWechselkurse(fields: Wechselkurse['fields']) {
    const editing = wechselkurseDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setWechselkurse(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateWechselkurseEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('wechselkurse')} — ${t('crud_updated')}`, async () => {
        data.setWechselkurse(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateWechselkurseEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('wechselkurse', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createWechselkurseEntry(fields);
      undoToast(`${appLabel('wechselkurse')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('wechselkurse', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailAuftraege(record: Auftraege, push = false) {
    const rec = enrichedAuftraege.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'auftraege', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAuftraege(fields: Auftraege['fields']) {
    const editing = auftraegeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAuftraege(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAuftraegeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('auftraege')} — ${t('crud_updated')}`, async () => {
        data.setAuftraege(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAuftraegeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('auftraege', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAuftraegeEntry(fields);
      undoToast(`${appLabel('auftraege')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('auftraege', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailEinsaetze(record: Einsaetze, push = false) {
    const rec = enrichedEinsaetze.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'einsaetze', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitEinsaetze(fields: Einsaetze['fields']) {
    const editing = einsaetzeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setEinsaetze(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateEinsaetzeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('einsaetze')} — ${t('crud_updated')}`, async () => {
        data.setEinsaetze(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateEinsaetzeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('einsaetze', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createEinsaetzeEntry(fields);
      undoToast(`${appLabel('einsaetze')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('einsaetze', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailRechnungen(record: Rechnungen, push = false) {
    const rec = enrichedRechnungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'rechnungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitRechnungen(fields: Rechnungen['fields']) {
    const editing = rechnungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setRechnungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateRechnungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('rechnungen')} — ${t('crud_updated')}`, async () => {
        data.setRechnungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateRechnungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('rechnungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createRechnungenEntry(fields);
      undoToast(`${appLabel('rechnungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('rechnungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailEingefrorenePlaene(record: EingefrorenePlaene, push = false) {
    const item: OverlayItem = { type: 'eingefrorenePlaene', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitEingefrorenePlaene(fields: EingefrorenePlaene['fields']) {
    const editing = eingefrorenePlaeneDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setEingefrorenePlaene(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateEingefrorenePlaeneEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('eingefrorene_plaene')} — ${t('crud_updated')}`, async () => {
        data.setEingefrorenePlaene(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateEingefrorenePlaeneEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('eingefrorene_plaene', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createEingefrorenePlaeneEntry(fields);
      undoToast(`${appLabel('eingefrorene_plaene')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('eingefrorene_plaene', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <TeamsDialog
        open={teamsDialog !== null}
        onClose={() => setTeamsDialog(null)}
        onSubmit={submitTeams}
        defaultValues={teamsDialog?.defaults}
        recordId={teamsDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Teams']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Teams']}
      />
      <MitarbeiterDialog
        open={mitarbeiterDialog !== null}
        onClose={() => setMitarbeiterDialog(null)}
        onSubmit={submitMitarbeiter}
        defaultValues={mitarbeiterDialog?.defaults}
        recordId={mitarbeiterDialog?.editing?.record_id}
        teamsList={data.teams}
        enablePhotoScan={AI_PHOTO_SCAN['Mitarbeiter']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Mitarbeiter']}
      />
      <KundenDialog
        open={kundenDialog !== null}
        onClose={() => setKundenDialog(null)}
        onSubmit={submitKunden}
        defaultValues={kundenDialog?.defaults}
        recordId={kundenDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Kunden']}
      />
      <WechselkurseDialog
        open={wechselkurseDialog !== null}
        onClose={() => setWechselkurseDialog(null)}
        onSubmit={submitWechselkurse}
        defaultValues={wechselkurseDialog?.defaults}
        recordId={wechselkurseDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Wechselkurse']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Wechselkurse']}
      />
      <AuftraegeDialog
        open={auftraegeDialog !== null}
        onClose={() => setAuftraegeDialog(null)}
        onSubmit={submitAuftraege}
        defaultValues={auftraegeDialog?.defaults}
        recordId={auftraegeDialog?.editing?.record_id}
        kundenList={data.kunden}
        enablePhotoScan={AI_PHOTO_SCAN['Auftraege']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Auftraege']}
      />
      <EinsaetzeDialog
        open={einsaetzeDialog !== null}
        onClose={() => setEinsaetzeDialog(null)}
        onSubmit={submitEinsaetze}
        defaultValues={einsaetzeDialog?.defaults}
        recordId={einsaetzeDialog?.editing?.record_id}
        auftraegeList={data.auftraege}
        mitarbeiterList={data.mitarbeiter}
        enablePhotoScan={AI_PHOTO_SCAN['Einsaetze']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Einsaetze']}
      />
      <RechnungenDialog
        open={rechnungenDialog !== null}
        onClose={() => setRechnungenDialog(null)}
        onSubmit={submitRechnungen}
        defaultValues={rechnungenDialog?.defaults}
        recordId={rechnungenDialog?.editing?.record_id}
        auftraegeList={data.auftraege}
        enablePhotoScan={AI_PHOTO_SCAN['Rechnungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Rechnungen']}
      />
      <EingefrorenePlaeneDialog
        open={eingefrorenePlaeneDialog !== null}
        onClose={() => setEingefrorenePlaeneDialog(null)}
        onSubmit={submitEingefrorenePlaene}
        defaultValues={eingefrorenePlaeneDialog?.defaults}
        recordId={eingefrorenePlaeneDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['EingefrorenePlaene']}
        enablePhotoLocation={AI_PHOTO_LOCATION['EingefrorenePlaene']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'teams') {
            return (
              <>
                <RecordHeader title={displayNameOf('teams', top.record.fields as Record<string, unknown>) || appLabel('teams')} subtitle={undefined} />
                <TeamsDetails
                  record={top.record}
                  mitarbeiterList={data.mitarbeiter}
                  onOpenMitarbeiter={(r) => detailMitarbeiter(r, true)}
                  onAddMitarbeiter={perms.canWrite('mitarbeiter') ? () => setMitarbeiterDialog({ defaults: { team: createRecordUrl(APP_IDS.TEAMS, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'mitarbeiter') {
            return (
              <>
                <RecordHeader title={displayNameOf('mitarbeiter', top.record.fields as Record<string, unknown>) || appLabel('mitarbeiter')} subtitle={undefined} />
                <MitarbeiterDetails
                  record={top.record}
                  teamsList={data.teams}
                  onOpenTeams={(r) => detailTeams(r, true)}
                  einsaetzeList={data.einsaetze}
                  onOpenEinsaetze={(r) => detailEinsaetze(r, true)}
                  onAddEinsaetze={perms.canWrite('einsaetze') ? () => setEinsaetzeDialog({ defaults: { mitarbeiter: createRecordUrl(APP_IDS.MITARBEITER, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'kunden') {
            return (
              <>
                <RecordHeader title={displayNameOf('kunden', top.record.fields as Record<string, unknown>) || appLabel('kunden')} subtitle={undefined} />
                <KundenDetails
                  record={top.record}
                  auftraegeList={data.auftraege}
                  onOpenAuftraege={(r) => detailAuftraege(r, true)}
                  onAddAuftraege={perms.canWrite('auftraege') ? () => setAuftraegeDialog({ defaults: { kunde: createRecordUrl(APP_IDS.KUNDEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'wechselkurse') {
            return (
              <>
                <RecordHeader title={displayNameOf('wechselkurse', top.record.fields as Record<string, unknown>) || appLabel('wechselkurse')} subtitle={top.record.fields.gueltig_ab ? formatDate(top.record.fields.gueltig_ab) : undefined} />
                <WechselkurseDetails
                  record={top.record}
                />
              </>
            );
          }
          if (top.type === 'auftraege') {
            return (
              <>
                <RecordHeader title={displayNameOf('auftraege', top.record.fields as Record<string, unknown>) || appLabel('auftraege')} subtitle={top.record.fields.beginn ? formatDate(top.record.fields.beginn) : undefined} />
                <AuftraegeDetails
                  record={top.record}
                  kundenList={data.kunden}
                  onOpenKunden={(r) => detailKunden(r, true)}
                  einsaetzeList={data.einsaetze}
                  onOpenEinsaetze={(r) => detailEinsaetze(r, true)}
                  onAddEinsaetze={perms.canWrite('einsaetze') ? () => setEinsaetzeDialog({ defaults: { auftrag: createRecordUrl(APP_IDS.AUFTRAEGE, top.record.record_id) } }) : undefined}
                  rechnungenList={data.rechnungen}
                  onOpenRechnungen={(r) => detailRechnungen(r, true)}
                  onAddRechnungen={perms.canWrite('rechnungen') ? () => setRechnungenDialog({ defaults: { auftrag: createRecordUrl(APP_IDS.AUFTRAEGE, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'einsaetze') {
            return (
              <>
                <RecordHeader title={displayNameOf('einsaetze', top.record.fields as Record<string, unknown>) || appLabel('einsaetze')} subtitle={top.record.fields.geplanter_beginn ? formatDate(top.record.fields.geplanter_beginn) : undefined} />
                <EinsaetzeDetails
                  record={top.record}
                  auftraegeList={data.auftraege}
                  onOpenAuftraege={(r) => detailAuftraege(r, true)}
                  mitarbeiterList={data.mitarbeiter}
                  onOpenMitarbeiter={(r) => detailMitarbeiter(r, true)}
                />
              </>
            );
          }
          if (top.type === 'rechnungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('rechnungen', top.record.fields as Record<string, unknown>) || appLabel('rechnungen')} subtitle={top.record.fields.rechnungsdatum ? formatDate(top.record.fields.rechnungsdatum) : undefined} />
                <RechnungenDetails
                  record={top.record}
                  auftraegeList={data.auftraege}
                  onOpenAuftraege={(r) => detailAuftraege(r, true)}
                />
              </>
            );
          }
          if (top.type === 'eingefrorenePlaene') {
            return (
              <>
                <RecordHeader title={displayNameOf('eingefrorene_plaene', top.record.fields as Record<string, unknown>) || appLabel('eingefrorene_plaene')} subtitle={top.record.fields.zeitraum_von ? formatDate(top.record.fields.zeitraum_von) : undefined} />
                <EingefrorenePlaeneDetails
                  record={top.record}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'teams') return perms.canWrite('teams');
          if (top.type === 'mitarbeiter') return perms.canWrite('mitarbeiter');
          if (top.type === 'kunden') return perms.canWrite('kunden');
          if (top.type === 'wechselkurse') return perms.canWrite('wechselkurse');
          if (top.type === 'auftraege') return perms.canWrite('auftraege');
          if (top.type === 'einsaetze') return perms.canWrite('einsaetze');
          if (top.type === 'rechnungen') return perms.canWrite('rechnungen');
          if (top.type === 'eingefrorenePlaene') return perms.canWrite('eingefrorene_plaene');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'teams') setTeamsDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'mitarbeiter') setMitarbeiterDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'kunden') setKundenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'wechselkurse') setWechselkurseDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'auftraege') setAuftraegeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'einsaetze') setEinsaetzeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'rechnungen') setRechnungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'eingefrorenePlaene') setEingefrorenePlaeneDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    teams: {
      openCreate: (defaults?: TeamsDialogDefaults) => (perms.canWrite('teams') ? setTeamsDialog({ defaults }) : refuse()),
      openEdit: (record: Teams) => (perms.canWrite('teams') ? setTeamsDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Teams) => detailTeams(record, false),
      canWrite: perms.canWrite('teams'),
    },
    mitarbeiter: {
      openCreate: (defaults?: MitarbeiterDialogDefaults) => (perms.canWrite('mitarbeiter') ? setMitarbeiterDialog({ defaults }) : refuse()),
      openEdit: (record: Mitarbeiter) => (perms.canWrite('mitarbeiter') ? setMitarbeiterDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Mitarbeiter) => detailMitarbeiter(record, false),
      canWrite: perms.canWrite('mitarbeiter'),
    },
    kunden: {
      openCreate: (defaults?: KundenDialogDefaults) => (perms.canWrite('kunden') ? setKundenDialog({ defaults }) : refuse()),
      openEdit: (record: Kunden) => (perms.canWrite('kunden') ? setKundenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Kunden) => detailKunden(record, false),
      canWrite: perms.canWrite('kunden'),
    },
    wechselkurse: {
      openCreate: (defaults?: WechselkurseDialogDefaults) => (perms.canWrite('wechselkurse') ? setWechselkurseDialog({ defaults }) : refuse()),
      openEdit: (record: Wechselkurse) => (perms.canWrite('wechselkurse') ? setWechselkurseDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Wechselkurse) => detailWechselkurse(record, false),
      canWrite: perms.canWrite('wechselkurse'),
    },
    auftraege: {
      openCreate: (defaults?: AuftraegeDialogDefaults) => (perms.canWrite('auftraege') ? setAuftraegeDialog({ defaults }) : refuse()),
      openEdit: (record: Auftraege) => (perms.canWrite('auftraege') ? setAuftraegeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Auftraege) => detailAuftraege(record, false),
      canWrite: perms.canWrite('auftraege'),
    },
    einsaetze: {
      openCreate: (defaults?: EinsaetzeDialogDefaults) => (perms.canWrite('einsaetze') ? setEinsaetzeDialog({ defaults }) : refuse()),
      openEdit: (record: Einsaetze) => (perms.canWrite('einsaetze') ? setEinsaetzeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Einsaetze) => detailEinsaetze(record, false),
      canWrite: perms.canWrite('einsaetze'),
    },
    rechnungen: {
      openCreate: (defaults?: RechnungenDialogDefaults) => (perms.canWrite('rechnungen') ? setRechnungenDialog({ defaults }) : refuse()),
      openEdit: (record: Rechnungen) => (perms.canWrite('rechnungen') ? setRechnungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Rechnungen) => detailRechnungen(record, false),
      canWrite: perms.canWrite('rechnungen'),
    },
    eingefrorenePlaene: {
      openCreate: (defaults?: EingefrorenePlaeneDialogDefaults) => (perms.canWrite('eingefrorene_plaene') ? setEingefrorenePlaeneDialog({ defaults }) : refuse()),
      openEdit: (record: EingefrorenePlaene) => (perms.canWrite('eingefrorene_plaene') ? setEingefrorenePlaeneDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: EingefrorenePlaene) => detailEingefrorenePlaene(record, false),
      canWrite: perms.canWrite('eingefrorene_plaene'),
    },
    enriched: { teams: data.teams, mitarbeiter: enrichedMitarbeiter, kunden: data.kunden, wechselkurse: data.wechselkurse, auftraege: enrichedAuftraege, einsaetze: enrichedEinsaetze, rechnungen: enrichedRechnungen, eingefrorenePlaene: data.eingefrorenePlaene },
  };
}
