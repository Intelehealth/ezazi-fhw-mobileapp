import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';

/**
 * The legacy's "Internet connection lost!" dialog, shown when End Shift is tapped
 * offline (HomeActivity.java:2323-2334): a title, the message and one "Ok" button,
 * and Back closes it. Drawn like the other menu dialogs, on ConfirmDialog in the
 * warning tone; its ✕ closes it too.
 */
interface EndShiftOfflineDialogProps {
  visible: boolean;
  /** "Ok", the ✕ and hardware back. */
  onClose: () => void;
}

export const EndShiftOfflineDialog: React.FC<EndShiftOfflineDialogProps> = ({
  visible,
  onClose,
}) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="warning"
      title={t('menu.endShiftOfflineTitle')}
      message={t('menu.endShiftOfflineMessage')}
      confirmLabel={t('menu.endShiftOfflineOk')}
      onConfirm={onClose}
      onClose={onClose}
      testID="end-shift-offline-dialog"
    />
  );
};
