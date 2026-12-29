import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { ProgressBar } from '@/core/ui/ProgressBar';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The Transferring Patients popup while the handover runs. Figma 172:4750:
 * title, line and a progress bar, no buttons. The caller supplies `progress`
 * (0 to 1). With no `onClose` there is no ✕ and Back does nothing.
 */
export interface TransferringDialogProps {
  visible: boolean;
  /** 0 to 1; values outside are clamped. */
  progress: number;
  /** The ✕ and the device Back button. Left out, the person cannot close it. */
  onClose?: () => void;
  testID?: string;
}

export const TransferringDialog: React.FC<TransferringDialogProps> = ({
  visible,
  progress,
  onClose,
  testID,
}) => {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      visible={visible}
      tone="info"
      title={t('endShift.transferringTitle')}
      message={t('endShift.transferringMessage')}
      onClose={onClose}
      testID={testID}
    >
      <ProgressBar progress={progress} testID={SHIFT_TEST_IDS.transferring.bar} />
    </ConfirmDialog>
  );
};
