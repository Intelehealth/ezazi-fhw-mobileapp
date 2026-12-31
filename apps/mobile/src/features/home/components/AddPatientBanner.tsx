import React, { useId } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The purple "Add patient" banner on Home. Figma 1:23472.
 *
 * A round user-plus icon, the label, and a round arrow on the right, over a
 * left-to-right gradient. Where the tap leads is the screen's business. With no
 * handler it is drawn exactly the same, but cannot be pressed.
 */

export interface AddPatientBannerProps {
  onPress?: () => void;
}

export const AddPatientBanner: React.FC<AddPatientBannerProps> = ({ onPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  // Same id trick as AppButton: one gradient id per instance.
  const gradientId = `add-patient-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const minHeight = isTablet
    ? scale(dimens.addPatientBannerHeight.tablet)
    : dimens.addPatientBannerHeight.phone;
  const radius = isTablet
    ? scale(dimens.addPatientBannerRadius.tablet)
    : dimens.addPatientBannerRadius.phone;
  const padX = isTablet
    ? scale(dimens.addPatientBannerPadX.tablet)
    : dimens.addPatientBannerPadX.phone;
  const iconCircle = isTablet
    ? scale(dimens.addPatientIconCircle.tablet)
    : dimens.addPatientIconCircle.phone;
  const iconSize = isTablet ? scale(dimens.addPatientIcon.tablet) : dimens.addPatientIcon.phone;
  const iconGap = isTablet
    ? scale(dimens.addPatientIconGap.tablet)
    : dimens.addPatientIconGap.phone;
  const arrowCircle = isTablet
    ? scale(dimens.addPatientArrowCircle.tablet)
    : dimens.addPatientArrowCircle.phone;
  const arrowIcon = isTablet
    ? scale(dimens.addPatientArrowIcon.tablet)
    : dimens.addPatientArrowIcon.phone;
  const labelLineH = isTablet
    ? scale(dimens.addPatientLabelLineHeight.tablet)
    : dimens.addPatientLabelLineHeight.phone;

  const label = t('home.addPatientBanner');

  // No handler means nothing to press, so the banner reads as disabled.
  const isDisabled = !onPress;

  return (
    <TouchableOpacity
      testID={HOME_TEST_IDS.addPatientBanner.banner}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      style={[styles.banner, { minHeight, borderRadius: radius, paddingHorizontal: padX }]}
    >
      {/* Sized by absoluteFill only: React Native measures a "100%" width here without the
          banner's padding, so the gradient stopped short and the arrow sat past its end. */}
      <Svg style={StyleSheet.absoluteFill} testID={HOME_TEST_IDS.addPatientBanner.gradient}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.ctaGradientStart} />
            <Stop offset="1" stopColor={colors.ctaGradientEnd} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>

      <View
        style={[
          styles.circle,
          {
            width: iconCircle,
            height: iconCircle,
            borderRadius: iconCircle / 2,
            backgroundColor: colors.addPatientIconBg,
          },
        ]}
      >
        <AppIcon name="userPlus" size={iconSize} color={colors.white} />
      </View>

      {/* core/ui/Text keeps a caller's own fontFamily; DM Sans 500 is loaded in App.tsx. */}
      <Text
        style={[
          styles.label,
          { marginLeft: iconGap, fontSize: fs('addPatientLabel'), lineHeight: labelLineH },
        ]}
      >
        {label}
      </Text>

      <View
        style={[
          styles.circle,
          {
            width: arrowCircle,
            height: arrowCircle,
            borderRadius: arrowCircle / 2,
            backgroundColor: colors.addPatientArrowBg,
          },
        ]}
      >
        <AppIcon name="arrowRight" size={arrowIcon} color={colors.white} />
      </View>
    </TouchableOpacity>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: the text follows the system font size.
  // overflow hidden clips the square gradient Rect to the rounded corners.
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },

  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  label: {
    flex: 1,
    fontFamily: 'DMSans_500Medium',
    color: colors.white,
  },
});
