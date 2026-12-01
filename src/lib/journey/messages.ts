/**
 * Required-field messages — WRITTEN BY THE BUILD AGENT, never by a heuristic.
 *
 * The layer knows two things about an empty required field: that it is
 * required and what its label is. Out of that it can only say „„Anreise" ist
 * ein Pflichtfeld". What the person should do instead („Bitte einen Gast
 * auswählen.") is meaning, and meaning is the agent's: the Phase-2 orchestrator
 * writes one short instruction per required field — what is needed, not why — to
 * `.intents-staging/messages.json`, the integration step validates it against
 * the app metadata and renders it into the block below. Scaffold updates keep
 * the block. Do not edit outside the markers.
 *
 * Every door reads this and nothing else: `useStepForm` (flows and public
 * pages), the generated {Entity}Dialog and the public form's server-error line.
 * A field without a sentence falls back to the label sentence — never to a
 * bare „Dieses Feld ist erforderlich".
 *
 * Required fields per entity (from the base view):
 *   - teams: teamname (Teamname), teamleiter_vorname (Vorname Teamleiter), teamleiter_nachname (Nachname Teamleiter)
 *   - mitarbeiter: vorname (Vorname), nachname (Nachname), rolle (Rolle)
 *   - kunden: firmenname (Firmenname), waehrung (Abrechnungswährung), zahlungsziel_tage (Zahlungsziel in Tagen)
 *   - wechselkurse: waehrung (Währung), kurs_zu_euro (Kurs zu Euro (1 Einheit in Euro)), gueltig_ab (Gültig ab)
 *   - auftraege: titel (Titel), kunde (Kunde), status (Status)
 *   - einsaetze: auftrag (Auftrag), mitarbeiter (Mitarbeiter), geplanter_beginn (Geplanter Beginn), geplantes_ende (Geplantes Ende)
 *   - rechnungen: auftrag (Auftrag), betrag (Betrag), waehrung (Währung), rechnungsdatum (Rechnungsdatum), faellig_am (Fällig am)
 *   - eingefrorene_plaene: bezeichnung (Bezeichnung), zeitraum_von (Zeitraum von), zeitraum_bis (Zeitraum bis)
 */
import { t, tx } from '@/i18n';
import { labelOf, type EntityKey } from './rules';

/** The writable fields of each entity — the keys a message may address (generated). */
export interface MessageFields {
  "teams": "teamname" | "teamleiter_vorname" | "teamleiter_nachname" | "teamleiter_telefon" | "teamleiter_email";
  "mitarbeiter": "vorname" | "nachname" | "telefon" | "team" | "qualifikationen" | "sprachen" | "aktiv" | "rolle" | "oberflaechensprache" | "stundensatz";
  "kunden": "firmenname" | "ansprechpartner_vorname" | "ansprechpartner_nachname" | "telefon" | "email" | "strasse" | "hausnummer" | "plz" | "ort" | "waehrung" | "zahlungsziel_tage";
  "wechselkurse": "waehrung" | "kurs_zu_euro" | "gueltig_ab";
  "auftraege": "titel" | "beschreibung" | "kunde" | "beginn" | "ende" | "preis" | "status";
  "einsaetze": "auftrag" | "mitarbeiter" | "geplanter_beginn" | "geplantes_ende" | "bestaetigt" | "tatsaechlicher_beginn" | "tatsaechliches_ende" | "bemerkung";
  "rechnungen": "auftrag" | "rechnungsnummer" | "betrag" | "waehrung" | "rechnungsdatum" | "faellig_am" | "bezahlt_am" | "rechnung_pdf";
  "eingefrorene_plaene": "bezeichnung" | "zeitraum_von" | "zeitraum_bis" | "eingefroren_am" | "eingefroren" | "geplante_stunden" | "geplanter_umsatz" | "tatsaechliche_stunden" | "tatsaechlicher_umsatz" | "bericht_pdf";
}
export type MessageFieldKey<E extends EntityKey> = E extends keyof MessageFields ? MessageFields[E] : never;

export const REQUIRED_MESSAGES: { [E in EntityKey]?: Partial<Record<MessageFieldKey<E>, string>> } = {
  // <custom:messages>
  teams: { teamname: "Bitte den Teamnamen eingeben.", teamleiter_vorname: "Bitte den Vornamen des Teamleiters eingeben.", teamleiter_nachname: "Bitte den Nachnamen des Teamleiters eingeben." },
  mitarbeiter: { vorname: "Bitte den Vornamen eingeben.", nachname: "Bitte den Nachnamen eingeben.", rolle: "Bitte eine Rolle auswählen." },
  kunden: { firmenname: "Bitte den Firmennamen eingeben.", waehrung: "Bitte die Abrechnungswährung wählen.", zahlungsziel_tage: "Bitte das Zahlungsziel in Tagen eingeben." },
  wechselkurse: { waehrung: "Bitte die Währung wählen.", kurs_zu_euro: "Bitte den Kurs zu Euro eingeben.", gueltig_ab: "Bitte das Datum wählen, ab dem der Kurs gilt." },
  auftraege: { titel: "Bitte einen Titel eingeben.", kunde: "Bitte einen Kunden auswählen.", status: "Bitte einen Status wählen." },
  einsaetze: { auftrag: "Bitte einen Auftrag auswählen.", mitarbeiter: "Bitte einen Mitarbeiter auswählen.", geplanter_beginn: "Bitte den geplanten Beginn wählen.", geplantes_ende: "Bitte das geplante Ende wählen." },
  rechnungen: { auftrag: "Bitte einen Auftrag auswählen.", betrag: "Bitte den Betrag eingeben.", waehrung: "Bitte die Währung wählen.", rechnungsdatum: "Bitte das Rechnungsdatum wählen.", faellig_am: "Bitte das Fälligkeitsdatum wählen." },
  eingefrorene_plaene: { bezeichnung: "Bitte eine Bezeichnung eingeben.", zeitraum_von: "Bitte den Beginn des Zeitraums wählen.", zeitraum_bis: "Bitte das Ende des Zeitraums wählen." },
  // </custom:messages>
};

/** The sentence shown when `key` of `entity` is required and empty — the
 *  agent's own text (translated at runtime like every page string), else the
 *  label sentence. Call it while rendering, not at module scope. */
export function requiredMessage(entity: EntityKey, key: string): string {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  if (own && own.trim()) return tx(own);
  return t('v_required', { label: labelOf(entity, key) });
}

/** True when the agent wrote a sentence for the field. */
export function hasOwnMessage(entity: EntityKey, key: string): boolean {
  const own = (REQUIRED_MESSAGES as Record<string, Record<string, string | undefined> | undefined>)[entity]?.[key];
  return Boolean(own && own.trim());
}
