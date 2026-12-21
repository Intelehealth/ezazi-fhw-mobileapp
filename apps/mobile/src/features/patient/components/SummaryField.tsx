import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * One label-over-value pair on the patient detail screens — six of these fill
 * the personal card, six the address card.
 *
 * NOT FieldLabel. That one carries `marginTop: dimens.fieldGap` (20) and
 * `marginBottom: dimens.labelGap` (6), because on the registration form the
 * gap between field blocks lives on the label. Here the gaps belong to the
 * grid, so borrowing it would import a 20dp top margin into every cell. The
 * label is written inline instead.
 *
 * FORMATS NOTHING, STILL. `value` arrives display-ready: a stored date comes
 * out in its stored shape, because turning one into a display date belongs to
 * the mapper that reads the database, not to a leaf.
 *
 * The one thing it does draw of its own is the empty state — see NO_VALUE. An
 * empty state is not formatting: it is what the component shows when it has
 * nothing to show, and that belongs to the component that draws the thing.
 * This supersedes the earlier rule that the screen owns the dash and passes
 * it down; with two screens and two section components that helper would have
 * had to be threaded through four files or written twice.
 */

/**
 * What a field draws when it has nothing to draw — both when there is no row
 * behind it at all and when the row's value is empty.
 *
 * ONE MARK FOR BOTH, deliberately (Arpan, 2026-12-06, off a device). An empty
 * line under a label does not read as "this patient has no postal code", it
 * reads as something that failed to render, and the two cases a reader cannot
 * tell apart are not worth distinguishing on screen. The dash says the field
 * was looked at and there is nothing in it.
 *
 * Exported: the identity card's name line draws the same mark.
 */
export const NO_VALUE = '—';

interface SummaryFieldProps {
  label: string;
  /** Display-ready, or absent. `undefined` and `''` both draw NO_VALUE. */
  value: string | undefined;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SummaryField: React.FC<SummaryFieldProps> = ({
  label,
  value,
  containerStyle,
}) => {
  const { fs } = useResponsive();

  /**
   * Written out rather than `value || NO_VALUE` so it does not read as a
   * falsy-value trap. The only falsy string is '', so the short form behaves
   * identically today — but an age of '0' for a newborn must survive this,
   * and the longhand says so where the next reader will look.
   */
  const shown = value === undefined || value === '' ? NO_VALUE : value;

  return (
    <View style={containerStyle}>
      <Text style={[styles.label, { fontSize: fs('successFieldLabel') }]}>{label}</Text>
      <Text style={[styles.value, { fontSize: fs('successFieldValue') }]}>{shown}</Text>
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
  // hex digit away, and what the screen title reads too. No token of its own.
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
