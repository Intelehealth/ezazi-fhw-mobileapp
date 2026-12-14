import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet } from 'react-native';
import dayjs from 'dayjs';

import { spacing } from '@/core/config/theme';
import { formatDate, isBsDefault, type CalendarSystem } from '@/core/utils/calendar';
import { nowMs } from '@/core/utils/datetime';

import { controlLook } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';
import { AppIcon } from './icons';
import { isIsoDate } from './pickers/calendarGrid';
import { DatePickerSheet } from './pickers/DatePickerSheet';
import { Text } from './Text';

interface DateFieldProps {
  /** The field's name for screen readers and the picker's title, e.g. "Date of delivery". */
  label: string;
  /** A Gregorian `YYYY-MM-DD`, or null. The caller turns it into the stored text (Android: dd/MM/yyyy). */
  value: string | null;
  onChange: (iso: string) => void;
  placeholder: string;
  /** Earliest and latest pickable day, `YYYY-MM-DD` (the config's date limits). */
  minDate?: string | null;
  maxDate?: string | null;
  /** Which calendar to draw and show; defaults to the client's (BS in Nepal). The value stays Gregorian. */
  calendar?: CalendarSystem;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  testID?: string;
}

/** A date field with a calendar icon that opens the month picker (Figma "Select Delivery date"). */
export const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  minDate,
  maxDate,
  calendar,
  error,
  disabled,
  readOnly,
  testID,
}) => {
  const sizes = useControlSizes();
  const [open, setOpen] = useState(false);
  const system: CalendarSystem = calendar ?? (isBsDefault() ? 'BS' : 'AD');
  const shown = isIsoDate(value) ? formatDate(value, system) : null;
  const look = controlLook({ disabled, error, focused: open }, sizes.skin);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: shown ?? placeholder }}
        accessibilityState={{ disabled: !!disabled || !!readOnly, expanded: open }}
        disabled={disabled || readOnly}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        style={[
          styles.field,
          {
            minHeight: sizes.height,
            borderRadius: sizes.radius,
            backgroundColor: look.background,
            borderColor: look.border,
            borderWidth: sizes.borderWidth,
            paddingHorizontal: sizes.padX,
            gap: sizes.iconGap,
          },
        ]}
      >
        <AppIcon name="calendar" color={sizes.iconColor} size={sizes.icon} />
        <Text numberOfLines={1} style={[styles.value, { fontSize: sizes.text, color: shown ? look.text : sizes.placeholderColor }]}>
          {shown ?? placeholder}
        </Text>
      </Pressable>
      {open && (
        <DatePickerSheet
          testID={testID ? `${testID}-picker` : undefined}
          title={label}
          value={isIsoDate(value) ? value : null}
          todayIso={dayjs(nowMs()).format('YYYY-MM-DD')}
          system={system}
          minDate={minDate}
          maxDate={maxDate}
          onSelect={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  value: {
    flex: 1,
  },
});
