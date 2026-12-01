import type { Mitarbeiter, Teams, Einsaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface MitarbeiterDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Mitarbeiter;
  /** N:1-Ziel „Teams": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  teamsList: Teams[];
  /** Klick auf die Teams-Relation → overlay.push auf dessen Detail. */
  onOpenTeams?: (record: Teams) => void;
  /** 1:N „Einsätze" (mitarbeiter): VOLLE Liste — der Block filtert auf diesen Record. */
  einsaetzeList: Einsaetze[];
  /** Zeilen-Klick → overlay.push auf das Einsaetze-Detail (nie der Edit-Dialog). */
  onOpenEinsaetze: (record: Einsaetze) => void;
  /** Kontextuelles „+": öffnet den Einsaetze-Dialog mit diesem Record vorgesetzt. */
  onAddEinsaetze?: () => void;
}

export function MitarbeiterDetails({
  record,
  teamsList,
  onOpenTeams,
  einsaetzeList,
  onOpenEinsaetze,
  onAddEinsaetze,
}: MitarbeiterDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const teamTarget = teamsList.find(r => r.record_id === extractRecordId(record.fields.team));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('mitarbeiter', 'vorname')} value={record.fields.vorname} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'nachname')} value={record.fields.nachname} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'qualifikationen')} value={Array.isArray(record.fields.qualifikationen) ? record.fields.qualifikationen.map((v: unknown) => (v && typeof v === 'object' && 'label' in v) ? (v as {label: unknown}).label : v).join(', ') : null} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'sprachen')} value={Array.isArray(record.fields.sprachen) ? record.fields.sprachen.map((v: unknown) => (v && typeof v === 'object' && 'label' in v) ? (v as {label: unknown}).label : v).join(', ') : null} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'aktiv')} value={record.fields.aktiv} format="bool" />
        <RecordField label={fieldLabel('mitarbeiter', 'rolle')} value={record.fields.rolle} format="pill" />
        <RecordField label={fieldLabel('mitarbeiter', 'oberflaechensprache')} value={record.fields.oberflaechensprache} format="pill" />
        <RecordField label={fieldLabel('mitarbeiter', 'stundensatz')} value={record.fields.stundensatz} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('mitarbeiter', 'team')}
          name={teamTarget ? (displayNameOf('teams', teamTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[teamTarget?.fields.teamleiter_telefon, teamTarget?.fields.teamleiter_email].filter(Boolean).join(' · ') || undefined}
          onClick={teamTarget && onOpenTeams ? () => onOpenTeams!(teamTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('einsaetze')}
        items={einsaetzeList.filter(r => extractRecordId(r.fields.mitarbeiter) === record.record_id)}
        map={r => ({ name: displayNameOf('einsaetze', r.fields as Record<string, unknown>) || appLabel('einsaetze'), meta: displayPart(r.fields.geplanter_beginn) })}
        onOpen={onOpenEinsaetze}
        onAdd={onAddEinsaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.MITARBEITER} recordId={record.record_id} readOnly={!perms.canWrite('mitarbeiter')} />
    </>
  );
}
