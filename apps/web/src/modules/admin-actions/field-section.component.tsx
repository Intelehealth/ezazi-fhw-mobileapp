import { useState } from 'react';
import { ADMIN_CARD } from '../../components/admin-actions/admin-styles';
import { FieldTableComponent } from '../../components/admin-actions/field-table.component';
import { LoadStateComponent } from '../../components/admin-actions/load-state.component';
import { PublishButtonComponent } from '../../components/admin-actions/publish-button.component';
import { RenameFieldDialogComponent } from '../../components/admin-actions/rename-field-dialog.component';
import { SectionHeaderComponent } from '../../components/admin-actions/section-header.component';
import { SectionStatusComponent } from '../../components/admin-actions/section-status.component';
import {
  useAdminFields,
  useConfigStatus,
} from '../../hooks/queries/useAdminConfig';
import {
  usePublishSection,
  useUpdateAdminField,
} from '../../hooks/mutations/useAdminConfigMutations';
import type { AdminFieldRow } from '../../types/admin-config.types';
import type { AdminFieldSection } from './admin-sections';

/**
 * One field section (Patient Registration, Pregnancy Details, Stage 3,
 * Stage 4): its tabs and table, saved a click at a time, and Publish, which
 * asks first and then releases only this section's changes.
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

  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<AdminFieldRow | null>(null);

  const sectionStatus = status?.keys.find(key => key.key === section.configKey);
  const tab = tabs?.find(t => t.key === activeTab) ?? tabs?.[0];

  return (
    <section className={`${ADMIN_CARD} p-6`}>
      <SectionHeaderComponent
        icon={section.icon}
        title={section.title}
        subtitle={<SectionStatusComponent status={sectionStatus} />}
        action={
          <PublishButtonComponent
            sectionTitle={section.title}
            status={sectionStatus}
            statusFailed={statusFailed}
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
            className="mb-3 flex gap-6 border-b border-[#EFE8FF]"
          >
            {tabs.map(t => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={t.key === tab.key}
                onClick={() => setActiveTab(t.key)}
                className={`-mb-px cursor-pointer border-b-2 px-1 pb-2 text-sm font-semibold ${
                  t.key === tab.key
                    ? 'border-[#E8436E] text-[#1B163A]'
                    : 'border-transparent text-[#7F7B92]'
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
        </>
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
