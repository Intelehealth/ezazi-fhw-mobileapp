import React, { useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { AppDatePicker } from '@/core/ui/AppDatePicker';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { formatFieldDate } from '@/core/utils/calendar';
import { formatStoredDate, parseStoredDate } from '@/core/utils/datetime';
import { CalendarIcon } from './icons/CalendarIcon';
import { PregnancyDetailsPickerTrigger } from './PregnancyDetailsPickerTrigger';

/**
 * A date field: tap to pick a day up to today in AppDatePicker. Holds the legacy
 * `dd/MM/yyyy`, shows `DD-MM-YY`. Any earlier day can be picked; the form's rules
 * give the legacy errors for days out of range (C7).
 */
interface PregnancyDetailsDateFieldProps {
  /** Title case; also the a11y name. */
  label: string;
  optional?: boolean;
  /** Stored `dd/MM/yyyy`, or ''. */
  value: string;
  onChange: (stored: string) => void;
  placeholder: string;
  error?: string;
  /** Placement only (margins), never colours or sizes. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** One far floor for every date: the legacy picker has none (CalendarDialog.java:41). */
const PICKER_FLOOR = new Date(2000, 0, 1);
/** The picker's own header; the field's text comes from formatFieldDate. */
const PICKER_HEADER_FORMAT = 'DD-MM-YY';

export const PregnancyDetailsDateField: React.FC<PregnancyDetailsDateFieldProps> = ({
  label,
  optional,
  value,
  onChange,
  placeholder,
  error,
  containerStyle,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const [pickerVisible, setPickerVisible] = useState(false);
  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

  return (
    <View style={containerStyle}>
      <PregnancyDetailsPickerTrigger
        label={label}
        optional={optional}
        value={formatFieldDate(value)}
        placeholder={placeholder}
        leftIcon={<CalendarIcon size={iconSize} color={colors.registrationIcon} />}
        error={error}
        onPress={() => setPickerVisible(true)}
      />

      <AppDatePicker
        visible={pickerVisible}
        value={parseStoredDate(value)}
        onChange={(date) => onChange(formatStoredDate(date))}
        onClose={() => setPickerVisible(false)}
        minDate={PICKER_FLOOR}
        maxDate={new Date()}
        displayFormat={PICKER_HEADER_FORMAT}
        cancelLabel={t('pregnancyDetails.common.cancel')}
        confirmLabel={t('pregnancyDetails.common.confirm')}
      />
    </View>
  );
};
