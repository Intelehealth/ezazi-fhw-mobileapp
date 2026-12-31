import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShiftPickCard } from './ShiftPickCard';

/**
 * One patient card on End Shift: initials, name, ID, stage and a checkbox.
 * Figma 172:4964. The whole card is the checkbox: tapping it picks or unpicks.
 * The stage arrives ready; this card works nothing out.
 */
export interface ShiftPatientRowProps {
  name: string;
  /** The OpenMRS ID. Left out, its line is not drawn. */
  openmrsId?: string;
  /** Left out, its line is not drawn. */
  stage?: number;
  checked: boolean;
  onToggle?: () => void;
  testID?: string;
}

export const ShiftPatientRow: React.FC<ShiftPatientRowProps> = ({
  name,
  openmrsId,
  stage,
  checked,
  onToggle,
  testID,
}) => {
  const { t } = useTranslation();

  return (
    <ShiftPickCard
      testID={testID}
      name={name}
      detail={openmrsId}
      tag={stage !== undefined ? t('endShift.stage', { stage }) : undefined}
      checked={checked}
      accessibilityRole="checkbox"
      onToggle={onToggle}
    />
  );
};
