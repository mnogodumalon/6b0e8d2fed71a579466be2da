/**
 * Zeiten erfassen — 3-Schritt-Wizard.
 * Steps: 1) Bestätigten Einsatz wählen → 2) Tatsächlichen Beginn und Ende eintragen → 3) Prüfen (Auftrag wird „In Arbeit“).
 * Reads: einsaetze, auftraege (über den Einsatz). Writes: einsaetze (tatsächliche Zeiten, Bemerkung), auftraege (status = in_arbeit).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { parseISO, format } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldDate, fieldRef } from '@/lib/journey';
import { useZeitenErfassenFlow } from '@/lib/journey/flows/ZeitenErfassen';
import { tx } from '@/i18n';

function fmt(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy HH:mm');
  } catch {
    return iso;
  }
}

export default function ZeitenErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useZeitenErfassenFlow({
    steps: { einsaetze: 1, auftraege: 1, tatsaechlicher_beginn: 2, tatsaechliches_ende: 2, bemerkung: 2 },
    items: {
      einsaetze: (r, ctx) => ({
        id: r.id,
        title: ctx.ref('auftrag') ?? tx('Einsatz ohne Auftrag'),
        subtitle: [
          ctx.ref('mitarbeiter'),
          tx`Geplant: ${fmt(fieldDate(r, 'geplanter_beginn'))} – ${fmt(fieldDate(r, 'geplantes_ende'))}`,
        ].filter(Boolean).join(' · '),
      }),
    },
  });

  const einsatzId = flow.targets.einsaetze.selectedId;
  const einsatzForm = flow.forms.einsaetze;

  const pickEinsatz = (id: string) => {
    flow.targets.einsaetze.onSelect(id);
    const rec = flow.picks.einsaetze.recordOf(id);
    const auftragId = rec ? fieldRef(rec, 'auftrag') : null;
    if (!auftragId) return;
    // der Auftrag gehört zum Einsatz — er wird still mitgewählt und beim Absenden auf „In Arbeit“ gesetzt
    flow.targets.auftraege.onSelect(auftragId);
    void flow.port.get('auftraege', auftragId).then(a => {
      if (a) flow.picks.auftraege.adopt(a);
    });
  };

  const checkTimes = (): boolean | string => {
    if (!flow.validateStep(2)) return false;
    const von = einsatzForm.get('tatsaechlicher_beginn');
    const bis = einsatzForm.get('tatsaechliches_ende');
    if (typeof von === 'string' && typeof bis === 'string' && von && bis && bis < von) {
      return tx('Das Ende muss nach dem Beginn liegen.');
    }
    return true;
  };

  return (
    <IntentWizardShell
      title={tx('Zeiten erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Trage ein, wann dein Einsatz wirklich begonnen und geendet hat.'),
        needs: [tx('Einen bestätigten Einsatz'), tx('Tatsächlicher Beginn und Ende')],
      }}
    >
      <WizardStep label={tx('Einsatz')} description={tx('Welchen bestätigten Einsatz hast du gearbeitet?')}>
        <EntitySelectStep
          {...flow.picks.einsaetze.select}
          selectedId={flow.targets.einsaetze.selectedId}
          onSelect={pickEinsatz}
          searchPlaceholder={tx('Einsatz suchen …')}
          emptyText={tx('Es gibt keinen bestätigten Einsatz ohne erfasste Zeiten.')}
        />
      </WizardStep>
      <WizardStep label={tx('Zeiten')} description={tx('Tatsächlichen Beginn und tatsächliches Ende eintragen.')}>
        {einsatzId ? (
          <div className="space-y-4">
            <Bound form={einsatzForm} name="tatsaechlicher_beginn" />
            <Bound form={einsatzForm} name="tatsaechliches_ende" />
            <Bound form={einsatzForm} name="bemerkung" rows={3} />
            <StepNav onBack={() => setStep(1)} onNext={checkTimes} nextStepLabel={tx('Prüfen')} />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Alles richtig? Der Auftrag wird danach auf „In Arbeit“ gesetzt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Zeiten werden beim Einsatz gespeichert und der Auftrag steht auf „In Arbeit“.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Rechnung schreiben'), href: '#/intents/rechnung-schreiben' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
