import type { Teams, Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface TeamsDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Teams;
  /** 1:N „Mitarbeiter" (team): VOLLE Liste — der Block filtert auf diesen Record. */
  mitarbeiterList: Mitarbeiter[];
  /** Zeilen-Klick → overlay.push auf das Mitarbeiter-Detail (nie der Edit-Dialog). */
  onOpenMitarbeiter: (record: Mitarbeiter) => void;
  /** Kontextuelles „+": öffnet den Mitarbeiter-Dialog mit diesem Record vorgesetzt. */
  onAddMitarbeiter?: () => void;
}

export function TeamsDetails({
  record,
  mitarbeiterList,
  onOpenMitarbeiter,
  onAddMitarbeiter,
}: TeamsDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('teams', 'teamname')} value={record.fields.teamname} format="text" />
        <RecordField label={fieldLabel('teams', 'teamleiter_vorname')} value={record.fields.teamleiter_vorname} format="text" />
        <RecordField label={fieldLabel('teams', 'teamleiter_nachname')} value={record.fields.teamleiter_nachname} format="text" />
        <RecordField label={fieldLabel('teams', 'teamleiter_telefon')} value={record.fields.teamleiter_telefon} format="text" />
        <RecordField label={fieldLabel('teams', 'teamleiter_email')} value={record.fields.teamleiter_email} format="email" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('mitarbeiter')}
        items={mitarbeiterList.filter(r => extractRecordId(r.fields.team) === record.record_id)}
        map={r => ({ name: displayNameOf('mitarbeiter', r.fields as Record<string, unknown>) || appLabel('mitarbeiter'), meta: undefined })}
        onOpen={onOpenMitarbeiter}
        onAdd={onAddMitarbeiter}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.TEAMS} recordId={record.record_id} readOnly={!perms.canWrite('teams')} />
    </>
  );
}
