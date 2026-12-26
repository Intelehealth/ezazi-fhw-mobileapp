import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';

/**
 * The legacy logout question (HomeActivity.java:1579-1583): no title, Cancel
 * and Yes. Back cancels; a tap outside does nothing (BaseDialogFragment.java:77).
 * Drawn on ConfirmDialog in the warning tone, so the menu's three dialogs look
 * alike; its ✕ cancels too.
 */
interface LogoutDialogProps {
  visible: boolean;
  /** "Yes" — the only way to log out. */
  onConfirm: () => void;
  /** "Cancel", the ✕ and hardware back. */
  onDismiss: () => void;
}

export const LogoutDialog: React.FC<LogoutDialogProps> = ({ visible, onConfirm, onDismiss }) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="warning"
      title=""
      message={t('home.logoutConfirm')}
      cancelLabel={t('common.cancel')}
      onCancel={onDismiss}
      confirmLabel={t('home.yes')}
      onConfirm={onConfirm}
      testID="logout-dialog"
    />
  );
};
