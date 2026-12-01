/**
 * Rechnung schreiben — 3-Schritt-Wizard.
 * Steps: 1) Auftrag wählen → 2) Betrag prüfen, PDF anhängen → 3) Prüfen & anlegen.
 * Reads: auftraege (Pick), kunden (Zahlungsziel für die Fälligkeit). Writes: rechnungen (via useRechnungSchreibenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useEffect, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldNumber, fieldRef, fieldText, todayIso } from '@/lib/journey';
import { useRechnungSchreibenFlow } from '@/lib/journey/flows/RechnungSchreiben';
import { tx } from '@/i18n';

export default function RechnungSchreibenPage() {
  const [step, setStep] = useState(1);
  // Zahlungsziel (Tage) des Kunden des gewählten Auftrags — Grundlage der Fälligkeit
  const [ziel, setZiel] = useState<{ auftragId: string; tage: number | null } | null>(null);

  const flow = useRechnungSchreibenFlow({
    steps: { auftrag: 1, betrag: 2, rechnung_pdf: 2 },
    items: {
      auftrag: (r, ctx) => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: ctx.ref('kunde'),
      }),
    },
    compute: {
      faellig_am: f => {
        const tage = ziel?.tage;
        if (tage == null) return null;
        const datum = (f.rechnungen.get('rechnungsdatum') as string | undefined) || todayIso();
        return format(addDays(parseISO(datum), tage), 'yyyy-MM-dd');
      },
    },
  });

  const auftragId = (flow.forms.rechnungen.get('auftrag') as string | undefined) || '';
  const port = flow.port;

  useEffect(() => {
    if (!auftragId) return;
    let cancelled = false;
    (async () => {
      const auftrag = await port.get('auftraege', auftragId);
      const kundeId = auftrag ? fieldRef(auftrag, 'kunde') : null;
      const kunde = kundeId ? await port.get('kunden', kundeId) : null;
      if (!cancelled) setZiel({ auftragId, tage: kunde ? fieldNumber(kunde, 'zahlungsziel_tage') : null });
    })().catch(() => {
      if (!cancelled) setZiel({ auftragId, tage: null });
    });
    return () => { cancelled = true; };
  }, [auftragId, port]);

  const zielTage = ziel && ziel.auftragId === auftragId ? ziel.tage : null;
  const rechnungsdatum = (flow.forms.rechnungen.get('rechnungsdatum') as string | undefined) || todayIso();
  const faelligVorschau = zielTage != null ? format(addDays(parseISO(rechnungsdatum), zielTage), 'dd.MM.yyyy') : null;

  return (
    <IntentWizardShell
      title={tx('Rechnung schreiben')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Zu einem Auftrag mit erledigten Einsätzen die Rechnung anlegen.'),
        needs: [tx('Der Auftrag, der abgerechnet wird'), tx('Die Rechnung als PDF')],
      }}
    >
      <WizardStep label={tx('Auftrag')} description={tx('Für welchen Auftrag schreibst du die Rechnung?')}>
        <EntitySelectStep
          {...flow.picks.auftrag.select}
          {...flow.pick('auftrag')}
          searchPlaceholder={tx('Titel des Auftrags …')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Betrag & PDF')}
        description={tx('Betrag prüfen und die fertige Rechnung als PDF anhängen.')}
        needs={['auftrag']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.rechnungen} name="betrag" hint={tx('Vorbelegt mit dem vereinbarten Preis des Auftrags.')} />
          <Bound form={flow.forms.rechnungen} name="rechnung_pdf" />
          <div className="rounded-xl border border-border bg-muted p-3 text-sm text-muted-foreground">
            {faelligVorschau
              ? tx`Rechnungsdatum heute, fällig am ${faelligVorschau} (Zahlungsziel ${zielTage ?? 0} Tage).`
              : tx('Die Fälligkeit ergibt sich aus dem Zahlungsziel des Kunden.')}
          </div>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'rechnungsdatum', label: tx('Rechnungsdatum'), value: format(parseISO(rechnungsdatum), 'dd.MM.yyyy') },
              ...(faelligVorschau
                ? [{ key: 'faellig_am', label: tx('Fällig am'), value: faelligVorschau }]
                : []),
            ]}
            whatHappensNext={tx('Die Rechnungsnummer wird danach automatisch vergeben.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Zahlung erfassen'), href: '#/intents/zahlung-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Sobald die Zahlung eingeht, trägst du sie im Ablauf „Zahlung erfassen“ ein.')}
        />
      )}
    </IntentWizardShell>
  );
}
