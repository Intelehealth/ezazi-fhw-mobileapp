import { useState } from 'react';
import { ADMIN_CARD } from '../../components/admin-actions/admin-styles';
import { FieldTableComponent } from '../../components/admin-actions/field-table.component';
import { LoadStateComponent } from '../../components/admin-actions/load-state.component';
import { PublishButtonComponent } from '../../components/admin-actions/publish-button.component';
import { RenameFieldDialogComponent } from '../../components/admin-actions/rename-field-dialog.component';
import { SaveFooterComponent } from '../../components/admin-actions/save-footer.component';
import { SectionHeaderComponent } from '../../components/admin-actions/section-header.component';
import {
  hasUnpublishedChanges,
  SectionStatusComponent,
} from '../../components/admin-actions/section-status.component';
import { ConfirmDialogComponent } from '../../components/common/confirm-dialog.component';
import {
  useAdminFields,
  useConfigStatus,
} from '../../hooks/queries/useAdminConfig';
import {
  useDiscardChanges,
  usePublishSection,
  useUpdateAdminField,
} from '../../hooks/mutations/useAdminConfigMutations';
import { formatDayShortMonthYear } from '../../utils/date-format';
import type { AdminFieldRow } from '../../types/admin-config.types';
import type { AdminFieldSection } from './admin-sections';

/**
 * One field section (Patient Registration, Pregnancy Details, Stage 3,
 * Stage 4): its tabs and table, saved a click at a time; Publish, which asks
 * first and then releases only this section's changes; and the footer's
 * Discard Changes, which asks first and then puts the fields back to the last
 * published version (the seeded one before a publish).
 */
export function FieldSectionComponent({
  section,
}: {
  section: AdminFieldSection;
}) {
  const { data: tabs, isPending, error, refetch } = useAdminFields(section);
  const { data: status, isError: statusFailed } = useConfigStatus();
  const updateField = useUpdateAdminField(section);
  const publish = usePublishSection(section);
  const discard = useDiscardChanges(section);

  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<AdminFieldRow | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const sectionStatus = status?.keys.find(key => key.key === section.configKey);
  const tab = tabs?.find(t => t.key === activeTab) ?? tabs?.[0];
  const lastPublish = sectionStatus?.lastPublish;
  /* Not while a click is still saving: Discard would race it. */
  const canDiscard =
    Boolean(sectionStatus && hasUnpublishedChanges(sectionStatus)) &&
    !updateField.isPending;

  return (
    <section className={`${ADMIN_CARD} p-6`}>
      <SectionHeaderComponent
        icon={section.icon}
        title={section.title}
        subtitle={<SectionStatusComponent status={sectionStatus} />}
        divider
        action={
          <PublishButtonComponent
            sectionTitle={section.title}
            status={sectionStatus}
            statusFailed={statusFailed}
            disabled={discard.isPending}
            publishing={publish.isPending}
            onPublish={() => publish.mutate()}
          />
        }
      />

      <LoadStateComponent
        what="fields"
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
      />

      {tabs && tab && (
        <>
          <div
            role="tablist"
            className="mb-3 flex gap-2 rounded-lg bg-white px-2 shadow-[0_2px_12px_rgba(69,0,148,0.06)]"
          >
            {tabs.map(t => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={t.key === tab.key}
                onClick={() => setActiveTab(t.key)}
                className={`cursor-pointer border-b-2 px-6 py-3 text-sm font-semibold text-[#1B163A] ${
                  t.key === tab.key ? 'border-[#E8436E]' : 'border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={tab.label}>
            <FieldTableComponent
              rows={tab.fields}
              onToggle={(row, flag, value) =>
                updateField.mutate({
                  row,
                  change: { kind: 'flag', flag, value },
                })
              }
              onRename={setRenaming}
            />
          </div>
          <SaveFooterComponent
            status={sectionStatus}
            canDiscard={canDiscard && !publish.isPending}
            discarding={discard.isPending}
            onDiscard={() => setConfirmingDiscard(true)}
          />
        </>
      )}

      {confirmingDiscard && (
        <ConfirmDialogComponent
          message={
            lastPublish
              ? `Discard the unpublished ${section.title} changes? The fields go back to version ${lastPublish.version}, published on ${formatDayShortMonthYear(lastPublish.publishedAt, { comma: false })}.`
              : `Discard the unpublished ${section.title} changes? The fields go back to the default setup.`
          }
          cancelText="Cancel"
          confirmText="Discard"
          onClose={confirmed => {
            setConfirmingDiscard(false);
            if (confirmed) discard.mutate();
          }}
        />
      )}

      {renaming && (
        <RenameFieldDialogComponent
          title={renaming.title}
          currentName={renaming.label.en ?? renaming.title}
          onCancel={() => setRenaming(null)}
          onSave={name => {
            /* Only English changes here; the other languages go back as they were. */
            updateField.mutate({
              row: renaming,
              change: { kind: 'label', label: { ...renaming.label, en: name } },
            });
            setRenaming(null);
          }}
        />
      )}
    </section>
  );
}
