/**
 * Zahlung erfassen — 3-Schritt-Wizard.
 * Steps: 1) Offene Rechnung wählen → 2) Bezahlt am eintragen → 3) Prüfen (Auftrag wird auf „Abgeschlossen“ gesetzt).
 * Reads: rechnungen (offen = ohne Zahlungsdatum), auftraege (über die Rechnung). Writes: rechnungen.bezahlt_am (update), auftraege.status (update, fest).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldDate, fieldLookup, fieldRef } from '@/lib/journey';
import { useZahlungErfassenFlow } from '@/lib/journey/flows/ZahlungErfassen';
import { tx } from '@/i18n';

function shortDate(iso: string | null): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy');
  } catch {
    return iso;
  }
}

export default function ZahlungErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useZahlungErfassenFlow({
    steps: { rechnungen: 1, auftraege: 1, bezahlt_am: 2 },
    items: {
      rechnungen: (r, ctx) => {
        const betrag = fieldNumber(r, 'betrag');
        const waehrung = fieldLookup(r, 'waehrung')?.label ?? '';
        const betragText = betrag === null ? '' : `${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(betrag)} ${waehrung}`.trim();
        return {
          id: r.id,
          title: fieldText(r, 'rechnungsnummer') || tx('Rechnung ohne Nummer'),
          subtitle: [ctx.ref('auftrag'), betragText, tx`fällig ${shortDate(fieldDate(r, 'faellig_am'))}`].filter(Boolean).join(' · '),
        };
      },
    },
  });

  const rechnungId = flow.targets.rechnungen.selectedId;
  const rechnung = flow.targets.rechnungen.record;

  // Der Auftrag ergibt sich aus der Rechnung — kein eigener Auswahlschritt.
  const pickRechnung = flow.pick('rechnungen');
  const onPickRechnung = (id: string) => {
    pickRechnung.onSelect(id);
    const rec = flow.picks.rechnungen.recordOf(id);
    const auftragId = rec ? fieldRef(rec, 'auftrag') : null;
    if (!auftragId) return;
    flow.port.get('auftraege', auftragId).then(a => {
      if (a) flow.picks.auftraege.adopt(a);
      flow.targets.auftraege.onSelect(auftragId);
    }).catch(() => {
      flow.targets.auftraege.onSelect(auftragId);
    });
  };

  return (
    <IntentWizardShell
      title={tx('Zahlung erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Zahlungseingang einer Rechnung festhalten und den Auftrag abschließen.'),
        needs: [tx('Rechnungsnummer'), tx('Datum des Zahlungseingangs')],
      }}
    >
      <WizardStep label={tx('Rechnung')} description={tx('Welche offene Rechnung wurde bezahlt?')}>
        <EntitySelectStep
          {...flow.picks.rechnungen.select}
          {...pickRechnung}
          onSelect={onPickRechnung}
          searchPlaceholder={tx('Rechnungsnummer suchen …')}
          emptyText={tx('Es gibt keine offene Rechnung — alle Zahlungen sind eingetragen.')}
        />
      </WizardStep>

      <WizardStep label={tx('Bezahlt am')} description={tx('Wann ist die Zahlung eingegangen?')}>
        {rechnungId ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted p-4 text-sm overflow-hidden">
              <p className="font-medium truncate">{rechnung ? fieldText(rechnung, 'rechnungsnummer') || tx('Rechnung ohne Nummer') : tx('Gewählte Rechnung')}</p>
              {rechnung && (
                <p className="text-muted-foreground">
                  {tx`Fällig am ${shortDate(fieldDate(rechnung, 'faellig_am'))}`}
                </p>
              )}
            </div>
            <Bound form={flow.forms.rechnungen} name="bezahlt_am" />
            <StepNav
              onBack={() => setStep(1)}
              onNext={() => {
                if (!flow.forms.rechnungen.get('bezahlt_am')) return tx('Bitte das Zahlungsdatum eintragen.');
                return flow.validateStep(2);
              }}
              nextStepLabel={tx('Prüfen')}
            />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Stimmt alles? Danach ist der Auftrag abgeschlossen.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Rechnung gilt als bezahlt und der zugehörige Auftrag wird auf „Abgeschlossen“ gesetzt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          whatHappensNext={tx('Der Auftrag ist abgeschlossen.')}
          next={[
            { label: tx('Weitere Zahlung erfassen'), onClick: flow.reset },
            { label: tx('Rechnung schreiben'), href: '#/intents/rechnung-schreiben' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
