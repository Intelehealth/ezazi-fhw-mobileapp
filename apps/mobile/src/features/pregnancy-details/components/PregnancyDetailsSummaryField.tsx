import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * One label-over-value cell in a review card. A copy of the patient feature's
 * SummaryField. Formats nothing: the value arrives display-ready.
 */

/** What a cell draws when its value is empty or absent. */
export const NO_VALUE = '—';

interface PregnancyDetailsSummaryFieldProps {
  label: string;
  /** Display-ready, or absent. `undefined` and `''` both draw NO_VALUE. */
  value: string | undefined;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsSummaryField: React.FC<PregnancyDetailsSummaryFieldProps> = ({
  label,
  value,
  containerStyle,
}) => {
  const { fs } = useResponsive();

  // Written out, not `value || NO_VALUE`: a value of '0' must survive.
  const shown = value === undefined || value === '' ? NO_VALUE : value;

  return (
    <View style={containerStyle}>
      <Text style={[styles.label, { fontSize: fs('successFieldLabel') }]}>{label}</Text>
      <Text style={[styles.value, { fontSize: fs('successFieldValue') }]}>{shown}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  // Figma Bold 14 #7B7690, 0.99 tracking; uppercased here, not in the strings.
  label: {
    color: colors.registrationSubtitle,
    fontWeight: '700',
    letterSpacing: 0.99,
    textTransform: 'uppercase',
  },

  // Figma Bold 18 #171334. Wraps: no numberOfLines (risk factors run long).
  value: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
    marginTop: 3,
  },
});
