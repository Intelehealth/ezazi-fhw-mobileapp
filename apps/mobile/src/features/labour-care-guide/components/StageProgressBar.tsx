import React from 'react';
import { useTranslation } from 'react-i18next';
import { StageStepper } from '@/core/ui/StageStepper';
import { LABOUR_STAGES, type LabourStage } from '../domain/timeline.types';

interface StageProgressBarProps {
  activeStage: LabourStage;
}

/**
 * Four-segment stepper across the top of TimelineScreen — current stage highlighted (Figma 296:812).
 * The drawing is `core/ui/StageStepper` (shared with Delivery Details); this decides each step's state.
 */
export const StageProgressBar: React.FC<StageProgressBarProps> = ({ activeStage }) => {
  const { t } = useTranslation();
  const activeIndex = LABOUR_STAGES.indexOf(activeStage);

  return (
    <StageStepper
      steps={LABOUR_STAGES.map((stage, index) => ({
        key: stage,
        label: t('timeline.stageStep', { index: index + 1, label: t(`timeline.stages.${stage}`) }),
        state: index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending',
      }))}
    />
  );
};
