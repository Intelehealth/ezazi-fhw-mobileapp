import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { AppIcon, type IconName } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * One row of the menu card - an icon in a round tint, a title, a one-line
 * description and a chevron. Figma 1:23792.
 *
 * Every string arrives translated; nothing here reads i18n. `danger` is the
 * End Shift look: the whole row is tinted, the circle turns white and the icon
 * and title go red.
 *
 * The description has no `numberOfLines`: at a large system font size, or in
 * Hindi, it has to wrap rather than be cut off, so the row grows from its
 * `minHeight`.
 */

export interface MenuRowProps {
  icon: IconName;
  title: string;
  description: string;
  onPress?: () => void;
  disabled?: boolean;
  /** The End Shift look. */
  danger?: boolean;
  testID?: string;
}

export const MenuRow: React.FC<MenuRowProps> = ({
  icon,
  title,
  description,
  onPress,
  disabled = false,
  danger = false,
  testID,
}) => {
  const { isTablet, scale, fs } = useResponsive();

  const minHeight = isTablet ? scale(dimens.menuRowHeight.tablet) : dimens.menuRowHeight.phone;
  const padX = isTablet ? scale(dimens.menuRowPadX.tablet) : dimens.menuRowPadX.phone;
  const circle = isTablet ? scale(dimens.menuIconCircle.tablet) : dimens.menuIconCircle.phone;
  const iconSize = isTablet ? scale(dimens.menuRowIcon.tablet) : dimens.menuRowIcon.phone;
  const textGap = isTablet ? scale(dimens.menuIconTextGap.tablet) : dimens.menuIconTextGap.phone;
  const chevron = isTablet ? scale(dimens.homeChevron.tablet) : dimens.homeChevron.phone;
  const titleLineH = isTablet
    ? scale(dimens.menuRowTitleLineHeight.tablet)
    : dimens.menuRowTitleLineHeight.phone;
  const descLineH = isTablet
    ? scale(dimens.menuRowDescriptionLineHeight.tablet)
    : dimens.menuRowDescriptionLineHeight.phone;

  // Figma draws no disabled row; greying the text is the app's own choice, and
  // it reuses the disabled AppButton's label colour. The tints stay put.
  const circleBg = danger ? colors.white : colors.menuIconBg;
  const iconColor = disabled
    ? colors.disabledText
    : danger
      ? colors.menuDangerAccent
      : colors.menuIcon;
  const titleColor = disabled
    ? colors.disabledText
    : danger
      ? colors.menuDangerAccent
      : colors.menuTitle;
  const descColor = disabled ? colors.disabledText : colors.menuDescription;

  // No handler means nothing to press, so the row reads as disabled either way.
  const isDisabled = disabled || !onPress;

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ disabled: isDisabled }}
      style={[
        styles.row,
        { minHeight, paddingHorizontal: padX },
        danger && { backgroundColor: colors.menuDangerRowBg },
      ]}
    >
      <View
        style={[
          styles.circle,
          { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: circleBg },
        ]}
      >
        <AppIcon name={icon} size={iconSize} color={iconColor} />
      </View>

      <View style={[styles.text, { marginLeft: textGap }]}>
        <Text
          style={[
            styles.title,
            { fontSize: fs('menuRowTitle'), lineHeight: titleLineH, color: titleColor },
          ]}
        >
          {title}
        </Text>
        <Text
          style={{ fontSize: fs('menuRowDescription'), lineHeight: descLineH, color: descColor }}
        >
          {description}
        </Text>
      </View>

      {/* Its own gap, so long text never runs into it. */}
      <View style={{ marginLeft: textGap }}>
        <AppIcon name="chevronRightLine" size={chevron} color={colors.icon} />
      </View>
    </TouchableOpacity>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: the text follows the system font size.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  text: {
    flex: 1,
  },

  title: {
    fontWeight: '900',
    letterSpacing: letterSpacing.menuRowTitle,
  },
});
