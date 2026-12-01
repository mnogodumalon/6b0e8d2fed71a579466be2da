import type { Wechselkurse } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';

export interface WechselkurseDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Wechselkurse;
}

export function WechselkurseDetails({
  record,
}: WechselkurseDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('wechselkurse', 'waehrung')} value={record.fields.waehrung} format="pill" />
        <RecordField label={fieldLabel('wechselkurse', 'kurs_zu_euro')} value={record.fields.kurs_zu_euro} format="text" />
        <RecordField label={fieldLabel('wechselkurse', 'gueltig_ab')} value={record.fields.gueltig_ab} format="date" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.WECHSELKURSE} recordId={record.record_id} readOnly={!perms.canWrite('wechselkurse')} />
    </>
  );
}
