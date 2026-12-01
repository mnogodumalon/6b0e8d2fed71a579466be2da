import type { EingefrorenePlaene } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { usePermissions } from '@/lib/permissions';

export interface EingefrorenePlaeneDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: EingefrorenePlaene;
}

export function EingefrorenePlaeneDetails({
  record,
}: EingefrorenePlaeneDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('eingefrorene_plaene', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'zeitraum_von')} value={record.fields.zeitraum_von} format="date" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'zeitraum_bis')} value={record.fields.zeitraum_bis} format="date" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'eingefroren_am')} value={record.fields.eingefroren_am} format="datetime" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'eingefroren')} value={record.fields.eingefroren} format="bool" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'geplante_stunden')} value={record.fields.geplante_stunden} format="text" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'geplanter_umsatz')} value={record.fields.geplanter_umsatz} format="text" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'tatsaechliche_stunden')} value={record.fields.tatsaechliche_stunden} format="text" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'tatsaechlicher_umsatz')} value={record.fields.tatsaechlicher_umsatz} format="text" />
        <RecordField label={fieldLabel('eingefrorene_plaene', 'bericht_pdf')} className="md:col-span-2">
          {record.fields.bericht_pdf ? (
            <MediaThumbnail src={record.fields.bericht_pdf as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
      </RecordSection>

      <RecordAttachments appId={APP_IDS.EINGEFRORENE_PLAENE} recordId={record.record_id} readOnly={!perms.canWrite('eingefrorene_plaene')} />
    </>
  );
}
