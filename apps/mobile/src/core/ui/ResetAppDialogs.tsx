import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from './ConfirmDialog';
import { ProgressBar } from './ProgressBar';
import type { ResetStatus } from '@/core/session/resetApp.store';

export interface ResetAppDialogsProps {
  status: ResetStatus;
  /** 0 to 1 while the sync runs. */
  progress: number;
  /** True once Exit App was tapped: the wipe runs, so nothing closes and Exit App is greyed out. */
  exiting: boolean;
  /** Sync & Exit, and Retry Sync. */
  onSync: () => void;
  /** Exit App: delete everything and leave the app. */
  onExit: () => void;
  /** Go Back, Cancel, the ✕ and the device Back button: close; nothing is deleted. */
  onDismiss: () => void;
}

/**
 * One dialog per Reset app status, as Figma draws the flow (172:4610, 172:4722, 172:4775,
 * 172:4876, 172:4807). Drawn only: the caller passes the store's state and the taps. Figma's
 * first note says nothing is deleted; Reset app deletes everything (Arpan, 2026-12-29).
 */
export const ResetAppDialogs: React.FC<ResetAppDialogsProps> = ({
  status,
  progress,
  exiting,
  onSync,
  onExit,
  onDismiss,
}) => {
  const { t } = useTranslation();
  // While the wipe runs: no ✕, no Cancel, and Back does nothing.
  const close = exiting ? undefined : onDismiss;

  return (
    <>
      <ConfirmDialog
        visible={status === 'asking'}
        tone="info"
        title={t('resetApp.askTitle')}
        message={t('resetApp.askMessage')}
        note={t('resetApp.askNote')}
        cancelLabel={t('resetApp.goBack')}
        onCancel={onDismiss}
        confirmLabel={t('resetApp.syncAndExit')}
        onConfirm={onSync}
        testID="reset-app-ask"
      />
      <ConfirmDialog
        visible={status === 'syncing'}
        tone="info"
        title={t('resetApp.syncingTitle')}
        message={t('resetApp.syncingMessage')}
        note={t('resetApp.syncingNote')}
        onClose={onDismiss}
        testID="reset-app-syncing"
      >
        <ProgressBar progress={progress} testID="reset-app-progress" />
      </ConfirmDialog>
      <ConfirmDialog
        visible={status === 'synced'}
        tone="success"
        title={t('resetApp.syncedTitle')}
        message={t('resetApp.syncedMessage')}
        confirmLabel={t('resetApp.exitApp')}
        onConfirm={onExit}
        confirmDisabled={exiting}
        onClose={close}
        testID="reset-app-synced"
      />
      <ConfirmDialog
        visible={status === 'syncFailed'}
        tone="error"
        title={t('resetApp.failedTitle')}
        message={t('resetApp.failedMessage')}
        note={t('resetApp.failedNote')}
        cancelLabel={t('common.cancel')}
        onCancel={onDismiss}
        confirmLabel={t('resetApp.retrySync')}
        onConfirm={onSync}
        testID="reset-app-failed"
      />
      <ConfirmDialog
        visible={status === 'nothingToSync'}
        tone="success"
        title={t('resetApp.nothingTitle')}
        message={t('resetApp.nothingMessage')}
        cancelLabel={t('common.cancel')}
        onCancel={close}
        confirmLabel={t('resetApp.exitApp')}
        onConfirm={onExit}
        confirmDisabled={exiting}
        testID="reset-app-nothing"
      />
    </>
  );
};
