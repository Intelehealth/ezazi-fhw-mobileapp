import { useState } from 'react';
import { ConfirmDialogComponent } from '../common/confirm-dialog.component';
import { PRIMARY_BUTTON } from './admin-styles';
import type { ConfigKeyStatus } from '../../types/admin-config.types';

interface PublishButtonComponentProps {
  /** The section's title, for the confirmation. */
  sectionTitle: string;
  /** The section's publish state: Publish is offered only with changes waiting. */
  status: ConfigKeyStatus | undefined;
  statusFailed: boolean;
  /** Why Publish must wait though there are changes (unsaved edits, say). */
  blockedReason?: string;
  /** The screen is busy with something else (saving, discarding). */
  disabled?: boolean;
  publishing: boolean;
  onPublish: () => void;
}

/**
 * A section's Publish: offered only when the section has changes waiting,
 * with the reason on hover when it isn't, and a confirmation before it
 * releases them to the apps.
 */
export function PublishButtonComponent({
  sectionTitle,
  status,
  statusFailed,
  blockedReason,
  disabled = false,
  publishing,
  onPublish,
}: PublishButtonComponentProps) {
  const [confirming, setConfirming] = useState(false);
  /* Nothing to publish once the section's changes are out (the service would refuse). */
  const pending = status ? !status.published : false;
  const canPublish = pending && !blockedReason;

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={!canPublish || disabled || publishing}
        title={
          canPublish
            ? undefined
            : (blockedReason ??
              (statusFailed
                ? "Couldn't load the publish status"
                : 'No changes to publish'))
        }
        className={PRIMARY_BUTTON}
      >
        {publishing ? 'Publishing…' : 'Publish'}
      </button>

      {confirming && (
        <ConfirmDialogComponent
          message={`Publish the ${sectionTitle} changes? The apps get them on their next config download.`}
          cancelText="Cancel"
          confirmText="Publish"
          onClose={confirmed => {
            setConfirming(false);
            if (confirmed) onPublish();
          }}
        />
      )}
    </>
  );
}
