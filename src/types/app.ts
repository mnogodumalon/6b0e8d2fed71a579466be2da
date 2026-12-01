import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Teams {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    teamname?: string;
    teamleiter_vorname?: string;
    teamleiter_nachname?: string;
    teamleiter_telefon?: string;
    teamleiter_email?: string;
  };
}

export interface Mitarbeiter {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    telefon?: string;
    team?: RecordUrl; // applookup -> URL zu 'Teams' Record
    qualifikationen?: LookupValue[];
    sprachen?: LookupValue[];
    aktiv?: boolean;
    rolle?: LookupValue;
    oberflaechensprache?: LookupValue;
    stundensatz?: number;
  };
}

export interface Kunden {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    firmenname?: string;
    ansprechpartner_vorname?: string;
    ansprechpartner_nachname?: string;
    telefon?: string;
    email?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
    waehrung?: LookupValue;
    zahlungsziel_tage?: number;
  };
}

export interface Wechselkurse {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    waehrung?: LookupValue;
    kurs_zu_euro?: number;
    gueltig_ab?: string; // Format: YYYY-MM-DD oder ISO String
  };
}

export interface Auftraege {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    beschreibung?: string;
    kunde?: RecordUrl; // applookup -> URL zu 'Kunden' Record
    beginn?: string; // Format: YYYY-MM-DD oder ISO String
    ende?: string; // Format: YYYY-MM-DD oder ISO String
    preis?: number;
    status?: LookupValue;
  };
}

export interface Einsaetze {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    auftrag?: RecordUrl; // applookup -> URL zu 'Auftraege' Record
    mitarbeiter?: RecordUrl; // applookup -> URL zu 'Mitarbeiter' Record
    geplanter_beginn?: string; // Format: YYYY-MM-DD oder ISO String
    geplantes_ende?: string; // Format: YYYY-MM-DD oder ISO String
    bestaetigt?: boolean;
    tatsaechlicher_beginn?: string; // Format: YYYY-MM-DD oder ISO String
    tatsaechliches_ende?: string; // Format: YYYY-MM-DD oder ISO String
    bemerkung?: string;
  };
}

export interface Rechnungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    auftrag?: RecordUrl; // applookup -> URL zu 'Auftraege' Record
    rechnungsnummer?: string;
    betrag?: number;
    waehrung?: LookupValue;
    rechnungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    faellig_am?: string; // Format: YYYY-MM-DD oder ISO String
    bezahlt_am?: string; // Format: YYYY-MM-DD oder ISO String
    rechnung_pdf?: string;
  };
}

export interface EingefrorenePlaene {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    zeitraum_von?: string; // Format: YYYY-MM-DD oder ISO String
    zeitraum_bis?: string; // Format: YYYY-MM-DD oder ISO String
    eingefroren_am?: string; // Format: YYYY-MM-DD oder ISO String
    eingefroren?: boolean;
    geplante_stunden?: number;
    geplanter_umsatz?: number;
    tatsaechliche_stunden?: number;
    tatsaechlicher_umsatz?: number;
    bericht_pdf?: string;
  };
}

export const APP_IDS = {
  TEAMS: '6b0e8cfb67888ad4cbbef311',
  MITARBEITER: '6b0e8d0204764ffa6a58e635',
  KUNDEN: '6b0e8d03b5598450105e78ba',
  WECHSELKURSE: '6b0e8d035a9754903ade8867',
  AUFTRAEGE: '6b0e8d044056bf32a650388a',
  EINSAETZE: '6b0e8d059f550f677bc8a84e',
  RECHNUNGEN: '6b0e8d054ff09b53c57568fb',
  EINGEFRORENE_PLAENE: '6b0e8d06f634e01485d77864',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'mitarbeiter': {
    qualifikationen: [{ key: "wartung", get label() { return lookupLabel('mitarbeiter', 'qualifikationen', "wartung") ?? "Wartung"; } }, { key: "reparatur", get label() { return lookupLabel('mitarbeiter', 'qualifikationen', "reparatur") ?? "Reparatur"; } }, { key: "reinigung", get label() { return lookupLabel('mitarbeiter', 'qualifikationen', "reinigung") ?? "Reinigung"; } }],
    sprachen: [{ key: "deutsch", get label() { return lookupLabel('mitarbeiter', 'sprachen', "deutsch") ?? "Deutsch"; } }, { key: "englisch", get label() { return lookupLabel('mitarbeiter', 'sprachen', "englisch") ?? "Englisch"; } }],
    rolle: [{ key: "mitarbeiter", get label() { return lookupLabel('mitarbeiter', 'rolle', "mitarbeiter") ?? "Mitarbeiter"; } }, { key: "planer", get label() { return lookupLabel('mitarbeiter', 'rolle', "planer") ?? "Planer"; } }, { key: "teamleiter", get label() { return lookupLabel('mitarbeiter', 'rolle', "teamleiter") ?? "Teamleiter"; } }, { key: "geschaeftsfuehrung", get label() { return lookupLabel('mitarbeiter', 'rolle', "geschaeftsfuehrung") ?? "Geschäftsführung"; } }, { key: "buchhaltung", get label() { return lookupLabel('mitarbeiter', 'rolle', "buchhaltung") ?? "Buchhaltung"; } }, { key: "admin", get label() { return lookupLabel('mitarbeiter', 'rolle', "admin") ?? "Admin"; } }],
    oberflaechensprache: [{ key: "de", get label() { return lookupLabel('mitarbeiter', 'oberflaechensprache', "de") ?? "Deutsch"; } }, { key: "en", get label() { return lookupLabel('mitarbeiter', 'oberflaechensprache', "en") ?? "Englisch"; } }],
  },
  'kunden': {
    waehrung: [{ key: "eur", get label() { return lookupLabel('kunden', 'waehrung', "eur") ?? "Euro"; } }, { key: "chf", get label() { return lookupLabel('kunden', 'waehrung', "chf") ?? "Schweizer Franken"; } }, { key: "pln", get label() { return lookupLabel('kunden', 'waehrung', "pln") ?? "Zloty"; } }],
  },
  'wechselkurse': {
    waehrung: [{ key: "chf", get label() { return lookupLabel('wechselkurse', 'waehrung', "chf") ?? "Schweizer Franken"; } }, { key: "pln", get label() { return lookupLabel('wechselkurse', 'waehrung', "pln") ?? "Zloty"; } }],
  },
  'auftraege': {
    status: [{ key: "anfrage", get label() { return lookupLabel('auftraege', 'status', "anfrage") ?? "Anfrage"; } }, { key: "geplant", get label() { return lookupLabel('auftraege', 'status', "geplant") ?? "Geplant"; } }, { key: "in_arbeit", get label() { return lookupLabel('auftraege', 'status', "in_arbeit") ?? "In Arbeit"; } }, { key: "abgeschlossen", get label() { return lookupLabel('auftraege', 'status', "abgeschlossen") ?? "Abgeschlossen"; } }],
  },
  'rechnungen': {
    waehrung: [{ key: "eur", get label() { return lookupLabel('rechnungen', 'waehrung', "eur") ?? "Euro"; } }, { key: "chf", get label() { return lookupLabel('rechnungen', 'waehrung', "chf") ?? "Schweizer Franken"; } }, { key: "pln", get label() { return lookupLabel('rechnungen', 'waehrung', "pln") ?? "Zloty"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'teams': {
    'teamname': 'string/text',
    'teamleiter_vorname': 'string/text',
    'teamleiter_nachname': 'string/text',
    'teamleiter_telefon': 'string/tel',
    'teamleiter_email': 'string/email',
  },
  'mitarbeiter': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'telefon': 'string/tel',
    'team': 'applookup/select',
    'qualifikationen': 'multiplelookup/checkbox',
    'sprachen': 'multiplelookup/checkbox',
    'aktiv': 'bool',
    'rolle': 'lookup/select',
    'oberflaechensprache': 'lookup/radio',
    'stundensatz': 'number',
  },
  'kunden': {
    'firmenname': 'string/text',
    'ansprechpartner_vorname': 'string/text',
    'ansprechpartner_nachname': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
    'waehrung': 'lookup/radio',
    'zahlungsziel_tage': 'number',
  },
  'wechselkurse': {
    'waehrung': 'lookup/select',
    'kurs_zu_euro': 'number',
    'gueltig_ab': 'date/date',
  },
  'auftraege': {
    'titel': 'string/text',
    'beschreibung': 'string/textarea',
    'kunde': 'applookup/select',
    'beginn': 'date/date',
    'ende': 'date/date',
    'preis': 'number',
    'status': 'lookup/select',
  },
  'einsaetze': {
    'auftrag': 'applookup/select',
    'mitarbeiter': 'applookup/select',
    'geplanter_beginn': 'date/datetimeminute',
    'geplantes_ende': 'date/datetimeminute',
    'bestaetigt': 'bool',
    'tatsaechlicher_beginn': 'date/datetimeminute',
    'tatsaechliches_ende': 'date/datetimeminute',
    'bemerkung': 'string/textarea',
  },
  'rechnungen': {
    'auftrag': 'applookup/select',
    'rechnungsnummer': 'string/text',
    'betrag': 'number',
    'waehrung': 'lookup/radio',
    'rechnungsdatum': 'date/date',
    'faellig_am': 'date/date',
    'bezahlt_am': 'date/date',
    'rechnung_pdf': 'file',
  },
  'eingefrorene_plaene': {
    'bezeichnung': 'string/text',
    'zeitraum_von': 'date/date',
    'zeitraum_bis': 'date/date',
    'eingefroren_am': 'date/datetimeminute',
    'eingefroren': 'bool',
    'geplante_stunden': 'number',
    'geplanter_umsatz': 'number',
    'tatsaechliche_stunden': 'number',
    'tatsaechlicher_umsatz': 'number',
    'bericht_pdf': 'file',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateTeams = StripLookup<Teams['fields']>;
export type CreateMitarbeiter = StripLookup<Mitarbeiter['fields']>;
export type CreateKunden = StripLookup<Kunden['fields']>;
export type CreateWechselkurse = StripLookup<Wechselkurse['fields']>;
export type CreateAuftraege = StripLookup<Auftraege['fields']>;
export type CreateEinsaetze = StripLookup<Einsaetze['fields']>;
export type CreateRechnungen = StripLookup<Rechnungen['fields']>;
export type CreateEingefrorenePlaene = StripLookup<EingefrorenePlaene['fields']>;