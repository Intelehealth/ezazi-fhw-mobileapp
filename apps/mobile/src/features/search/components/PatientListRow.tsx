import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ObservationPillKind } from '../domain/searchPatient.types';
import { ObservationPill } from './ObservationPill';
import { PatientAvatar } from './PatientAvatar';

/**
 * One patient card in a Search Patient list: the initials circle, the patient's
 * name and the chevron.
 *
 * NO `accessibilityLabel` on the card. The row is a button, and leaving it
 * unnamed lets the reader speak each line inside it — which is the whole point
 * of a card that carries an ID line, a stage line and a pill.
 *
 * TRANSLATES NOTHING: every line arrives as a finished string.
 */
interface PatientListRowProps {
  /** Already translated/formatted. */
  name: string;
  /** Already formatted — "ID-123 · 28 yrs · Bed 4". */
  meta: string;
  /**
   * Already formatted — "Stage 1 · Active labour". ABSENT, not an empty
   * string: the text column has a gap, so an empty Text leaves a hole under
   * the meta line (PatientDetailHeader.tsx:60 keeps the same contract).
   */
  statusLine?: string;
  /**
   * Absent draws NO right column at all, so it takes no width — Android's
   * View.GONE, not INVISIBLE. The text column then fills the card.
   */
  pill?: ObservationPillKind;
  /** Already formatted — "Due at 2:30 PM". Sits under the pill. */
  dueLine?: string;
  onPress: () => void;
}

export const PatientListRow: React.FC<PatientListRowProps> = ({
  name,
  meta,
  statusLine,
  pill,
  dueLine,
  onPress,
}) => {
  const { fs, isTablet, scale, cornerRadius } = useResponsive();

  const padding = isTablet
    ? scale(dimens.patientCardPadding.tablet)
    : dimens.patientCardPadding.phone;

  const chevron = isTablet
    ? scale(dimens.patientListChevron.tablet)
    : dimens.patientListChevron.phone;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, { borderRadius: cornerRadius, padding, gap: padding }]}
    >
      <PatientAvatar name={name} />

      {/* Figma 3. */}
      <View style={[styles.textColumn, { gap: isTablet ? scale(2.25) : 2 }]}>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.name, { fontSize: fs('successPatientName') }]}
        >
          {name}
        </Text>

        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.meta, { fontSize: fs('patientListMeta') }]}
        >
          {meta}
        </Text>

        {statusLine === undefined ? null : (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.statusLine, { fontSize: fs('patientListStatus') }]}
          >
            {statusLine}
          </Text>
        )}
      </View>

      {(pill !== undefined || dueLine !== undefined) && (
        <View style={styles.rightColumn}>
          {pill !== undefined && <ObservationPill kind={pill} />}

          {dueLine !== undefined && (
            <Text
              numberOfLines={1}
              style={[styles.dueLine, { fontSize: fs('patientListMeta') }]}
            >
              {dueLine}
            </Text>
          )}
        </View>
      )}

      <AppIcon name="chevronRight" size={chevron} color={colors.primary} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
  },

  textColumn: {
    flex: 1,
  },

  name: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
    letterSpacing: -0.17,
  },

  meta: {
    color: colors.patientListMeta,
    fontWeight: '400',
  },

  // No fixed width or height: it stretches to the card's height, so the pill
  // sits at the top and the due line at the bottom.
  rightColumn: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },

  statusLine: {
    color: colors.primary,
    fontWeight: '700',
    letterSpacing: 0.24,
  },

  // No lineHeight: it sits at the bottom of the right column, and a line box
  // taller than the text would push it off the card's bottom edge.
  dueLine: {
    color: colors.patientListDue,
    fontWeight: '400',
    textAlign: 'right',
  },
});
