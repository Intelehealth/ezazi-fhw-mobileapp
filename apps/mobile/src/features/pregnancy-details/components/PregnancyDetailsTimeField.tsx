import React, { useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { formatStoredTime } from '@/core/utils/datetime';
import { ClockCircleIcon } from './icons/ClockCircleIcon';
import { PregnancyDetailsPickerTrigger } from './PregnancyDetailsPickerTrigger';

/**
 * A time field: tap to open the native 24-hour dialog, set to now as the legacy
 * dialog is. Holds the legacy `"HH:mm "` (trailing space kept), shows `HH:mm`.
 * On Android, mounting the picker opens the dialog; it unmounts once answered.
 */
interface PregnancyDetailsTimeFieldProps {
  /** Title case; also the a11y name. */
  label: string;
  optional?: boolean;
  /** Stored `"HH:mm "`, or ''. */
  value: string;
  onChange: (stored: string) => void;
  placeholder: string;
  error?: string;
  /** Placement only (margins), never colours or sizes. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsTimeField: React.FC<PregnancyDetailsTimeFieldProps> = ({
  label,
  optional,
  value,
  onChange,
  placeholder,
  error,
  containerStyle,
}) => {
  const { isTablet, scale } = useResponsive();
  const [openedAt, setOpenedAt] = useState<Date | null>(null); // set while the dialog is open
  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

  return (
    <View style={containerStyle}>
      <PregnancyDetailsPickerTrigger
        label={label}
        optional={optional}
        value={value.trim()}
        placeholder={placeholder}
        leftIcon={<ClockCircleIcon size={iconSize} color={colors.registrationIcon} />}
        error={error}
        onPress={() => setOpenedAt(new Date())}
      />

      {openedAt !== null && (
        <DateTimePicker
          value={openedAt}
          mode="time"
          is24Hour
          display="default"
          onValueChange={(_event, picked) => {
            setOpenedAt(null);
            onChange(formatStoredTime(picked));
          }}
          onDismiss={() => setOpenedAt(null)}
        />
      )}
    </View>
  );
};
