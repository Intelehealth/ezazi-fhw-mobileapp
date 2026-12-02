import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * One label-over-value pair on the patient detail screen — six of these fill
 * the personal card, six the address card.
 *
 * NOT FieldLabel. That one carries `marginTop: dimens.fieldGap` (20) and
 * `marginBottom: dimens.labelGap` (6), because on the registration form the
 * gap between field blocks lives on the label. Here the gaps belong to the
 * grid, so borrowing it would import a 20dp top margin into every cell. The
 * label is written inline instead.
 *
 * Formats nothing — `value` arrives display-ready.
 */
interface SummaryFieldProps {
  label: string;
  /** Already formatted. An absent value is the caller's em dash, never ''. */
  value: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SummaryField: React.FC<SummaryFieldProps> = ({
  label,
  value,
  containerStyle,
}) => {
  const { fs } = useResponsive();

  return (
    <View style={containerStyle}>
      <Text style={[styles.label, { fontSize: fs('successFieldLabel') }]}>{label}</Text>
      <Text style={[styles.value, { fontSize: fs('successFieldValue') }]}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  // Figma 1:22972: Lato Bold 14 @800dp, #7B7690, 0.99 tracking. Uppercased
  // here and not in the string table, so the same key still reads correctly
  // in a script that has no upper case — the rule FieldLabel already follows.
  label: {
    color: colors.registrationSubtitle,
    fontWeight: '700',
    letterSpacing: 0.99,
    textTransform: 'uppercase',
  },

  // Figma: Lato Bold 18 @800dp, #171334. `primaryTextFigma` is #17133B — one
  // hex digit away, and what the screen title reads too (theme.ts A1 note).
  //
  // No `numberOfLines`, and none to be added: ADDRESS is full width and long,
  // so it has to wrap. Truncating a patient's address is worse than a taller
  // cell. The 3dp gap is the frame's.
  value: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
    marginTop: 3,
  },
});
