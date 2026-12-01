/**
 * intents.ts — registry of intent workflow pages (Phase 2).
 *
 * The intents orchestrator REGISTERS every page it creates here; the sidebar
 * section (IntentsNav) renders automatically from this list — no Layout edit
 * needed. Keep `path` identical to the route added in App.tsx's
 * `<custom:routes>` block.
 *
 * ONLY write inside the marker blocks — everything outside is scaffold and is
 * overwritten on the next /build/update.
 *
 *   <custom:intent-imports>
 *   import { IconCalendarPlus } from '@tabler/icons-react';
 *   </custom:intent-imports>
 *   …
 *   <custom:intents>
 *   { path: '/intents/neue-buchung', label: { de: 'Neue Buchung', en: 'New booking' }, icon: IconCalendarPlus, description: { de: 'Buchung in 3 Schritten anlegen', en: 'Create a booking in 3 steps' } },
 *   </custom:intents>
 */
import type { ComponentType } from 'react';

// <custom:intent-imports>
import { IconFilePlus, IconCalendarEvent, IconCircleCheck, IconClockPlay, IconFileInvoice, IconCash } from '@tabler/icons-react';
// </custom:intent-imports>

export interface IntentLink {
  /** Route path as wired in App.tsx (HashRouter), e.g. '/intents/neue-buchung'. */
  path: string;
  /**
   * Short sidebar label (1–3 words). Preferred: both UI languages
   * ({ de, en } — the runtime switcher picks the active one; cs stays
   * readable for legacy entries). A plain string stays valid and renders as-is.
   */
  label: string | { de?: string; en?: string; cs?: string };
  /** Tabler icon COMPONENT reference (not rendered JSX), e.g. IconCalendarPlus. */
  icon?: ComponentType<{ size?: number | string; className?: string; stroke?: number | string }>;
  /**
   * One-line purpose. Same shape as `label`: prefer both UI languages so a
   * language switch reaches it; a plain string stays valid.
   */
  description?: string | { de?: string; en?: string; cs?: string };
}

export const INTENTS: IntentLink[] = [
  // <custom:intents>
  { path: '/intents/auftrag-anlegen', label: { de: 'Auftrag anlegen', en: 'Create job' }, icon: IconFilePlus, description: { de: 'Kundenanfrage als Auftrag mit Kunde, Zeitraum und Preis anlegen', en: 'Create a customer request as an order with customer, period, and price' } },
  { path: '/intents/einsaetze-planen', label: { de: 'Einsätze planen', en: 'Plan assignments' }, icon: IconCalendarEvent, description: { de: 'Mitarbeiter zu einem Auftrag einplanen, ohne Doppelbuchung', en: 'Schedule employees for an order, without double booking' } },
  { path: '/intents/einsatz-bestaetigen', label: { de: 'Einsatz bestätigen', en: 'Confirm assignment' }, icon: IconCircleCheck, description: { de: 'Einsätze des eigenen Teams als Teamleiter bestätigen', en: 'Confirm your own team\'s assignments as team leader' } },
  { path: '/intents/zeiten-erfassen', label: { de: 'Tatsächliche Zeiten erfassen', en: 'Record actual times' }, icon: IconClockPlay, description: { de: 'Tatsächlichen Beginn und Ende eines Einsatzes eintragen', en: 'Enter the actual start and end of an assignment' } },
  { path: '/intents/rechnung-schreiben', label: { de: 'Rechnung schreiben', en: 'Write invoice' }, icon: IconFileInvoice, description: { de: 'Rechnung zu einem Auftrag mit Währung und Fälligkeit schreiben', en: 'Create an invoice for an order with currency and due date' } },
  { path: '/intents/zahlung-erfassen', label: { de: 'Zahlung erfassen', en: 'Record payment' }, icon: IconCash, description: { de: 'Zahlungsdatum eintragen und Auftrag abschließen', en: 'Enter the payment date and complete the order' } },
  // </custom:intents>
];

/**
 * True only in the Phase-1 deploy bundle (the service flips it): the sidebar
 * then shows ghost rows ("werden erstellt…") until Phase 2 registers the real
 * pages and sets this back to false. Lives OUTSIDE the custom markers on
 * purpose — a scaffold update resets it to false (self-healing if Phase 2
 * never ran).
 */
export const INTENTS_PENDING = false;

/**
 * When the Phase-1 bundle was deployed (ISO, set by the service together with
 * INTENTS_PENDING). The sidebar stops showing the ghost row PENDING_MAX_MINUTES
 * later on its own: a Phase 2 that ended red (or never ran) used to leave a
 * pulsing "werden erstellt …" in every deployed Phase-1 bundle forever — no
 * code path redeploys Phase 1 without the flag (live 03.09.2026).
 */
export const INTENTS_PENDING_SINCE: string | null = null;
export const PENDING_MAX_MINUTES = 30;
