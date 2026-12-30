import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet } from 'react-native';

import { spacing } from '@/core/config/theme';
import { format24HourTime } from '@/core/utils/calendar';
import { nowMs } from '@/core/utils/datetime';

import { controlLook } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';
import { AppIcon } from './icons';
import { TimePickerSheet } from './pickers/TimePickerSheet';
import { Text } from './Text';

interface TimeFieldProps {
  /** The field's name for screen readers and the picker's title, e.g. "Time of delivery". */
  label: string;
  /** 24-hour `HH:mm` (Android's stored form), or null. */
  value: string | null;
  onChange: (time: string) => void;
  placeholder: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  testID?: string;
}

/** A time field with a clock icon that opens the 24-hour picker (Figma "Select time of delivery"). */
export const TimeField: React.FC<TimeFieldProps> = ({ label, value, onChange, placeholder, error, disabled, readOnly, testID }) => {
  const sizes = useControlSizes();
  const [open, setOpen] = useState(false);
  const look = controlLook({ disabled, error, focused: open }, sizes.skin);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value ?? placeholder }}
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
        <AppIcon name="clock" color={sizes.iconColor} size={sizes.icon} />
        <Text numberOfLines={1} style={[styles.value, { fontSize: sizes.text, color: value ? look.text : sizes.placeholderColor }]}>
          {value ?? placeholder}
        </Text>
      </Pressable>
      {open && (
        <TimePickerSheet
          testID={testID ? `${testID}-picker` : undefined}
          title={label}
          value={value}
          startAt={format24HourTime(nowMs())}
          onSelect={(time) => {
            onChange(time);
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
