import { PRIMARY_BUTTON } from './admin-styles';
import { SectionStatusChipComponent } from './section-status.component';
import {
  formatDayShortMonthYear,
  formatTime12h,
} from '../../utils/date-format';
import type { ConfigKeyStatus } from '../../types/admin-config.types';

interface SaveFooterComponentProps {
  /** The section's publish state; nothing shows on the left until it loads. */
  status: ConfigKeyStatus | undefined;
  /** The form differs from what is saved. */
  dirty: boolean;
  /** There are unsaved edits, or a saved draft that differs from what is published. */
  canDiscard: boolean;
  /** The edits can be saved as the draft: there are some, and they are valid. */
  canSave: boolean;
  saving: boolean;
  discarding: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

/** `28 Oct 2026, 4:15 PM`, as the footer's live line shows a publish. */
function publishedOn(value: string): string {
  const time = formatTime12h(value)?.replace(/^0/, '');
  return `${formatDayShortMonthYear(value, { comma: false })}, ${time}`;
}

/** What the footer says about the changes, after the chip. */
function changesText(status: ConfigKeyStatus | undefined, dirty: boolean) {
  if (dirty) return 'Unsaved changes';
  if (status && !status.published) return 'Draft saved, not yet published';
  return 'No Published Changes';
}

/**
 * The design's form footer: the publish chip, whether there are changes,
 * the version the apps have ("Live v3 28 Oct 2026, 4:15 PM"), then
 * Discard Changes and Save Draft. Saved changes stay a draft until Publish.
 */
export function SaveFooterComponent({
  status,
  dirty,
  canDiscard,
  canSave,
  saving,
  discarding,
  onDiscard,
  onSave,
}: SaveFooterComponentProps) {
  const busy = saving || discarding;
  const lastPublish = status?.lastPublish;

  return (
    <footer className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFE8FF] pt-4">
      <div className="flex items-center gap-4">
        {status && <SectionStatusChipComponent status={status} />}
        <div>
          <p className="text-sm font-bold text-[#18171B]">
            {changesText(status, dirty)}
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
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave || busy}
          title={dirty ? undefined : 'No changes to save'}
          className={PRIMARY_BUTTON}
        >
          {saving ? 'Saving draft…' : 'Save Draft'}
        </button>
      </div>
    </footer>
  );
}
