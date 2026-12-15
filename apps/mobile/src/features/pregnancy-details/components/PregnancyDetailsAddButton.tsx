import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * "+ Add" beside the other-risk box (Figma 1:22464, C9). Not AppButton: that
 * draws a 27dp label at 64dp tall; this one is 18 and stands exactly as tall
 * as the 60dp box beside it.
 */
interface PregnancyDetailsAddButtonProps {
  onPress: () => void;
  /** Placement only (margins) — never colors or sizing. */
  style?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsAddButton: React.FC<PregnancyDetailsAddButtonProps> = ({
  onPress,
  style,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale, cornerRadius } = useResponsive();
  const width = isTablet ? scale(121) : 121; // Figma 161

  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('pregnancyDetails.obstetric.a11y.addOtherRiskFactor')}
      activeOpacity={0.85}
      style={[styles.button, { width, borderRadius: cornerRadius }, style]}
    >
      <Text style={[styles.label, { fontSize: fs('input') }]}>
        {t('pregnancyDetails.obstetric.plusGlyph')} {t('pregnancyDetails.obstetric.add')}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Figma h 80 beside an 80 box; the box is a flat 60, so this is too.
  button: {
    height: dimens.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.buttonSecondaryBorderFigma,
  },

  // Figma SemiBold 18 #414651; 600 draws Bold.
  label: {
    color: colors.buttonSecondaryTextFigma,
    fontWeight: '600',
  },
});
