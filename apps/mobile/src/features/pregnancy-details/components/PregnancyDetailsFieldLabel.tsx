import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * A Pregnancy Details field label: uppercase Lato Bold, then "(optional)" where
 * the Figma shows it. A copy of registration's FieldLabel (eslint keeps features
 * apart) without the asterisk: the Figma marks optional fields, not required ones.
 */
interface PregnancyDetailsFieldLabelProps {
  /** Title case, as the string table stores it. */
  label: string;
  /** Adds " (optional)", not uppercased. */
  optional?: boolean;
}

/** Figma 8 (label to box) and 24 (between rows), ÷ 1.3333. */
const LABEL_GAP = 6;
const ROW_GAP = 18;

export const PregnancyDetailsFieldLabel: React.FC<PregnancyDetailsFieldLabelProps> = ({
  label,
  optional = false,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const gaps = {
    marginTop: isTablet ? scale(ROW_GAP) : ROW_GAP,
    marginBottom: isTablet ? scale(LABEL_GAP) : LABEL_GAP,
  };

  return (
    <Text style={[styles.label, gaps, { fontSize: fs('label') }]}>
      {label}
      {optional && (
        <Text style={styles.optional}>{` ${t('pregnancyDetails.common.optional')}`}</Text>
      )}
    </Text>
  );
};

const styles = StyleSheet.create({
  // Figma: Lato Bold 18 @800, #4A4665, 0.84 tracking. Registration's 0.5 is kept.
  label: {
    color: colors.fieldLabel,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  // Figma writes "(optional)" in lower case. Weight repeats: core/ui/Text reads each Text's own.
  optional: {
    fontWeight: '700',
    textTransform: 'none',
  },
});
