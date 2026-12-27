import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The legacy exit question, asked when Back is pressed on Home
 * (HomeActivity.java:813-818). It is the same dialog as the logout question:
 * no title, Cancel and Yes, and Back cancels. Drawn like LogoutDialog, on
 * ConfirmDialog in the warning tone; its ✕ cancels too.
 */
interface ExitAppDialogProps {
  visible: boolean;
  /** "Yes": the screen sends the app to the background. */
  onConfirm: () => void;
  /** "Cancel", the ✕ and hardware back. */
  onDismiss: () => void;
}

export const ExitAppDialog: React.FC<ExitAppDialogProps> = ({ visible, onConfirm, onDismiss }) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="warning"
      title=""
      message={t('home.exitConfirm')}
      cancelLabel={t('common.cancel')}
      onCancel={onDismiss}
      confirmLabel={t('home.yes')}
      onConfirm={onConfirm}
      testID={HOME_TEST_IDS.exitDialog.dialog}
    />
  );
};
