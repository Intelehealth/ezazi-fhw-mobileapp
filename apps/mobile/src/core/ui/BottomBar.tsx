import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { AppIcon, type IconName } from '@/core/ui/icons';
import { Text, useShrinkToFit } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The floating bottom bar - Home, Patients, the raised (+) button, Alerts and
 * Profile. Figma 1:23472.
 *
 * There is no tab navigator, now or later: each screen is opened directly, so the bar
 * only calls the handlers it is given. A screen says which item it is on through `active`.
 */

export type BottomBarItem = 'home' | 'patients' | 'alerts' | 'profile';

/** Android guidance: no touch target smaller than this. */
const MIN_TOUCH = 48;

/** The bar's Android shadow depth; the (+) button has to sit above it. */
const BAR_ELEVATION = 8;

// The four items, left to right; the (+) button sits between Patients and
// Alerts. Each label is `bottomBar.<key>` in en.json.
const ITEMS: readonly { key: BottomBarItem; icon: IconName }[] = [
  { key: 'home', icon: 'house' },
  { key: 'patients', icon: 'usersGroup' },
  { key: 'alerts', icon: 'bell' },
  { key: 'profile', icon: 'userCircle' },
];

export interface BottomBarProps {
  /** The screen this bar is on: drawn dark with the line under it. */
  active: BottomBarItem;
  onHome?: () => void;
  onPatients?: () => void;
  onAddPatient?: () => void;
  onAlerts?: () => void;
  onProfile?: () => void;
}

/**
 * Every size the bar draws with, phone or tablet. The bar and
 * `useBottomBarSpace` both read it, so the two can never drift apart.
 */
function useBottomBarSizes() {
  const { isTablet, scale } = useResponsive();
  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;

  const barHeight = pick(dimens.bottomBarHeight);
  const fab = pick(dimens.bottomBarFab);
  const fabBorder = pick(dimens.bottomBarFabBorder);
  // How far the (+) button's white ring sticks up above the bar's top edge.
  const overhang = (fab + 2 * fabBorder) / 2 - pick(dimens.bottomBarFabRise);

  return {
    barHeight,
    overhang,
    fab,
    fabBorder,
    inset: pick(dimens.bottomBarInset),
    padTop: pick(dimens.bottomBarPadTop),
    padX: pick(dimens.bottomBarPadX),
    icon: pick(dimens.bottomBarIcon),
    labelGap: pick(dimens.bottomBarLabelGap),
    labelLineHeight: pick(dimens.bottomBarLabelLineHeight),
    indicatorWidth: pick(dimens.bottomBarIndicatorWidth),
    indicatorHeight: pick(dimens.bottomBarIndicatorHeight),
    indicatorGap: pick(dimens.bottomBarIndicatorGap),
    fabIcon: pick(dimens.bottomBarFabIcon),
  };
}

/**
 * Bottom padding a screen's scroll content needs so nothing hides behind the bar or the (+) button.
 * At the 1.3 font setting the label stays on one line, so the bar needs 77.8 and stays 82 tall.
 * Above that setting Android still grows the label's line height, so the bar can grow past 82.
 */
export function useBottomBarSpace(): number {
  const insets = useSafeAreaInsets();
  const { barHeight, overhang } = useBottomBarSizes();
  return barHeight + overhang + insets.bottom;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  active,
  onHome,
  onPatients,
  onAddPatient,
  onAlerts,
  onProfile,
}) => {
  const { t } = useTranslation();
  const { fs, width } = useResponsive();
  const shrink = useShrinkToFit();
  const insets = useSafeAreaInsets();
  const {
    barHeight,
    overhang,
    inset,
    padTop,
    padX,
    icon,
    labelGap,
    labelLineHeight,
    indicatorWidth,
    indicatorHeight,
    indicatorGap,
    fab,
    fabBorder,
    fabIcon,
  } = useBottomBarSizes();

  // No handler means nothing to add, so the (+) button reads as disabled.
  const addDisabled = !onAddPatient;
  const fabOuter = fab + 2 * fabBorder;

  const handlers: Record<BottomBarItem, (() => void) | undefined> = {
    home: onHome,
    patients: onPatients,
    alerts: onAlerts,
    profile: onProfile,
  };

  // Top up the touch area to 48 dp where a slot is narrower or the stack of
  // icon, label and line is shorter than that.
  const slotWidth = (width - 2 * inset - 2 * padX - 2) / 5;
  const itemHeight = icon + labelGap + labelLineHeight + indicatorGap + indicatorHeight;
  const slop = {
    left: Math.max(0, (MIN_TOUCH - slotWidth) / 2),
    right: Math.max(0, (MIN_TOUCH - slotWidth) / 2),
    top: Math.max(0, (MIN_TOUCH - itemHeight) / 2),
    bottom: Math.max(0, (MIN_TOUCH - itemHeight) / 2),
  };

  const renderItem = ({ key, icon: iconName }: { key: BottomBarItem; icon: IconName }) => {
    const isActive = key === active;
    const label = t(`bottomBar.${key}`);
    const onPress = handlers[key];
    // No handler: the item reads as disabled (a handler alone turns it on). Never the
    // active item: it stays drawn active and does nothing when tapped.
    const isDisabled = !onPress && !isActive;
    const tint = isActive
      ? colors.bottomBarActive
      : isDisabled
        ? colors.textDisabled
        : colors.bottomBarInactive;

    return (
      <TouchableOpacity
        key={key}
        testID={`bottom-bar-${key}`}
        style={styles.item}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.7}
        hitSlop={slop}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: isActive, disabled: isDisabled }}
      >
        <AppIcon name={iconName} size={icon} color={tint} />
        {/* Figma asks for Lato SemiBold; the app loads 400, 700 and 900 only,
            so core/ui/Text draws 600 as Bold until a 600 face is added. */}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={shrink}
          minimumFontScale={0.85}
          style={[
            styles.label,
            {
              marginTop: labelGap,
              fontSize: fs('bottomBarLabel'),
              lineHeight: labelLineHeight,
              color: tint,
            },
          ]}
        >
          {label}
        </Text>
        {/* Every item keeps the line's space, so all the labels line up. */}
        <View
          style={[
            {
              marginTop: indicatorGap,
              width: indicatorWidth,
              height: indicatorHeight,
              borderRadius: indicatorHeight / 2,
              backgroundColor: isActive ? colors.primary : 'transparent',
            },
          ]}
        />
      </TouchableOpacity>
    );
  };

  return (
    // box-none: a tap beside the (+) button reaches the screen behind. The overhang is
    // padding, not a fixed height, so the bar can still grow with the system font size.
    <View
      testID="bottom-bar-frame"
      pointerEvents="box-none"
      style={[styles.frame, { left: inset, right: inset, bottom: insets.bottom, paddingTop: overhang }]}
    >
      <View
        testID="bottom-bar"
        style={[
          styles.bar,
          styles.shadow,
          {
            minHeight: barHeight,
            borderRadius: barHeight / 2,
            paddingTop: padTop,
            paddingHorizontal: padX,
          },
        ]}
      >
        {/* Five equal slots; the middle one is left for the (+) button. */}
        {renderItem(ITEMS[0])}
        {renderItem(ITEMS[1])}
        <View style={styles.slot} />
        {renderItem(ITEMS[2])}
        {renderItem(ITEMS[3])}
      </View>

      {/* The (+) button sits in the frame, not in the bar, so its raised part is
          inside a parent's box and still works if a parent ever clips. */}
      <View testID="bottom-bar-add-row" pointerEvents="box-none" style={styles.fabRow}>
        <TouchableOpacity
          testID="bottom-bar-add"
          onPress={onAddPatient}
          disabled={addDisabled}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('bottomBar.a11y.addPatient')}
          accessibilityState={{ disabled: addDisabled }}
          style={[
            styles.fab,
            {
              width: fabOuter,
              height: fabOuter,
              borderRadius: fabOuter / 2,
              borderWidth: fabBorder,
              backgroundColor: addDisabled ? colors.disabledBg : colors.primary,
            },
          ]}
        >
          <AppIcon
            name="plusRounded"
            size={fabIcon}
            color={addDisabled ? colors.white : colors.bottomBarFabIcon}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
  },

  // minHeight, never height: the labels follow the system font size.
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.bottomBarBorder,
  },

  slot: {
    flex: 1,
  },

  item: {
    flex: 1,
    alignItems: 'center',
  },

  // Top 0 of the frame, so the ring rises above the bar by the overhang.
  fabRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    // Android draws siblings by elevation, so the (+) must sit higher than the
    // bar; the wrapper has no background, so it casts no shadow of its own.
    elevation: BAR_ELEVATION + 1,
  },

  fab: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.white,
  },

  label: {
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: letterSpacing.bottomBarLabel,
  },

  // The bar keeps elevation for its own shadow (Figma: two soft black 4% layers). The (+) row's
  // elevation 9 exists only to sit above this 8, as Android draws siblings by elevation.
  shadow: {
    elevation: BAR_ELEVATION, // ignored off Android
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
      },
    }),
  },
});
