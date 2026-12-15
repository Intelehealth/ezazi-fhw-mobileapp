import React from 'react';
import { useTranslation } from 'react-i18next';

import { StageStepper, type StageStep } from '@/core/ui/StageStepper';
import { logger } from '@/core/utils/logger';

import { useDeliveryHeaderViewModel } from '../stores/useDeliveryHeaderViewModel';
import { DeliveryHeader } from './DeliveryHeader';
import { useDeliveryChrome } from './useDeliveryChrome';

// The strip: Stage 1 and Stage 2 are behind the nurse, Delivery Outcome is the form, Very Early PP waits for the save.
const STEP_STATES: readonly StageStep['state'][] = ['done', 'done', 'active', 'pending'];
const STEP_KEYS = ['stage1', 'stage2', 'delivery', 'earlyPostpartum'] as const;

interface DeliveryAppBarProps {
  visitUuid: string;
  /** The ✕: the navigator's back, which the screen's leave guard stops to ask first. */
  onClose: () => void;
}

/**
 * The delivery form's app bar (Figma "Delivery Details" 1:10966), mounted by the navigator (MOBILE_STACK §3.1 preset
 * `deliveryAppBar`), never by the screen: the patient for the route's visit, the shortcuts, the ✕ and the four-step
 * strip, which gives way with the keyboard up or sideways (`useDeliveryChrome`, as the screen's title).
 */
export const DeliveryAppBar: React.FC<DeliveryAppBarProps> = ({ visitUuid, onClose }) => {
  const { t } = useTranslation();
  const patient = useDeliveryHeaderViewModel(visitUuid);
  const { compactChrome } = useDeliveryChrome();

  const steps: StageStep[] = STEP_KEYS.map((key, index) => ({
    key,
    label: t('timeline.stageStep', { index: index + 1, label: t(`timeline.stages.${key}`) }),
    state: STEP_STATES[index]!,
  }));

  return (
    <DeliveryHeader
      patient={patient}
      onClose={onClose}
      // The Timeline's shortcuts only log today: the Labour Care Guide and Postpartum Report screens are not built.
      onViewLcg={() => logger.debug('[deliveryHeader] View LCG tapped')}
      onViewPostpartumReport={() => logger.debug('[deliveryHeader] Postpartum Report tapped')}
    >
      {!compactChrome && <StageStepper steps={steps} look="delivery" />}
    </DeliveryHeader>
  );
};
