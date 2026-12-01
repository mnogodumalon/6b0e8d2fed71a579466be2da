import { useMemo, useState } from 'react';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconCash, IconClockHour4, IconPlus, IconPresentation, IconUserCheck, IconUserOff } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { EnrichedEinsaetze, EnrichedRechnungen } from '@/types/enriched';
import { APP_IDS, LOOKUP_OPTIONS, lookupOption } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { lookupKey } from '@/lib/formatters';
import { dateFnsLocale, tx, appLabel } from '@/i18n';
import { gruss, namen, undoToast, useClock } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { HeroBanner } from '@/components/HeroBanner';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { ResourceTimeline, type ResourceEvent, type ResourceGroup } from '@/components/widgets/ResourceTimeline';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';

type ForecastRow = { rec: EnrichedRechnungen; expected: string; eur: number };
type Filter = 'all' | 'free' | 'unconfirmed';

const goFlow = (slug: string) => { window.location.hash = `#/intents/${slug}`; };

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const {
    mitarbeiter, wechselkurse, auftraege, einsaetze, rechnungen, eingefrorenePlaene,
    mitarbeiterMap, auftraegeMap, setEinsaetze,
    fetchAll,
  } = data;

  // ONE advance helper per record type — powers WorkLists, hero and the overlay footer.
  const confirmAction = (r: EnrichedEinsaetze) => {
    const go = flowActionFor('einsaetze', 'bestaetigt', r.record_id, 'true');
    return go ? { label: tx('Bestätigen'), onClick: go } : undefined;
  };
  const timesAction = (r: EnrichedEinsaetze) => {
    const go = flowActionFor('einsaetze', 'tatsaechliches_ende', r.record_id);
    return go ? { label: tx('Zeiten eintragen'), onClick: go } : undefined;
  };
  const payAction = (r: EnrichedRechnungen) => {
    const go = flowActionFor('rechnungen', 'bezahlt_am', r.record_id);
    return go ? { label: tx('Zahlung erfassen'), onClick: go } : undefined;
  };

  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type === 'einsaetze' && !top.record.fields.bestaetigt) return confirmAction(top.record);
      if (top.type === 'einsaetze' && top.record.fields.bestaetigt && !top.record.fields.tatsaechliches_ende) return timesAction(top.record);
      if (top.type === 'rechnungen' && !top.record.fields.bezahlt_am) return payAction(top.record);
      if (top.type === 'auftraege') {
        const s = lookupKey(top.record.fields.status);
        const next = s === 'anfrage' ? 'geplant' : s === 'geplant' ? 'in_arbeit' : s === 'in_arbeit' ? 'abgeschlossen' : null;
        const go = next ? flowActionFor('auftraege', 'status', top.record.record_id, next) : null;
        const label = next === 'geplant' ? tx('Einsätze planen') : next === 'in_arbeit' ? tx('Zeiten erfassen') : tx('Zahlung erfassen');
        return go ? { label, onClick: go } : undefined;
      }
      return undefined;
    },
  });
  const enrichedEinsaetze = crud.enriched.einsaetze;
  const enrichedAuftraege = crud.enriched.auftraege;
  const enrichedRechnungen = crud.enriched.rechnungen;

  const clock = useClock();
  const today = format(clock, 'yyyy-MM-dd');
  const nowKey = format(clock, "yyyy-MM-dd'T'HH:mm");
  const [filter, setFilter] = useState<Filter>('all');

  const nameOf = (id: string | null | undefined) => {
    const m = id ? mitarbeiterMap.get(id) : undefined;
    return m ? `${m.fields.vorname ?? ''} ${m.fields.nachname ?? ''}`.trim() : '';
  };

  const aktive = useMemo(() => mitarbeiter.filter(m => m.fields.aktiv !== false), [mitarbeiter]);

  // Einsätze, die noch nicht vorbei sind (ab jetzt) — Basis für Konflikte und Listen
  const upcoming = useMemo(
    () => enrichedEinsaetze.filter(e => (e.fields.geplantes_ende ?? '') >= nowKey.slice(0, 10)),
    [enrichedEinsaetze, nowKey],
  );

  // Doppelbuchung: gleicher Mitarbeiter, überlappende Zeiten
  const conflicts = useMemo(() => {
    const byPerson = new Map<string, EnrichedEinsaetze[]>();
    for (const e of upcoming) {
      const id = extractRecordId(e.fields.mitarbeiter);
      if (!id || !e.fields.geplanter_beginn || !e.fields.geplantes_ende) continue;
      byPerson.set(id, [...(byPerson.get(id) ?? []), e]);
    }
    const out: { person: string; a: EnrichedEinsaetze; b: EnrichedEinsaetze }[] = [];
    const conflicted = new Set<string>();
    byPerson.forEach((list, id) => {
      const sorted = [...list].sort((x, y) => (x.fields.geplanter_beginn ?? '').localeCompare(y.fields.geplanter_beginn ?? ''));
      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const a = sorted[i], b = sorted[j];
          if ((a.fields.geplanter_beginn ?? '') < (b.fields.geplantes_ende ?? '') && (b.fields.geplanter_beginn ?? '') < (a.fields.geplantes_ende ?? '')) {
            out.push({ person: nameOf(id), a, b });
            conflicted.add(a.record_id);
            conflicted.add(b.record_id);
          }
        }
      }
    });
    return { list: out, ids: conflicted };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upcoming, mitarbeiterMap]);

  const overdue = useMemo(
    () => enrichedRechnungen
      .filter(r => !r.fields.bezahlt_am && (r.fields.faellig_am ?? '9999') < today)
      .sort((a, b) => (a.fields.faellig_am ?? '').localeCompare(b.fields.faellig_am ?? '')),
    [enrichedRechnungen, today],
  );

  // Wer ist heute im Einsatz / frei
  const busyToday = useMemo(() => {
    const s = new Set<string>();
    for (const e of enrichedEinsaetze) {
      const id = extractRecordId(e.fields.mitarbeiter);
      if (id && (e.fields.geplanter_beginn ?? '').slice(0, 10) <= today && (e.fields.geplantes_ende ?? '').slice(0, 10) >= today) s.add(id);
    }
    return s;
  }, [enrichedEinsaetze, today]);
  const freeToday = aktive.filter(m => !busyToday.has(m.record_id));
  const unconfirmed = useMemo(
    () => upcoming.filter(e => !e.fields.bestaetigt).sort((a, b) => (a.fields.geplanter_beginn ?? '').localeCompare(b.fields.geplanter_beginn ?? '')),
    [upcoming],
  );
  const missingTimes = useMemo(
    () => enrichedEinsaetze
      .filter(e => (e.fields.geplantes_ende ?? '9999') < nowKey && !e.fields.tatsaechliches_ende)
      .sort((a, b) => (b.fields.geplantes_ende ?? '').localeCompare(a.fields.geplantes_ende ?? '')),
    [enrichedEinsaetze, nowKey],
  );

  // ---------- Einsatztafel ----------
  const visibleGroups = useMemo<ResourceGroup[]>(() => {
    let people = aktive;
    if (filter === 'free') people = freeToday;
    if (filter === 'unconfirmed') {
      const ids = new Set(unconfirmed.map(e => extractRecordId(e.fields.mitarbeiter)));
      people = aktive.filter(m => ids.has(m.record_id));
    }
    return [...people]
      .sort((a, b) => `${a.fields.nachname}${a.fields.vorname}`.localeCompare(`${b.fields.nachname}${b.fields.vorname}`))
      .map(m => ({ key: m.record_id, label: `${m.fields.vorname ?? ''} ${m.fields.nachname ?? ''}`.trim() }));
  }, [aktive, filter, freeToday, unconfirmed]);

  const events = useMemo<ResourceEvent[]>(() => {
    const keys = new Set(visibleGroups.map(g => g.key));
    return enrichedEinsaetze
      .filter(e => e.fields.geplanter_beginn && e.fields.geplantes_ende)
      .filter(e => keys.has(extractRecordId(e.fields.mitarbeiter) ?? ''))
      .filter(e => filter !== 'unconfirmed' || !e.fields.bestaetigt)
      .map(e => ({
        id: `einsatz:${e.record_id}`,
        start: e.fields.geplanter_beginn!.slice(0, 16),
        end: e.fields.geplantes_ende!.slice(0, 16),
        title: e.auftragName || tx('Einsatz'),
        subtitle: `${format(parseISO(e.fields.geplanter_beginn!), 'HH:mm')}–${format(parseISO(e.fields.geplantes_ende!), 'HH:mm')}`,
        tone: conflicts.ids.has(e.record_id) ? 'destructive' as const : e.fields.bestaetigt ? 'primary' as const : 'warning' as const,
        group: extractRecordId(e.fields.mitarbeiter) ?? '',
      }));
  }, [enrichedEinsaetze, visibleGroups, filter, conflicts]);

  // Verschieben: Regeln am Schreibweg (Mitarbeiter aktiv, keine Überschneidung, Plan nicht eingefroren)
  const rescheduleEinsatz = async (id: string, newStart: string, newEnd?: string, newGroup?: string): Promise<void | string> => {
    const rid = id.split(':')[1];
    const cur = einsaetze.find(e => e.record_id === rid);
    if (!cur) return;
    const start = newStart.slice(0, 16);
    const end = (newEnd ?? cur.fields.geplantes_ende ?? '').slice(0, 16);
    const group = newGroup ?? extractRecordId(cur.fields.mitarbeiter);
    if (!group) return;
    const person = nameOf(group);
    if (mitarbeiterMap.get(group)?.fields.aktiv === false) return tx`${person} ist nicht mehr aktiv — kein Einsatz möglich.`;
    const clash = einsaetze.find(o => o.record_id !== rid && extractRecordId(o.fields.mitarbeiter) === group
      && (o.fields.geplanter_beginn ?? '') < end && start < (o.fields.geplantes_ende ?? ''));
    if (clash) return tx`${person} ist zu dieser Zeit schon eingeplant (Doppelbuchung).`;
    const days = [start.slice(0, 10), (cur.fields.geplanter_beginn ?? '').slice(0, 10)];
    const frozen = eingefrorenePlaene.find(p => p.fields.eingefroren
      && days.some(d => d >= (p.fields.zeitraum_von ?? '9999') && d <= (p.fields.zeitraum_bis ?? '')));
    if (frozen) return tx`Der Plan „${frozen.fields.bezeichnung ?? ''}“ ist eingefroren — keine Änderung möglich.`;

    const before = { ...cur.fields };
    const patch = { geplanter_beginn: start, geplantes_ende: end, mitarbeiter: createRecordUrl(APP_IDS.MITARBEITER, group) };
    setEinsaetze(prev => prev.map(e => (e.record_id === rid ? { ...e, fields: { ...e.fields, ...patch } } : e)));
    try {
      await LivingAppsService.updateEinsaetzeEntry(rid, patch);
    } catch {
      await fetchAll();
      return tx('Speichern fehlgeschlagen.');
    }
    undoToast(tx`${person} — Einsatz verschoben`, () => {
      setEinsaetze(prev => prev.map(e => (e.record_id === rid ? { ...e, fields: before } : e)));
      void LivingAppsService.updateEinsaetzeEntry(rid, {
        geplanter_beginn: before.geplanter_beginn, geplantes_ende: before.geplantes_ende, mitarbeiter: before.mitarbeiter,
      }).catch(() => fetchAll());
    });
  };

  // ---------- Aufträge-Kanban ----------
  const columns: KanbanColumn[] = (LOOKUP_OPTIONS['auftraege']?.['status'] ?? []).map(o => ({ key: o.key, label: o.label }));
  const cards: KanbanCard[] = [...enrichedAuftraege]
    .sort((a, b) => (a.fields.beginn ?? '9999').localeCompare(b.fields.beginn ?? '9999'))
    .map(a => {
      const s = lookupKey(a.fields.status) ?? 'anfrage';
      const tone: KanbanTone = s === 'anfrage' ? 'warning' : s === 'in_arbeit' ? 'primary' : s === 'abgeschlossen' ? 'success' : 'default';
      return {
        id: `auftrag:${a.record_id}`,
        column: s,
        title: a.fields.titel ?? tx('Ohne Titel'),
        subtitle: [a.kundeName, a.fields.beginn ? formatDate(a.fields.beginn) : ''].filter(Boolean).join(' · '),
        tone,
      };
    });
  const moveAuftrag = (cardId: string, newColumn: string): string | void => {
    const rid = cardId.split(':')[1];
    const go = flowActionFor('auftraege', 'status', rid, newColumn);
    if (go) { go(); return tx('Bitte im Ablauf bestätigen.'); }
    return tx('Dieser Status wird über einen Ablauf gesetzt.');
  };

  // ---------- Geldprognose 12 Wochen ----------
  const forecastRows = useMemo<ChartRow<ForecastRow>[]>(() => {
    const rate = (key?: string) => {
      if (!key || key === 'eur') return 1;
      const rs = wechselkurse
        .filter(w => lookupKey(w.fields.waehrung) === key)
        .sort((a, b) => (b.fields.gueltig_ab ?? '').localeCompare(a.fields.gueltig_ab ?? ''));
      return rs[0]?.fields.kurs_zu_euro ?? 1;
    };
    const kundeOf = (r: EnrichedRechnungen) => extractRecordId(auftraegeMap.get(extractRecordId(r.fields.auftrag) ?? '')?.fields.kunde) ?? '';
    const delays = new Map<string, number[]>();
    for (const r of enrichedRechnungen) {
      if (!r.fields.bezahlt_am || !r.fields.faellig_am) continue;
      const k = kundeOf(r);
      delays.set(k, [...(delays.get(k) ?? []), differenceInCalendarDays(parseISO(r.fields.bezahlt_am), parseISO(r.fields.faellig_am))]);
    }
    const horizon = format(addDays(clock, 84), 'yyyy-MM-dd');
    const rows: ChartRow<ForecastRow>[] = [];
    for (const r of enrichedRechnungen) {
      if (r.fields.bezahlt_am || !r.fields.faellig_am) continue;
      const ds = delays.get(kundeOf(r)) ?? [];
      const avg = ds.length ? Math.round(ds.reduce((s, x) => s + x, 0) / ds.length) : 0;
      let expected = format(addDays(parseISO(r.fields.faellig_am), avg), 'yyyy-MM-dd');
      if (expected < today) expected = today;
      if (expected > horizon) continue;
      rows.push({ id: `rechnung:${r.record_id}`, data: { rec: r, expected, eur: (r.fields.betrag ?? 0) * rate(lookupKey(r.fields.waehrung)) } });
    }
    return rows;
  }, [enrichedRechnungen, wechselkurse, auftraegeMap, clock, today]);

  // ---------- Kopfzeile ----------
  const busyNames = aktive.filter(m => busyToday.has(m.record_id)).map(m => m.fields.vorname ?? '');
  const freeNames = freeToday.map(m => m.fields.vorname ?? '');
  const contextLine = aktive.length === 0
    ? tx('Lege zuerst Mitarbeiter an, dann kannst du Einsätze planen.')
    : busyNames.length === 0
      ? tx`Heute ist niemand eingeplant. Frei: ${namen(freeNames)}.`
      : freeNames.length === 0
        ? tx`Heute im Einsatz: ${namen(busyNames)} — niemand ist frei.`
        : tx`Heute im Einsatz: ${namen(busyNames)}. Frei: ${namen(freeNames)}.`;

  const empty = auftraege.length === 0 && einsaetze.length === 0;
  const first = conflicts.list[0];
  const firstOverdue = overdue[0];

  const hero = empty ? (
    <HeroBanner tone="warning" icon={<IconCalendarPlus size={18} />} action={{ label: tx('Ersten Auftrag anlegen'), onClick: () => goFlow('auftrag-anlegen') }}>
      {tx('Noch nichts geplant — lege deinen ersten Auftrag an und plane dann die Einsätze.')}
    </HeroBanner>
  ) : (conflicts.list.length > 0 || overdue.length > 0) ? (
    <div className="space-y-3">
      {first && (
        <HeroBanner icon={<IconAlertTriangle size={18} />} action={{ label: tx('Lösen'), onClick: () => crud.einsaetze.openEdit(first.b) }}>
          <b>{first.person}</b> {tx('ist doppelt eingeplant:')} {first.a.auftragName} {tx('und')} {first.b.auftragName} — {formatDate(first.b.fields.geplanter_beginn)}
          {conflicts.list.length > 1 ? ` (${tx`+${conflicts.list.length - 1} weitere`})` : ''}
        </HeroBanner>
      )}
      {firstOverdue && (
        <HeroBanner icon={<IconCash size={18} />} action={{
          label: tx('Zahlung erfassen'),
          onClick: payAction(firstOverdue)?.onClick ?? (() => crud.rechnungen.openDetail(firstOverdue)),
        }}>
          <b>{namen(overdue.map(r => r.auftragName || r.fields.rechnungsnummer || ''))}</b> {tx('überfällig')} — {tx('fällig war')} {formatDate(firstOverdue.fields.faellig_am)}
          {overdue.length > 1 ? ` (${countOf('rechnungen', overdue.length, appLabel('rechnungen'))})` : ''}
        </HeroBanner>
      )}
    </div>
  ) : undefined;

  const timeLabel = (e: EnrichedEinsaetze) =>
    `${formatDate(e.fields.geplanter_beginn)} ${e.fields.geplanter_beginn ? format(parseISO(e.fields.geplanter_beginn), 'HH:mm') : ''}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => goFlow('auftrag-anlegen')}><IconPlus size={16} className="shrink-0" />{tx('Neuer Auftrag')}</Button>
          <Button variant="outline" onClick={() => goFlow('einsaetze-planen')}><IconCalendarPlus size={16} className="shrink-0" />{tx('Einsätze planen')}</Button>
          <Button variant="outline" onClick={() => { window.location.hash = '#/ansicht/beamer'; }}><IconPresentation size={16} className="shrink-0" />{tx('Beamer')}</Button>
        </div>
      </div>

      <DashboardGrid
        variant="wide"
        hero={hero}
        kpis={empty ? undefined : (
          <StatStrip>
            <StatStripItem
              title={tx('Frei heute')} value={freeToday.length}
              icon={<IconUserOff size={18} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'free' ? 'all' : 'free'))} active={filter === 'free'}
            />
            <StatStripItem
              title={tx('Unbestätigt')} value={unconfirmed.length}
              icon={<IconUserCheck size={18} className="text-muted-foreground" />}
              tone={unconfirmed.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'unconfirmed' ? 'all' : 'unconfirmed'))} active={filter === 'unconfirmed'}
            />
          </StatStrip>
        )}
        primary={
          <ResourceTimeline
            axis="day"
            defaultRange="week"
            locale={dateFnsLocale()}
            groups={visibleGroups}
            events={events}
            onEventClick={ev => {
              const rec = enrichedEinsaetze.find(e => e.record_id === ev.id.split(':')[1]);
              if (rec) crud.einsaetze.openDetail(rec);
            }}
            onEventDrop={rescheduleEinsatz}
            onEmptyClick={() => goFlow('einsaetze-planen')}
            renderGroupHeader={g => (
              <div className="flex w-full min-w-0 items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{g.label}</span>
                {!busyToday.has(g.key) && (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">{tx('Frei')}</span>
                )}
              </div>
            )}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Zu bestätigen')}
              icon={<IconUserCheck size={16} />}
              items={unconfirmed.map(e => ({
                id: e.record_id,
                title: e.mitarbeiterName || e.auftragName,
                secondLine: <><span className="font-medium text-amber-600">{tx('Unbestätigt')}</span><span className="text-muted-foreground"> · {e.auftragName} · {timeLabel(e)}</span></>,
                action: confirmAction(e),
              }))}
              onItemClick={id => { const r = enrichedEinsaetze.find(x => x.record_id === id); if (r) crud.einsaetze.openDetail(r); }}
              empty={{ text: tx('Alle kommenden Einsätze sind bestätigt.'), action: { label: tx('Einsätze planen'), onClick: () => goFlow('einsaetze-planen') } }}
            />
            <WorkList
              title={tx('Zeiten fehlen')}
              icon={<IconClockHour4 size={16} />}
              items={missingTimes.map(e => ({
                id: e.record_id,
                title: e.mitarbeiterName || e.auftragName,
                secondLine: <><span className="font-medium text-destructive">{tx('Zeiten offen')}</span><span className="text-muted-foreground"> · {e.auftragName} · {timeLabel(e)}</span></>,
                action: timesAction(e),
              }))}
              onItemClick={id => { const r = enrichedEinsaetze.find(x => x.record_id === id); if (r) crud.einsaetze.openDetail(r); }}
              empty={{ text: tx('Alle vergangenen Einsätze haben tatsächliche Zeiten.') }}
            />
            <ChartWidget<ForecastRow>
              title={tx('Erwarteter Geldeingang (12 Wochen)')}
              rows={forecastRows}
              dimension={{ kind: 'time', accessor: r => r.data.expected, bucket: 'week', label: tx('Woche') }}
              measure={{ aggregate: 'sum', label: tx('Erwartet in Euro'), value: r => r.data.eur, format: 'currency' }}
              timeStart={today}
              timeEnd={format(addDays(clock, 84), 'yyyy-MM-dd')}
              footer={<>{tx('Nach durchschnittlicher Zahlungsverspätung je Kunde, Fremdwährungen in Euro.')}</>}
              interaction={{
                mode: 'drill',
                onSegmentClick: seg => {
                  const row = forecastRows.find(r => r.id === seg.rowIds[0]);
                  if (row) crud.rechnungen.openDetail(row.data.rec);
                },
              }}
            />
          </>
        }
      />

      <KanbanWidget
        cards={cards}
        columns={columns}
        defaultCollapsed={['abgeschlossen']}
        onCardClick={card => {
          const rec = enrichedAuftraege.find(a => a.record_id === card.id.split(':')[1]);
          if (rec) crud.auftraege.openDetail(rec);
        }}
        onCardMove={moveAuftrag}
        onAddCard={() => goFlow('auftrag-anlegen')}
      />

      {crud.surfaces}
    </div>
  );
}
