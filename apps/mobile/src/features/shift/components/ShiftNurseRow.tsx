import React from 'react';
import { ShiftPickCard } from './ShiftPickCard';

/**
 * One nurse card on Transfer Patients To: initials, name, role, unit and a
 * checkbox. Figma 172:5014. Only one nurse can be picked, so a screen reader
 * hears "radio" even though it looks like a checkbox.
 */
export interface ShiftNurseRowProps {
  name: string;
  /** For example "Staff Nurse". Left out, its line is not drawn. */
  role?: string;
  /** For example "Maternity Unit". Left out, its line is not drawn. */
  unit?: string;
  checked: boolean;
  onToggle?: () => void;
  testID?: string;
}

export const ShiftNurseRow: React.FC<ShiftNurseRowProps> = ({
  name,
  role,
  unit,
  checked,
  onToggle,
  testID,
}) => (
  <ShiftPickCard
    testID={testID}
    name={name}
    detail={role}
    tag={unit}
    checked={checked}
    accessibilityRole="radio"
    onToggle={onToggle}
  />
);
