import { useState } from 'react';
import { ConfirmDialogComponent } from '../../components/common/confirm-dialog.component';
import { FieldTableComponent } from '../../components/admin-actions/field-table.component';
import { RenameFieldDialogComponent } from '../../components/admin-actions/rename-field-dialog.component';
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
  const {
    data: tabs,
    isPending,
    isError,
    error,
    refetch,
  } = useAdminFields(section);
  const { data: status, isError: statusFailed } = useConfigStatus();
  const updateField = useUpdateAdminField(section);
  const publish = usePublishSection(section);

  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<AdminFieldRow | null>(null);
  const [confirmingPublish, setConfirmingPublish] = useState(false);

  const sectionStatus = status?.keys.find(key => key.key === section.configKey);
  /* Nothing to publish once the section's changes are out (the service would refuse). */
  const canPublish = sectionStatus ? !sectionStatus.published : false;
  const tab = tabs?.find(t => t.key === activeTab) ?? tabs?.[0];

  return (
    <section className="rounded-xl bg-white p-6 shadow-[0_0_24px_rgba(69,0,148,0.08)]">
      <header className="mb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src={section.icon} alt="" className="h-10 w-10" />
          <div>
            <h2 className="text-base font-bold text-[#1B163A]">
              {section.title}
            </h2>
            <SectionStatusComponent status={sectionStatus} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmingPublish(true)}
          disabled={!canPublish || publish.isPending}
          title={
            canPublish
              ? undefined
              : statusFailed
                ? "Couldn't load the publish status"
                : 'No changes to publish'
          }
          className="min-h-10 min-w-[100px] cursor-pointer rounded-lg bg-[#450094] px-5 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {publish.isPending ? 'Publishing…' : 'Publish'}
        </button>
      </header>

      {isPending && (
        <p className="py-8 text-center text-sm text-[#7F7B92]">
          Loading fields…
        </p>
      )}

      {isError && (
        <div role="alert" className="py-8 text-center text-sm text-[#C4122F]">
          <p>Couldn't load the fields: {error.message}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 cursor-pointer font-bold text-[#450094] underline"
          >
            Try again
          </button>
        </div>
      )}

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

      {confirmingPublish && (
        <ConfirmDialogComponent
          message={`Publish the ${section.title} changes? The apps get them on their next config download.`}
          cancelText="Cancel"
          confirmText="Publish"
          onClose={confirmed => {
            setConfirmingPublish(false);
            if (confirmed) publish.mutate();
          }}
        />
      )}
    </section>
  );
}
