import { PRIMARY_BUTTON } from './admin-styles';
import {
  hasUnpublishedChanges,
  SectionStatusChipComponent,
} from './section-status.component';
import {
  formatDayShortMonthYear,
  formatTime12h,
} from '../../utils/date-format';
import type { ConfigKeyStatus } from '../../types/admin-config.types';

interface SaveFooterComponentProps {
  /** The section's publish state; nothing shows on the left until it loads. */
  status: ConfigKeyStatus | undefined;
  /** The form differs from what is saved (never, where each change saves at once). */
  dirty?: boolean;
  /** There are unsaved edits, or saved changes that differ from what is published. */
  canDiscard: boolean;
  discarding: boolean;
  onDiscard: () => void;
  /**
   * Save Draft, for a form that saves on demand (White Labelling). Left out
   * where each change saves at once (the field sections): no Save Draft.
   */
  save?: {
    /** The edits can be saved as the draft: there are some, and they are valid. */
    canSave: boolean;
    saving: boolean;
    onSave: () => void;
  };
}

/** `28 Oct 2026, 4:15 PM`, as the footer's live line shows a publish. */
function publishedOn(value: string): string {
  const time = formatTime12h(value)?.replace(/^0/, '');
  return `${formatDayShortMonthYear(value, { comma: false })}, ${time}`;
}

/** What the footer says about the changes, after the chip. */
function changesText(
  status: ConfigKeyStatus | undefined,
  dirty: boolean,
  drafts: boolean
) {
  if (dirty) return 'Unsaved changes';
  if (status && hasUnpublishedChanges(status)) {
    return drafts
      ? 'Draft saved, not yet published'
      : 'Changes saved, not yet published';
  }
  return 'No Published Changes';
}

/**
 * The design's form footer: the publish chip, whether there are changes,
 * the version the apps have ("Live v3 28 Oct 2026, 4:15 PM"), then
 * Discard Changes and, for a form that saves on demand, Save Draft. Saved
 * changes stay unpublished until Publish.
 */
export function SaveFooterComponent({
  status,
  dirty = false,
  canDiscard,
  discarding,
  onDiscard,
  save,
}: SaveFooterComponentProps) {
  const busy = Boolean(save?.saving) || discarding;
  const lastPublish = status?.lastPublish;

  return (
    <footer className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFE8FF] pt-4">
      <div className="flex items-center gap-4">
        {status && <SectionStatusChipComponent status={status} />}
        <div>
          <p className="text-sm font-bold text-[#18171B]">
            {changesText(status, dirty, save !== undefined)}
          </p>
          <p className="text-xs text-[#757889]">
            {lastPublish
              ? `Live v${lastPublish.version} · ${publishedOn(lastPublish.publishedAt)}`
              : 'No version is live yet'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onDiscard}
          disabled={!canDiscard || busy}
          title={canDiscard ? undefined : 'No changes to discard'}
          className="cursor-pointer text-sm font-bold text-[#450094] underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          {discarding ? 'Discarding…' : 'Discard Changes'}
        </button>
        {save && (
          <button
            type="button"
            onClick={save.onSave}
            disabled={!save.canSave || busy}
            title={dirty ? undefined : 'No changes to save'}
            className={PRIMARY_BUTTON}
          >
            {save.saving ? 'Saving draft…' : 'Save Draft'}
          </button>
        )}
      </div>
    </footer>
  );
}
