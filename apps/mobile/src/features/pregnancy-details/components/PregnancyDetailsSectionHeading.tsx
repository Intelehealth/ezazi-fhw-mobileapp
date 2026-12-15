import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * A heading inside a step: an icon, then a caps title in the primary colour
 * ("RISK FACTORS", "LABOUR ONSET"; Figma 1:22464, 1:22741).
 */
interface PregnancyDetailsSectionHeadingProps {
  /** Sized and coloured by the caller. */
  icon: React.ReactNode;
  /** Uppercased by `textTransform`; the string table keeps its own case. */
  title: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsSectionHeading: React.FC<PregnancyDetailsSectionHeadingProps> = ({
  icon,
  title,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();
  const gap = isTablet ? scale(6) : 6; // Figma 8

  return (
    <View style={[styles.row, { gap }, containerStyle]}>
      {icon}
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: fs('successSectionTitle') }]}
      >
        {title}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Figma SemiBold 20 #2E1E91. Only Lato 400/700/900 load, so 600 draws Bold.
  title: {
    color: colors.primary,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});
