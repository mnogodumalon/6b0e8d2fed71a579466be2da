import type { EnrichedAuftraege, EnrichedEinsaetze, EnrichedMitarbeiter, EnrichedRechnungen } from '@/types/enriched';
import type { Auftraege, Einsaetze, Kunden, Mitarbeiter, Rechnungen, Teams } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface MitarbeiterMaps {
  teamsMap: Map<string, Teams>;
}

export function enrichMitarbeiter(
  mitarbeiter: Mitarbeiter[],
  maps: MitarbeiterMaps
): EnrichedMitarbeiter[] {
  return mitarbeiter.map(r => ({
    ...r,
    teamName: resolveDisplay(r.fields.team, maps.teamsMap, 'teamname'),
  }));
}

interface AuftraegeMaps {
  kundenMap: Map<string, Kunden>;
}

export function enrichAuftraege(
  auftraege: Auftraege[],
  maps: AuftraegeMaps
): EnrichedAuftraege[] {
  return auftraege.map(r => ({
    ...r,
    kundeName: resolveDisplay(r.fields.kunde, maps.kundenMap, 'firmenname'),
  }));
}

interface EinsaetzeMaps {
  auftraegeMap: Map<string, Auftraege>;
  mitarbeiterMap: Map<string, Mitarbeiter>;
}

export function enrichEinsaetze(
  einsaetze: Einsaetze[],
  maps: EinsaetzeMaps
): EnrichedEinsaetze[] {
  return einsaetze.map(r => ({
    ...r,
    auftragName: resolveDisplay(r.fields.auftrag, maps.auftraegeMap, 'titel'),
    mitarbeiterName: resolveDisplay(r.fields.mitarbeiter, maps.mitarbeiterMap, 'vorname', 'nachname'),
  }));
}

interface RechnungenMaps {
  auftraegeMap: Map<string, Auftraege>;
}

export function enrichRechnungen(
  rechnungen: Rechnungen[],
  maps: RechnungenMaps
): EnrichedRechnungen[] {
  return rechnungen.map(r => ({
    ...r,
    auftragName: resolveDisplay(r.fields.auftrag, maps.auftraegeMap, 'titel'),
  }));
}
