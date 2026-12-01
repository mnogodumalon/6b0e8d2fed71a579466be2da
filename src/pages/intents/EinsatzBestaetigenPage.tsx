/**
 * Einsatz bestätigen — 2-Schritt-Wizard für Teamleiter.
 * Steps: 1) Unbestätigten Einsatz auswählen → 2) Prüfen & bestätigen.
 * Reads: einsaetze (nur nicht bestätigte; Auftrag und Mitarbeiter als Namen). Writes: einsaetze.bestaetigt = true (update).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldDate, fieldText } from '@/lib/journey';
import { useEinsatzBestaetigenFlow } from '@/lib/journey/flows/EinsatzBestaetigen';
import { tx } from '@/i18n';

function when(iso: string | null): string {
  if (!iso) return '?';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy HH:mm');
  } catch {
    return iso;
  }
}

export default function EinsatzBestaetigenPage() {
  const [step, setStep] = useState(1);
  const flow = useEinsatzBestaetigenFlow({
    steps: { einsaetze: 1 },
    items: {
      einsaetze: (e, ctx) => ({
        id: e.id,
        title: `${ctx.ref('auftrag') ?? tx('Ohne Auftrag')} · ${ctx.ref('mitarbeiter') ?? tx('Ohne Mitarbeiter')}`,
        subtitle: `${when(fieldDate(e, 'geplanter_beginn'))} – ${when(fieldDate(e, 'geplantes_ende'))}`,
        status: { key: 'offen', label: tx('Unbestätigt') },
        ...(fieldText(e, 'bemerkung') ? { stats: [{ label: tx('Bemerkung'), value: fieldText(e, 'bemerkung') }] } : {}),
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Einsatz bestätigen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Bestätige die geplanten Einsätze deines Teams.'),
        needs: [tx('Die geplanten Einsätze deines Teams')],
      }}
    >
      <WizardStep
        label={tx('Einsatz')}
        heading={tx('Unbestätigte Einsätze')}
        description={tx('Wähle den Einsatz aus, den du bestätigen willst.')}
      >
        <EntitySelectStep
          {...flow.picks.einsaetze.select}
          {...flow.pick('einsaetze')}
          avatar="none"
          searchPlaceholder={tx('Einsatz suchen …')}
          emptyText={tx('Alle Einsätze sind bestätigt — es gibt nichts zu tun.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Stimmt der Einsatz? Dann bestätige ihn.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'bestaetigt', label: tx('Status'), value: tx('Vom Teamleiter bestätigt') }]}
            whatHappensNext={tx('Der Einsatz gilt ab sofort als bestätigt.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          whatHappensNext={tx('Nach dem Einsatz kannst du die tatsächlichen Zeiten erfassen.')}
          next={[
            { label: tx('Tatsächliche Zeiten erfassen'), href: '#/intents/zeiten-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
