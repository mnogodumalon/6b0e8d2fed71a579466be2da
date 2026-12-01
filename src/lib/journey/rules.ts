/**
 * Field rules — GENERATED from the app metadata. Do not edit.
 *
 * The mechanical truth about every field: what kind it is, whether the
 * platform's base view marks it required, which lookup keys exist, where an
 * applookup points, what the label is. `useStepForm` validates against these
 * rules and phrases its messages with the real labels; `toWirePayload` uses
 * them to shape the create payload; `SHAPES` tells a page which input FORM
 * fits the data (a date pair wants a calendar, not two fields) — it is a
 * signal, not a gate.
 */
import { appLabel, fieldLabel, lookupLabel } from '@/i18n';
import { formatDate, formatDateTime } from '@/lib/formatters';
import { policyLabel } from './policy';
import { LOOKUP_OPTIONS } from '@/types/app';

export type EntityKey = 'teams' | 'mitarbeiter' | 'kunden' | 'wechselkurse' | 'auftraege' | 'einsaetze' | 'rechnungen' | 'eingefrorene_plaene';

/** The text fields of each entity — what a search may run over (generated;
 *  `never` for an entity without text of its own, e.g. a link table). */
export interface StringFields {
  "teams": "teamname" | "teamleiter_vorname" | "teamleiter_nachname" | "teamleiter_telefon" | "teamleiter_email";
  "mitarbeiter": "vorname" | "nachname" | "telefon";
  "kunden": "firmenname" | "ansprechpartner_vorname" | "ansprechpartner_nachname" | "telefon" | "email" | "strasse" | "hausnummer" | "plz" | "ort";
  "wechselkurse": never;
  "auftraege": "titel" | "beschreibung";
  "einsaetze": "bemerkung";
  "rechnungen": "rechnungsnummer";
  "eingefrorene_plaene": "bezeichnung";
}
export type StringFieldKey<E extends EntityKey> = E extends keyof StringFields ? StringFields[E] : never;

/** The applookup fields of each entity (generated). A pick stored through
 *  `form.set` on one of these must carry its display name — at compile time
 *  (`StepForm.set`), because the review would otherwise show the id. */
export interface RecordFields {
  "teams": never;
  "mitarbeiter": "team";
  "kunden": never;
  "wechselkurse": never;
  "auftraege": "kunde";
  "einsaetze": "auftrag" | "mitarbeiter";
  "rechnungen": "auftrag";
  "eingefrorene_plaene": never;
}
export type RecordFieldKey<E extends EntityKey> = E extends keyof RecordFields ? RecordFields[E] : never;

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'bool'
  | 'date'
  | 'datetime'
  | 'lookup'
  | 'multilookup'
  | 'record'
  | 'multirecord'
  | 'file'
  | 'geo';

export interface FieldRule {
  key: string;
  fulltype: string;
  kind: FieldKind;
  /** From the app's base view. A public page may override this per field. */
  required: boolean;
  /** Build-time label — `labelOf()` prefers the runtime i18n bundle. */
  label: string;
  /** Whether a journey may write it as a value. `file` is false: a file is UPLOADED
   *  (`form.file(key)` → FileField; the chosen file travels in the create as a data URL). */
  writable: boolean;
  maxLength?: number;
  /** lookup / multilookup: the ONLY valid write values. */
  options?: string[];
  /** record / multirecord: the target app (always) and its entity key (when inside this appgroup). */
  targetAppId?: string;
  targetEntity?: EntityKey;
  format?: 'currency';
  /** HTML autocomplete token derived from the field name (given-name, email, tel, …). */
  autoComplete?: string;
}

export interface EntityInfo {
  key: EntityKey;
  appId: string;
  label: string;
  /** PascalCase plural — `get<pascal>()` on the service. */
  pascal: string;
  /** The single-record suffix — `create<single>()` on the service. */
  single: string;
}

/** Input-form signals per entity: which data shape each field (pair) has.
 *  `range`  — two date fields that form a stay/period → AvailabilityRangePicker
 *  `choice` — a lookup with few options → ChoiceGroup pills instead of a select
 *  `record` — an applookup → EntitySelectStep with search, never a raw id field
 *  `stock`  — a quantity that has a stock/capacity counterpart → show it, warn on overshoot */
export type Shape =
  | { kind: 'range'; from: string; to: string }
  | { kind: 'choice'; field: string; count: number }
  | { kind: 'record'; field: string; targetEntity?: EntityKey }
  | { kind: 'stock'; field: string };

export const ENTITIES: Record<EntityKey, EntityInfo> = {
  "teams": {
    "key": "teams",
    "appId": "6b0e8cfb67888ad4cbbef311",
    "label": "Teams",
    "pascal": "Teams",
    "single": "Team"
  },
  "mitarbeiter": {
    "key": "mitarbeiter",
    "appId": "6b0e8d0204764ffa6a58e635",
    "label": "Mitarbeiter",
    "pascal": "Mitarbeiter",
    "single": "MitarbeiterEntry"
  },
  "kunden": {
    "key": "kunden",
    "appId": "6b0e8d03b5598450105e78ba",
    "label": "Kunden",
    "pascal": "Kunden",
    "single": "KundenEntry"
  },
  "wechselkurse": {
    "key": "wechselkurse",
    "appId": "6b0e8d035a9754903ade8867",
    "label": "Wechselkurse",
    "pascal": "Wechselkurse",
    "single": "WechselkurseEntry"
  },
  "auftraege": {
    "key": "auftraege",
    "appId": "6b0e8d044056bf32a650388a",
    "label": "Aufträge",
    "pascal": "Auftraege",
    "single": "AuftraegeEntry"
  },
  "einsaetze": {
    "key": "einsaetze",
    "appId": "6b0e8d059f550f677bc8a84e",
    "label": "Einsätze",
    "pascal": "Einsaetze",
    "single": "EinsaetzeEntry"
  },
  "rechnungen": {
    "key": "rechnungen",
    "appId": "6b0e8d054ff09b53c57568fb",
    "label": "Rechnungen",
    "pascal": "Rechnungen",
    "single": "RechnungenEntry"
  },
  "eingefrorene_plaene": {
    "key": "eingefrorene_plaene",
    "appId": "6b0e8d06f634e01485d77864",
    "label": "Eingefrorene Pläne",
    "pascal": "EingefrorenePlaene",
    "single": "EingefrorenePlaeneEntry"
  }
};

export const FIELD_RULES: Record<EntityKey, Record<string, FieldRule>> = {
  "teams": {
    "teamname": {
      "key": "teamname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Teamname",
      "writable": true,
      "maxLength": 4000
    },
    "teamleiter_vorname": {
      "key": "teamleiter_vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Vorname Teamleiter",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "teamleiter_nachname": {
      "key": "teamleiter_nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Nachname Teamleiter",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "teamleiter_telefon": {
      "key": "teamleiter_telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": false,
      "label": "Telefon Teamleiter",
      "writable": true,
      "autoComplete": "tel"
    },
    "teamleiter_email": {
      "key": "teamleiter_email",
      "fulltype": "string/email",
      "kind": "email",
      "required": false,
      "label": "E-Mail Teamleiter",
      "writable": true,
      "autoComplete": "email"
    }
  },
  "mitarbeiter": {
    "vorname": {
      "key": "vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Vorname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "nachname": {
      "key": "nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Nachname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "telefon": {
      "key": "telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": false,
      "label": "Telefon",
      "writable": true,
      "autoComplete": "tel"
    },
    "team": {
      "key": "team",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": false,
      "label": "Team",
      "writable": true,
      "targetAppId": "6b0e8cfb67888ad4cbbef311",
      "targetEntity": "teams"
    },
    "qualifikationen": {
      "key": "qualifikationen",
      "fulltype": "multiplelookup/checkbox",
      "kind": "multilookup",
      "required": false,
      "label": "Qualifikationen",
      "writable": true,
      "options": [
        "wartung",
        "reparatur",
        "reinigung"
      ]
    },
    "sprachen": {
      "key": "sprachen",
      "fulltype": "multiplelookup/checkbox",
      "kind": "multilookup",
      "required": false,
      "label": "Sprachen",
      "writable": true,
      "options": [
        "deutsch",
        "englisch"
      ]
    },
    "aktiv": {
      "key": "aktiv",
      "fulltype": "bool",
      "kind": "bool",
      "required": false,
      "label": "Aktuell aktiv",
      "writable": true
    },
    "rolle": {
      "key": "rolle",
      "fulltype": "lookup/select",
      "kind": "lookup",
      "required": true,
      "label": "Rolle",
      "writable": true,
      "options": [
        "mitarbeiter",
        "planer",
        "teamleiter",
        "geschaeftsfuehrung",
        "buchhaltung",
        "admin"
      ]
    },
    "oberflaechensprache": {
      "key": "oberflaechensprache",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": false,
      "label": "Sprache der Oberfläche",
      "writable": true,
      "options": [
        "de",
        "en"
      ]
    },
    "stundensatz": {
      "key": "stundensatz",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Interner Stundensatz (nur Geschäftsführung und Buchhaltung)",
      "writable": true
    }
  },
  "kunden": {
    "firmenname": {
      "key": "firmenname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Firmenname",
      "writable": true,
      "maxLength": 4000
    },
    "ansprechpartner_vorname": {
      "key": "ansprechpartner_vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Vorname Ansprechpartner",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "ansprechpartner_nachname": {
      "key": "ansprechpartner_nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Nachname Ansprechpartner",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "telefon": {
      "key": "telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": false,
      "label": "Telefon",
      "writable": true,
      "autoComplete": "tel"
    },
    "email": {
      "key": "email",
      "fulltype": "string/email",
      "kind": "email",
      "required": false,
      "label": "E-Mail",
      "writable": true,
      "autoComplete": "email"
    },
    "strasse": {
      "key": "strasse",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Straße",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-line1"
    },
    "hausnummer": {
      "key": "hausnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Hausnummer",
      "writable": true,
      "maxLength": 4000
    },
    "plz": {
      "key": "plz",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Postleitzahl",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "postal-code"
    },
    "ort": {
      "key": "ort",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Ort",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-level2"
    },
    "waehrung": {
      "key": "waehrung",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Abrechnungswährung",
      "writable": true,
      "options": [
        "eur",
        "chf",
        "pln"
      ]
    },
    "zahlungsziel_tage": {
      "key": "zahlungsziel_tage",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Zahlungsziel in Tagen",
      "writable": true
    }
  },
  "wechselkurse": {
    "waehrung": {
      "key": "waehrung",
      "fulltype": "lookup/select",
      "kind": "lookup",
      "required": true,
      "label": "Währung",
      "writable": true,
      "options": [
        "chf",
        "pln"
      ]
    },
    "kurs_zu_euro": {
      "key": "kurs_zu_euro",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Kurs zu Euro (1 Einheit in Euro)",
      "writable": true,
      "format": "currency"
    },
    "gueltig_ab": {
      "key": "gueltig_ab",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Gültig ab",
      "writable": true
    }
  },
  "auftraege": {
    "titel": {
      "key": "titel",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Titel",
      "writable": true,
      "maxLength": 4000
    },
    "beschreibung": {
      "key": "beschreibung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Was ist zu tun?",
      "writable": true
    },
    "kunde": {
      "key": "kunde",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Kunde",
      "writable": true,
      "targetAppId": "6b0e8d03b5598450105e78ba",
      "targetEntity": "kunden"
    },
    "beginn": {
      "key": "beginn",
      "fulltype": "date/date",
      "kind": "date",
      "required": false,
      "label": "Ab wann",
      "writable": true
    },
    "ende": {
      "key": "ende",
      "fulltype": "date/date",
      "kind": "date",
      "required": false,
      "label": "Bis wann",
      "writable": true
    },
    "preis": {
      "key": "preis",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Vereinbarter Preis",
      "writable": true,
      "format": "currency"
    },
    "status": {
      "key": "status",
      "fulltype": "lookup/select",
      "kind": "lookup",
      "required": true,
      "label": "Status",
      "writable": true,
      "options": [
        "anfrage",
        "geplant",
        "in_arbeit",
        "abgeschlossen"
      ]
    }
  },
  "einsaetze": {
    "auftrag": {
      "key": "auftrag",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Auftrag",
      "writable": true,
      "targetAppId": "6b0e8d044056bf32a650388a",
      "targetEntity": "auftraege"
    },
    "mitarbeiter": {
      "key": "mitarbeiter",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Mitarbeiter",
      "writable": true,
      "targetAppId": "6b0e8d0204764ffa6a58e635",
      "targetEntity": "mitarbeiter"
    },
    "geplanter_beginn": {
      "key": "geplanter_beginn",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": true,
      "label": "Geplanter Beginn",
      "writable": true
    },
    "geplantes_ende": {
      "key": "geplantes_ende",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": true,
      "label": "Geplantes Ende",
      "writable": true
    },
    "bestaetigt": {
      "key": "bestaetigt",
      "fulltype": "bool",
      "kind": "bool",
      "required": false,
      "label": "Vom Teamleiter bestätigt",
      "writable": true
    },
    "tatsaechlicher_beginn": {
      "key": "tatsaechlicher_beginn",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": false,
      "label": "Tatsächlicher Beginn",
      "writable": true
    },
    "tatsaechliches_ende": {
      "key": "tatsaechliches_ende",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": false,
      "label": "Tatsächliches Ende",
      "writable": true
    },
    "bemerkung": {
      "key": "bemerkung",
      "fulltype": "string/textarea",
      "kind": "textarea",
      "required": false,
      "label": "Bemerkung",
      "writable": true
    }
  },
  "rechnungen": {
    "auftrag": {
      "key": "auftrag",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Auftrag",
      "writable": true,
      "targetAppId": "6b0e8d044056bf32a650388a",
      "targetEntity": "auftraege"
    },
    "rechnungsnummer": {
      "key": "rechnungsnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": false,
      "label": "Rechnungsnummer",
      "writable": true,
      "maxLength": 4000
    },
    "betrag": {
      "key": "betrag",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Betrag",
      "writable": true,
      "format": "currency"
    },
    "waehrung": {
      "key": "waehrung",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Währung",
      "writable": true,
      "options": [
        "eur",
        "chf",
        "pln"
      ]
    },
    "rechnungsdatum": {
      "key": "rechnungsdatum",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Rechnungsdatum",
      "writable": true
    },
    "faellig_am": {
      "key": "faellig_am",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Fällig am",
      "writable": true
    },
    "bezahlt_am": {
      "key": "bezahlt_am",
      "fulltype": "date/date",
      "kind": "date",
      "required": false,
      "label": "Bezahlt am",
      "writable": true
    },
    "rechnung_pdf": {
      "key": "rechnung_pdf",
      "fulltype": "file",
      "kind": "file",
      "required": false,
      "label": "Rechnung als PDF",
      "writable": false
    }
  },
  "eingefrorene_plaene": {
    "bezeichnung": {
      "key": "bezeichnung",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Bezeichnung",
      "writable": true,
      "maxLength": 4000
    },
    "zeitraum_von": {
      "key": "zeitraum_von",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Zeitraum von",
      "writable": true
    },
    "zeitraum_bis": {
      "key": "zeitraum_bis",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Zeitraum bis",
      "writable": true
    },
    "eingefroren_am": {
      "key": "eingefroren_am",
      "fulltype": "date/datetimeminute",
      "kind": "datetime",
      "required": false,
      "label": "Eingefroren am",
      "writable": true
    },
    "eingefroren": {
      "key": "eingefroren",
      "fulltype": "bool",
      "kind": "bool",
      "required": false,
      "label": "Plan eingefroren (danach nicht mehr änderbar)",
      "writable": true
    },
    "geplante_stunden": {
      "key": "geplante_stunden",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Geplante Stunden",
      "writable": true
    },
    "geplanter_umsatz": {
      "key": "geplanter_umsatz",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Geplanter Umsatz in Euro",
      "writable": true,
      "format": "currency"
    },
    "tatsaechliche_stunden": {
      "key": "tatsaechliche_stunden",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Tatsächliche Stunden",
      "writable": true
    },
    "tatsaechlicher_umsatz": {
      "key": "tatsaechlicher_umsatz",
      "fulltype": "number",
      "kind": "number",
      "required": false,
      "label": "Tatsächlicher Umsatz in Euro",
      "writable": true,
      "format": "currency"
    },
    "bericht_pdf": {
      "key": "bericht_pdf",
      "fulltype": "file",
      "kind": "file",
      "required": false,
      "label": "Bericht als PDF",
      "writable": false
    }
  }
};

export const SHAPES: Record<EntityKey, Shape[]> = {
  "teams": [],
  "mitarbeiter": [
    {
      "kind": "choice",
      "field": "rolle",
      "count": 6
    },
    {
      "kind": "choice",
      "field": "oberflaechensprache",
      "count": 2
    },
    {
      "kind": "record",
      "field": "team",
      "targetEntity": "teams"
    }
  ],
  "kunden": [
    {
      "kind": "choice",
      "field": "waehrung",
      "count": 3
    }
  ],
  "wechselkurse": [
    {
      "kind": "choice",
      "field": "waehrung",
      "count": 2
    }
  ],
  "auftraege": [
    {
      "kind": "range",
      "from": "beginn",
      "to": "ende"
    },
    {
      "kind": "choice",
      "field": "status",
      "count": 4
    },
    {
      "kind": "record",
      "field": "kunde",
      "targetEntity": "kunden"
    }
  ],
  "einsaetze": [
    {
      "kind": "range",
      "from": "geplanter_beginn",
      "to": "geplantes_ende"
    },
    {
      "kind": "range",
      "from": "tatsaechlicher_beginn",
      "to": "tatsaechliches_ende"
    },
    {
      "kind": "record",
      "field": "auftrag",
      "targetEntity": "auftraege"
    },
    {
      "kind": "record",
      "field": "mitarbeiter",
      "targetEntity": "mitarbeiter"
    }
  ],
  "rechnungen": [
    {
      "kind": "choice",
      "field": "waehrung",
      "count": 3
    },
    {
      "kind": "record",
      "field": "auftrag",
      "targetEntity": "auftraege"
    }
  ],
  "eingefrorene_plaene": [
    {
      "kind": "range",
      "from": "zeitraum_von",
      "to": "zeitraum_bis"
    }
  ]
};

/** The fields a record of this entity is recognised by (a person: first and
 *  last name; else its title-like text field) — the same choice the dashboard's
 *  enrichment makes for `<key>Name`. `useRecordSearch` resolves an applookup to
 *  this name (`ctx.ref('gast')` in `toItem`). */
export const DISPLAY_FIELDS: Record<EntityKey, string[]> = {
  "teams": [
    "teamname"
  ],
  "mitarbeiter": [
    "vorname",
    "nachname"
  ],
  "kunden": [
    "firmenname"
  ],
  "wechselkurse": [
    "waehrung"
  ],
  "auftraege": [
    "titel"
  ],
  "einsaetze": [
    "bemerkung"
  ],
  "rechnungen": [
    "rechnungsnummer"
  ],
  "eingefrorene_plaene": [
    "bezeichnung"
  ]
};

/** The display name of a record: its display fields joined, else the first
 *  non-empty text value, else ''. */
/** A display-field value as text: strings as they are, a lookup `{ key, label }`
 *  (either door hydrates lookups to objects) by its label — an entity whose
 *  only title-like field is a lookup/select otherwise had no name at all. */
/** A date reads as a date (a target whose only readable fields are `beginn`/`ende` — Doodle KB 6),
 *  a number as a number; a record URL or a bare id is never a name (0.0.389). */
export function displayPart(v: unknown): string {
  if (typeof v === 'string') {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return formatDate(s);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return formatDateTime(s);
    if (/^https?:\/\//.test(s) || /^[0-9a-f]{24}$/i.test(s)) return '';
    return s;
  }
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (v && typeof v === 'object' && 'label' in v) {
    const l = (v as { label?: unknown }).label;
    return l === null || l === undefined ? '' : String(l).trim();
  }
  return '';
}

export function displayNameOf(entity: EntityKey, fields: Record<string, unknown>): string {
  const parts = (DISPLAY_FIELDS[entity] ?? [])
    .map(k => displayPart(fields[k]))
    .filter(v => v !== '');
  if (parts.length > 0) return parts.join(' ');
  for (const [k, rule] of Object.entries(FIELD_RULES[entity] ?? {})) {
    if (rule.kind !== 'text' && rule.kind !== 'email') continue;
    const v = fields[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

export function ruleOf(entity: EntityKey, key: string): FieldRule | undefined {
  return FIELD_RULES[entity]?.[key];
}

/** The field label as the user sees it — the owner's policy label first (a
 *  public page's "Felder anpassen"), runtime bundle second, generated label last. */
export function labelOf(entity: EntityKey, key: string): string {
  const own = policyLabel(entity, key);
  if (own) return own;
  const fromBundle = fieldLabel(entity, key);
  if (fromBundle !== key) return fromBundle;
  return ruleOf(entity, key)?.label ?? key;
}

export function entityLabel(entity: EntityKey): string {
  const fromBundle = appLabel(entity);
  if (fromBundle !== entity) return fromBundle;
  return ENTITIES[entity]?.label ?? entity;
}

/** Lookup options with runtime labels — the only legitimate source of `{key,label}` pairs. */
export function optionsOf(entity: EntityKey, key: string): Array<{ key: string; label: string }> {
  const generated = (LOOKUP_OPTIONS as Record<string, Record<string, Array<{ key: string; label: string }>>>)[entity]?.[key];
  if (generated && generated.length) return generated.map(o => ({ key: o.key, label: o.label }));
  const keys = ruleOf(entity, key)?.options ?? [];
  return keys.map(k => ({ key: k, label: lookupLabel(entity, key, k) ?? k }));
}

/** „Nicht ausgefüllt“ for a required field, by its kind: a checkbox that is
 *  `false` is NOT filled — the person did not consent (live 03.11.2026: a
 *  consent page validated with the box unticked and the grant took it). Every
 *  other kind is isEmptyValue. */
export function isUnfilled(entity: EntityKey, key: string, v: unknown): boolean {
  if (ruleOf(entity, key)?.kind === 'bool') return v !== true;
  return isEmptyValue(v);
}

export function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object' && 'from' in (v as object) && 'to' in (v as object)) {
    const r = v as { from: unknown; to: unknown };
    return isEmptyValue(r.from) && isEmptyValue(r.to);
  }
  return false;
}
