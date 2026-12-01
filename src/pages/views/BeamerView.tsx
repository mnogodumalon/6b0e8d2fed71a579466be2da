/**
 * src/pages/views/BeamerView.tsx — Beamer-Ansicht für die Morgenbesprechung (#/ansicht/beamer).
 * Zeigt je aktivem Mitarbeiter die Einsätze von heute und der nächsten 7 Tage, „Frei“, Warnungen
 * bei Doppelbuchung und überfälligen Rechnungen. Nur zum Anschauen; live über useLiveRecords.
 */
import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx, dateFnsLocale } from '@/i18n';
import { countOf } from '@/config/plan';
import { extractRecordId } from '@/services/livingAppsService';
import { formatCurrency } from '@/lib/formatters';
import { useClock } from '@/lib/polish';

const BIG = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
const HEAD = { fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' } as const;
const MID = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;

export default function BeamerView() {
  const einsaetze = useLiveRecords('einsaetze', { intervalMs: 30000, query: { filter: "r.v_geplanter_beginn <= now() + days(7) and r.v_geplantes_ende >= now()" } });
  const mitarbeiter = useLiveRecords('mitarbeiter', { intervalMs: 30000, query: { filter: "r.v_aktiv == True" } });
  const rechnungen = useLiveRecords('rechnungen', { intervalMs: 30000, query: { filter: "r.v_faellig_am < today() and r.v_bezahlt_am is None" } });
  const clock = useClock();

  // Auftragstitel kommen nicht aus den gefilterten Reads — die Einsätze tragen nur die URL; wir zeigen die Zeit und die ID-freie Zeile.
  const auftraege = useLiveRecords('auftraege', { intervalMs: 30000 });
  const titel = useMemo(() => new Map(auftraege.records.map(a => [a.record_id, a.fields.titel ?? ''])), [auftraege.records]);

  const rows = useMemo(() => {
    const byPerson = new Map<string, typeof einsaetze.records>();
    for (const e of einsaetze.records) {
      const id = extractRecordId(e.fields.mitarbeiter);
      if (id) byPerson.set(id, [...(byPerson.get(id) ?? []), e]);
    }
    return [...mitarbeiter.records]
      .sort((a, b) => `${a.fields.nachname}${a.fields.vorname}`.localeCompare(`${b.fields.nachname}${b.fields.vorname}`))
      .map(m => ({
        m,
        name: `${m.fields.vorname ?? ''} ${m.fields.nachname ?? ''}`.trim(),
        list: (byPerson.get(m.record_id) ?? []).sort((a, b) => (a.fields.geplanter_beginn ?? '').localeCompare(b.fields.geplanter_beginn ?? '')),
      }));
  }, [einsaetze.records, mitarbeiter.records]);

  const doppelt = useMemo(() => {
    const out: string[] = [];
    for (const r of rows) {
      let hit = false;
      for (let i = 0; i < r.list.length && !hit; i++) {
        for (let j = i + 1; j < r.list.length; j++) {
          const a = r.list[i].fields, b = r.list[j].fields;
          if ((a.geplanter_beginn ?? '') < (b.geplantes_ende ?? '') && (b.geplanter_beginn ?? '') < (a.geplantes_ende ?? '')) { hit = true; break; }
        }
      }
      if (hit) out.push(r.name);
    }
    return out;
  }, [rows]);

  const fmt = (s?: string) => (s ? format(parseISO(s), 'EE dd.MM. HH:mm', { locale: dateFnsLocale() }) : '');
  const failed = (x: { error?: unknown; records: unknown[] }) => !!x.error && x.records.length === 0;
  const live = !einsaetze.stale && !mitarbeiter.stale && !rechnungen.stale;

  return (
    <main className="min-h-dvh bg-background p-8 text-foreground">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-semibold" style={HEAD}>{tx('Einsatztafel')} · {format(clock, 'EEEE, dd.MM.yyyy', { locale: dateFnsLocale() })}</h1>
        <p className="flex items-center gap-4" style={MID}>
          {live && <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-700">● {tx('Live')}</span>}
          <span className="text-muted-foreground">{countOf('einsaetze', einsaetze.records.length, tx('Einsätze'))}</span>
        </p>
      </header>

      {(einsaetze.error || mitarbeiter.error || rechnungen.error) && failed(einsaetze) && (
        <p role="alert" data-live-error className="mt-4 text-destructive" style={BIG}>
          {einsaetze.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}
      {failed(mitarbeiter) && (
        <p role="alert" data-live-error className="mt-4 text-destructive" style={BIG}>
          {mitarbeiter.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}
      {failed(auftraege) && (
        <p role="alert" data-live-error className="mt-4 text-destructive" style={BIG}>
          {auftraege.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}
      {failed(rechnungen) && (
        <p role="alert" data-live-error className="mt-4 text-destructive" style={BIG}>
          {rechnungen.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}

      {doppelt.length > 0 && (
        <p className="mt-6 rounded-2xl bg-destructive/10 p-4 font-semibold text-destructive" style={BIG}>
          {tx('Doppelbuchung:')} {doppelt.join(', ')}
        </p>
      )}
      {rechnungen.records.length > 0 && (
        <p className="mt-4 rounded-2xl bg-destructive/10 p-4 font-semibold text-destructive" style={BIG}>
          {tx('Überfällige Rechnungen:')} {rechnungen.records.map(r => `${r.fields.rechnungsnummer ?? ''} ${formatCurrency(r.fields.betrag)}`.trim()).join(' · ')}
        </p>
      )}

      {einsaetze.records.length === 0 && (
        <p className="mt-8 text-muted-foreground" style={BIG}>{tx('Keine Einsätze geplant')}</p>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(r => (
          <section key={r.m.record_id} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold" style={BIG}>{r.name}</h2>
            {r.list.length === 0 ? (
              <p className="mt-2 font-semibold text-emerald-700" style={MID}>{tx('Frei')}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {r.list.map(e => (
                  <li key={e.record_id} style={MID}>
                    <span className="font-medium">{fmt(e.fields.geplanter_beginn)}–{e.fields.geplantes_ende ? format(parseISO(e.fields.geplantes_ende), 'HH:mm') : ''}</span>
                    {' · '}{titel.get(extractRecordId(e.fields.auftrag) ?? '') ?? ''}
                    {!e.fields.bestaetigt && <span className="ml-2 font-semibold text-amber-600">{tx('unbestätigt')}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
