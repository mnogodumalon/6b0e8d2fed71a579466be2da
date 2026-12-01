import type { Auftraege, Einsaetze, Mitarbeiter, Rechnungen } from './app';

export type EnrichedMitarbeiter = Mitarbeiter & {
  teamName: string;
};

export type EnrichedAuftraege = Auftraege & {
  kundeName: string;
};

export type EnrichedEinsaetze = Einsaetze & {
  auftragName: string;
  mitarbeiterName: string;
};

export type EnrichedRechnungen = Rechnungen & {
  auftragName: string;
};
