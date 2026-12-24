import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from './ConfirmDialog';
import { ProgressDialog } from './ProgressDialog';
import type { ResetStatus } from '@/core/session/resetApp.store';

export interface ResetAppDialogsProps {
  status: ResetStatus;
  /** "Yes" on the are-you-sure question: reset. */
  onConfirm: () => void;
  /** OK, Cancel, ✕ and Back on the dialogs that have them: close without resetting. */
  onDismiss: () => void;
}

/**
 * One view per Reset app status, each as the legacy shows it
 * (HomeActivity.java:426-429, 1521-1546, 1989-2004). Drawn only: the caller
 * passes the store's status and the taps.
 */
export const ResetAppDialogs: React.FC<ResetAppDialogsProps> = ({ status, onConfirm, onDismiss }) => {
  const { t } = useTranslation();

  return (
    <>
      <ConfirmDialog
        visible={status === 'offline'}
        tone="warning"
        title={t('resetApp.networkErrorTitle')}
        message={t('resetApp.networkError')}
        confirmLabel={t('resetApp.ok')}
        onConfirm={onDismiss}
        cancelLabel={t('common.cancel')}
        onCancel={onDismiss}
        testID="reset-app-offline"
      />
      <ConfirmDialog
        visible={status === 'sendFailed'}
        tone="warning"
        title={t('resetApp.syncFailedTitle')}
        message={t('resetApp.syncFailed')}
        confirmLabel={t('resetApp.ok')}
        onConfirm={onDismiss}
        cancelLabel={t('common.cancel')}
        onCancel={onDismiss}
        testID="reset-app-send-failed"
      />
      {/* The legacy asks this one without a title. */}
      <ConfirmDialog
        visible={status === 'confirming'}
        tone="warning"
        title=""
        message={t('resetApp.confirm')}
        confirmLabel={t('resetApp.yes')}
        onConfirm={onConfirm}
        cancelLabel={t('common.cancel')}
        onCancel={onDismiss}
        testID="reset-app-confirm"
      />
      <ProgressDialog
        visible={status === 'sending'}
        message={t('resetApp.syncing')}
        testID="reset-app-sending"
      />
      <ProgressDialog
        visible={status === 'resetting'}
        message={t('resetApp.resetting')}
        testID="reset-app-resetting"
      />
    </>
  );
};
