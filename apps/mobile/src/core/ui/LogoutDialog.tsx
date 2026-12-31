import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';

/**
 * The logout question as Figma draws it: the logout arrow on the lavender badge, "Logout of eZazi?",
 * a line on what stays on the device, then Go Back and Logout. The ✕ and Back go back too; a tap
 * outside does nothing. Logout deletes no data (ARCHITECTURE_RULES §6).
 */
interface LogoutDialogProps {
  visible: boolean;
  /** "Logout" — the only way to log out. */
  onConfirm: () => void;
  /** "Go Back", the ✕ and hardware back. */
  onDismiss: () => void;
}

export const LogoutDialog: React.FC<LogoutDialogProps> = ({ visible, onConfirm, onDismiss }) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="info"
      icon="login"
      title={t('home.logoutTitle')}
      message={t('home.logoutMessage')}
      cancelLabel={t('home.logoutGoBack')}
      onCancel={onDismiss}
      confirmLabel={t('home.logoutButton')}
      onConfirm={onConfirm}
      testID="logout-dialog"
    />
  );
};
