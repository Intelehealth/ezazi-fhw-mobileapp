import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';

/**
 * The Handover Successful popup after the transfer. Figma 172:4844: the green
 * tick (the same as every other success dialog), the line with the nurse's
 * name and one full-width Logout. A ✕ only when the caller gives `onClose`.
 */
export interface HandoverSuccessDialogProps {
  visible: boolean;
  nurseName: string;
  onLogout: () => void;
  /** The ✕ and the device Back button. Left out, there is no ✕ and Back does nothing. */
  onClose?: () => void;
  testID?: string;
}

export const HandoverSuccessDialog: React.FC<HandoverSuccessDialogProps> = ({
  visible,
  nurseName,
  onLogout,
  onClose,
  testID,
}) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="success"
      title={t('endShift.successTitle')}
      message={t('endShift.successMessage', { name: nurseName })}
      confirmLabel={t('endShift.logout')}
      onConfirm={onLogout}
      onClose={onClose}
      testID={testID}
    />
  );
};
