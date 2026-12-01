/**
 * Auftrag anlegen — 4-Schritt-Wizard.
 * Steps: 1) Kunden wählen → 2) Titel und Beschreibung → 3) Zeitraum und Preis → 4) Prüfen & anlegen.
 * Reads: kunden. Writes: auftraege (status fix „anfrage“).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldNumber } from '@/lib/journey';
import { useAuftragAnlegenFlow } from '@/lib/journey/flows/AuftragAnlegen';
import { optionsOf } from '@/lib/journey';
import { tx } from '@/i18n';

export default function AuftragAnlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useAuftragAnlegenFlow({
    steps: { kunde: 1, titel: 2, beschreibung: 2, beginn: 3, ende: 3, preis: 3 },
    items: {
      kunde: k => ({
        id: k.id,
        title: fieldText(k, 'firmenname'),
        subtitle: [
          fieldText(k, 'ort'),
          fieldLookup(k, 'waehrung')?.label,
          fieldNumber(k, 'zahlungsziel_tage') != null ? tx`${fieldNumber(k, 'zahlungsziel_tage') ?? 0} Tage Zahlungsziel` : '',
        ].filter(Boolean).join(' · '),
      }),
    },
  });
  const statusLabel = optionsOf('auftraege', 'status').find(o => o.key === 'anfrage')?.label ?? tx('Anfrage');

  return (
    <IntentWizardShell
      title={tx('Auftrag anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Kundenanfrage als Auftrag mit Zeitraum und Preis erfassen.'),
        needs: [tx('Kunde'), tx('Titel des Auftrags'), tx('Zeitraum und vereinbarter Preis')],
      }}
    >
      <WizardStep label={tx('Kunde')} description={tx('Für welchen Kunden ist der Auftrag?')}>
        <EntitySelectStep
          {...flow.picks.kunde.select}
          {...flow.pick('kunde')}
          searchPlaceholder={tx('Firma, Ansprechpartner oder Ort …')}
        />
      </WizardStep>

      <WizardStep label={tx('Auftrag')} description={tx('Was ist zu tun? Gib dem Auftrag einen Titel.')} needs={['kunde']}>
        <div className="space-y-4">
          <Bound form={flow.forms.auftraege} name="titel" />
          <Bound form={flow.forms.auftraege} name="beschreibung" rows={4} />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Zeitraum und Preis')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Zeitraum & Preis')} description={tx('Ab wann, bis wann und zu welchem Preis?')} needs={['kunde', 'titel']}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={flow.forms.auftraege} name="beginn" />
            <Bound form={flow.forms.auftraege} name="ende" />
          </div>
          <Bound form={flow.forms.auftraege} name="preis" />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: statusLabel }]}
            whatHappensNext={tx('Der Auftrag wird als Anfrage angelegt und kann danach eingeplant werden.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          whatHappensNext={tx('Als Nächstes kannst du Mitarbeiter für den Auftrag einplanen.')}
          next={[
            { label: tx('Einsätze planen'), href: '#/intents/einsaetze-planen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
