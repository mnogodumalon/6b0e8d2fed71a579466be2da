/**
 * Einsätze planen — 3-Schritt-Wizard.
 * Steps: 1) Auftrag wählen → 2) Einsätze erfassen (aktiver Mitarbeiter, Beginn, Ende) → 3) Prüfen & Auftrag auf Geplant setzen.
 * Reads: auftraege, mitarbeiter (nur aktive), einsaetze (Belegung). Writes: einsaetze (mehrere), auftraege (status=geplant).
 * Composes: IntentWizardShell, EntitySelectStep, ListEntries, Bound, Field, StepNav, SummaryStep, SuccessStep.
 */
import { useEffect, useState } from 'react';
import { IconAlertTriangle } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup, useOccupancy } from '@/lib/journey';
import { useEinsaetzePlanenFlow } from '@/lib/journey/flows/EinsaetzePlanen';
import { tx } from '@/i18n';

export default function EinsaetzePlanenPage() {
  const [step, setStep] = useState(1);
  const flow = useEinsaetzePlanenFlow({
    steps: { auftraege: 1, auftrag: 2, mitarbeiter: 2, geplanter_beginn: 2, geplantes_ende: 2, bemerkung: 2 },
    items: {
      auftraege: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldLookup(r, 'status')?.label, fieldDate(r, 'beginn')].filter(Boolean).join(' · '),
      }),
      mitarbeiter: r => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
      }),
    },
  });

  const editor = flow.forms.einsaetze;
  const targetId = flow.targets.auftraege.selectedId;
  const auftragVal = editor.get('auftrag') as string | null | undefined;
  const mitarbeiterId = (editor.get('mitarbeiter') as string | null | undefined) ?? null;
  const beginn = (editor.get('geplanter_beginn') as string | null | undefined) ?? null;
  const ende = (editor.get('geplantes_ende') as string | null | undefined) ?? null;

  const belegung = useOccupancy(flow.port, 'einsaetze', { resource: mitarbeiterId });
  const conflict = Boolean(mitarbeiterId && beginn && ende && !belegung.isFree(beginn, ende, mitarbeiterId));

  const pickAuftrag = flow.pick('auftrag');
  // every entry belongs to the picked Auftrag — the editor is emptied after each "Hinzufügen"
  useEffect(() => {
    if (targetId && !auftragVal) pickAuftrag.onSelect(targetId);
  }, [targetId, auftragVal]); // eslint-disable-line react-hooks/exhaustive-deps

  const auftragName = targetId ? flow.picks.auftraege.labelOf(targetId) ?? '' : '';
  const entries = flow.lists.einsaetze.entries;
  const facts = [
    ...entries.flatMap(e =>
      e.rows
        .filter(r => r.key === 'mitarbeiter' || r.key === 'geplanter_beginn')
        .map(r => ({ label: r.label, value: r.value })),
    ),
    { label: tx('Status des Auftrags'), value: tx('Geplant') },
  ];

  return (
    <IntentWizardShell
      title={tx('Einsätze planen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Plane mehrere aktive Mitarbeiter mit Beginn und Ende für einen Auftrag ein.'),
        needs: [tx('Einen Auftrag in Anfrage oder Geplant'), tx('Mitarbeiter und Zeiten der Einsätze')],
      }}
    >
      <WizardStep label={tx('Auftrag')} description={tx('Für welchen Auftrag planst du Einsätze?')}>
        <EntitySelectStep
          {...flow.picks.auftraege.select}
          {...flow.pick('auftraege')}
          searchPlaceholder={tx('Titel des Auftrags …')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Einsätze')}
        description={tx('Wähle einen aktiven Mitarbeiter und die Zeit — füge so viele Einsätze hinzu, wie du brauchst.')}
        needs={['auftraege']}
      >
        <div className="space-y-4">
          {auftragName && (
            <p className="rounded-xl bg-muted px-3 py-2 text-sm text-foreground">
              {tx`Auftrag: ${auftragName}`}
            </p>
          )}
          <ListEntries list={flow.lists.einsaetze} addLabel={tx('Einsatz hinzufügen')}>
            <Field form={editor} name="mitarbeiter">
              <EntitySelectStep {...flow.picks.mitarbeiter.select} {...flow.pick('mitarbeiter')} />
            </Field>
            <Bound form={editor} name="geplanter_beginn" />
            <Bound form={editor} name="geplantes_ende" />
            {conflict && (
              <p className="flex items-start gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-800">
                <IconAlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{tx('Dieser Mitarbeiter ist zu dieser Zeit schon bei einem anderen Einsatz eingeplant.')}</span>
              </p>
            )}
            <Bound form={editor} name="bemerkung" rows={2} />
          </ListEntries>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => (conflict ? tx('Dieser Mitarbeiter ist zu dieser Zeit schon bei einem anderen Einsatz eingeplant.') : flow.validateStep(2))}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'auftrag-status', label: tx('Status des Auftrags'), value: tx('Geplant') }]}
            whatHappensNext={tx('Die Einsätze werden angelegt und der Auftrag wird auf Geplant gesetzt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          facts={facts}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Einsatz bestätigen'), href: '#/intents/einsatz-bestaetigen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Der Teamleiter kann die Einsätze jetzt bestätigen.')}
        />
      )}
    </IntentWizardShell>
  );
}
