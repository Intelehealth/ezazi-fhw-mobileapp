import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { UnreadIcon } from './icons/UnreadIcon';

/**
 * One risk-factor pill (Figma 1:22464, 1:22667). Unselected: "+" and grey text
 * on white. Selected: a white tick and white text on the primary fill. Typed
 * "other" factors use it too, always selected.
 */
interface PregnancyDetailsRiskChipProps {
  /** The stored label, shown as is. */
  label: string;
  selected: boolean;
  onPress: () => void;
}

export const PregnancyDetailsRiskChip: React.FC<PregnancyDetailsRiskChipProps> = ({
  label,
  selected,
  onPress,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const height = isTablet ? scale(39) : 39; // Figma 52
  const paddingHorizontal = isTablet ? scale(13.5) : 13.5; // Figma 18
  const gapBase = selected ? 6 : 6.75; // Figma 8 selected, 9 unselected
  const gap = isTablet ? scale(gapBase) : gapBase;
  const tickSize = isTablet ? scale(17.25) : 17.25; // Figma 23
  const textSize = { fontSize: fs('patientListStatus') }; // Figma 16

  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(
        selected
          ? 'pregnancyDetails.obstetric.a11y.removeRiskFactor'
          : 'pregnancyDetails.obstetric.a11y.addRiskFactor',
        { risk: label },
      )}
      accessibilityState={{ selected }}
      activeOpacity={0.85}
      style={[
        styles.chip,
        { height, paddingHorizontal, gap },
        selected ? styles.chipSelected : styles.chipUnselected,
      ]}
    >
      {selected ? (
        <UnreadIcon size={tickSize} color={colors.white} />
      ) : (
        <Text style={[styles.text, textSize]}>{t('pregnancyDetails.obstetric.plusGlyph')}</Text>
      )}
      <Text style={[styles.text, selected && styles.textSelected, textSize]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Border 1.6 in both states, so a tap never shifts the row.
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999, // Figma radius 999, a pill
    borderWidth: 1.6,
  },

  chipUnselected: {
    backgroundColor: colors.white,
    borderColor: colors.borderFigma,
  },

  // Figma has no border here; a border in the fill colour looks the same.
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  // Figma Bold 16 #615D75.
  text: {
    color: colors.registrationSuffix,
    fontWeight: '700',
  },

  textSelected: {
    color: colors.white,
  },
});
