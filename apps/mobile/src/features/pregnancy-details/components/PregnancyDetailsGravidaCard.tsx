import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { pregnancyDetailsColors } from './pregnancyDetailsColors';

/**
 * The worked-out gravida (Figma 1:22455): title and caption on the left, the
 * value in a white box on the right. Read-only. The gravida rule's error
 * shows under the card, the way a field shows its own.
 */
interface PregnancyDetailsGravidaCardProps {
  /** Display-ready, e.g. '1' from `computeGravida`. */
  value: string;
  error?: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsGravidaCard: React.FC<PregnancyDetailsGravidaCardProps> = ({
  value,
  error,
  containerStyle,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale, cornerRadius } = useResponsive();
  const radius = isTablet ? scale(13.5) : 13.5; // Figma 18
  const paddingHorizontal = isTablet ? scale(15) : 15; // Figma 20
  const paddingVertical = isTablet ? scale(13.5) : 13.5; // Figma 18
  const gap = isTablet ? scale(13.5) : 13.5; // Figma 18
  const textGap = isTablet ? scale(3) : 3; // Figma 4
  const boxWidth = isTablet ? scale(57) : 57; // Figma 76
  const boxHeight = isTablet ? scale(48) : 48; // Figma 64

  return (
    <View style={containerStyle}>
      <View
        testID="pregnancy-details-gravida-card"
        style={[
          styles.card,
          { borderRadius: radius, paddingHorizontal, paddingVertical, gap },
          error ? styles.cardError : undefined,
        ]}
      >
        <View style={[styles.textColumn, { gap: textGap }]}>
          <Text style={[styles.title, { fontSize: fs('label') }]}>
            {t('pregnancyDetails.obstetric.gravida')}
          </Text>
          <Text style={[styles.caption, { fontSize: fs('patientListStatus') }]}>
            {t('pregnancyDetails.obstetric.gravidaHint')}
          </Text>
        </View>

        <View
          style={[
            styles.valueBox,
            { width: boxWidth, height: boxHeight, borderRadius: cornerRadius },
          ]}
        >
          <Text style={[styles.value, { fontSize: fs('registrationTitle') }]}>{value}</Text>
        </View>
      </View>

      {error ? <Text style={[styles.errorText, { fontSize: fs('error') }]}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: pregnancyDetailsColors.tintedFill,
    borderWidth: 1,
    borderColor: colors.borderFigma,
  },

  // A field's error turns its border red too (RegistrationTextField.tsx:119-123).
  cardError: {
    borderColor: colors.error,
  },

  textColumn: {
    flex: 1,
  },

  // Figma Black 19 #171334; the house uses primaryTextFigma for it.
  title: {
    color: colors.primaryTextFigma,
    fontWeight: '900',
  },

  // Figma Regular 16 #615D75.
  caption: {
    color: colors.registrationSuffix,
  },

  valueBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.6,
    borderColor: pregnancyDetailsColors.gravidaValueBorder,
  },

  // Figma Black 32 #2E1E91.
  value: {
    color: colors.primary,
    fontWeight: '900',
  },

  errorText: {
    color: colors.error,
    marginTop: 4,
  },
});
