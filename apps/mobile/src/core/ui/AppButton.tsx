import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { colors, dimens, letterSpacing, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { AppIcon } from './icons';
import { Text, useShrinkToFit } from './Text';

/**
 * THE app button — the RN equivalent of Android's Theme.EZazi.Button styles.
 * Do not re-declare button styles in screens; extend this component instead.
 *
 * variant 'primary'     → Theme.EZazi.Button        (purple fill, white text)
 * variant 'outline'     → Theme.EZazi.Button.White  (white fill, gray stroke, purple text)
 * variant 'destructive' → red fill, white text — logout/delete/reject actions
 * variant 'secondary'   → Figma "secondary button" (white fill, #D5D7DA stroke, gray-700 text)
 * disabledTone 'brand'  → Figma "disbaled" button (#C5C2D0 fill, white text);
 *                         'neutral' (default) keeps the Android gray disabled look
 * showArrow             → legacy iconGravity=end arrow pinned to the right edge
 * size 'compact'        → Figma in-card button (Timeline "Record Now"): 50 units tall on the
 *                         tablet frame, smaller label
 * showChevron           → chevron (›) right after the label, centred with it (Figma "Record Now")
 * gradient              → Figma "Main CTA" left-to-right gradient on a primary button (Next / Save,
 *                         Record Now, End First Stage); a disabled button keeps its flat disabled fill
 */

type AppButtonVariant = 'primary' | 'outline' | 'secondary' | 'destructive';
type AppButtonDisabledTone = 'neutral' | 'brand';
type AppButtonSize = 'regular' | 'compact';

// One label colour per variant, shared by the label, the chevron and the arrow.
const LABEL_COLOR: Record<AppButtonVariant, string> = {
  primary: colors.onPrimary,
  destructive: colors.onPrimary,
  outline: colors.primary,
  secondary: colors.buttonSecondaryTextFigma,
};

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  showArrow?: boolean;
  showChevron?: boolean;
  size?: AppButtonSize;
  disabled?: boolean;
  disabledTone?: AppButtonDisabledTone;
  gradient?: boolean;
  /** Placement only (margins) — never colors or sizing. */
  style?: StyleProp<ViewStyle>;
  /** QA locator. */
  testID?: string;
  /** Screen-reader name when the visible label alone is too short ("OK"); defaults to the label. */
  accessibilityLabel?: string;
}

export const AppButton: React.FC<AppButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  showArrow = false,
  showChevron = false,
  size = 'regular',
  disabled = false,
  disabledTone = 'neutral',
  gradient = false,
  style,
  testID,
  accessibilityLabel,
}) => {
  const gradientId = `cta-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { isTablet, fs, cornerRadius, scale, fromFigma } = useResponsive();
  const shrink = useShrinkToFit();
  const compact = size === 'compact';
  // Flat per phone/tablet, NOT run through scale() — a touch target doesn't
  // need to grow with screen width the way text/icons do, and doing so blew
  // the button up to ~85dp on the 11" A11+ (64 * ~1.33), visibly oversized.
  // Compact follows its Figma frame instead, like the rest of the Timeline.
  const regularHeight = isTablet ? dimens.buttonHeight.tablet : dimens.buttonHeight.phone;
  const height = compact ? (isTablet ? fromFigma(50) : dimens.compactButtonHeight) : regularHeight;
  const labelSize = compact ? (isTablet ? fromFigma(18) : fs('compactButton')) : fs('button');
  const disabledColor = disabledTone === 'brand' ? colors.onPrimary : colors.disabledText;
  const labelColor = disabled ? disabledColor : LABEL_COLOR[variant];
  const showGradient = gradient && variant === 'primary' && !disabled;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        { height, borderRadius: cornerRadius },
        styles[variant],
        showGradient && styles.gradientClip,
        disabled && (disabledTone === 'brand' ? styles.disabledBrand : styles.disabled),
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      activeOpacity={0.85}
      testID={testID}
    >
      {showGradient && (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} testID="app-button-gradient">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.ctaGradientStart} />
              <Stop offset="1" stopColor={colors.ctaGradientEnd} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      )}
      {/* At most two lines at full size; shrunk (above normal font size) when it needs a third or overflows. */}
      <Text
        style={[styles.label, { color: labelColor, fontSize: labelSize }]}
        numberOfLines={2}
        adjustsFontSizeToFit={shrink}
        minimumFontScale={0.75}
      >
        {label}
      </Text>

      {showChevron && <AppIcon name="chevronRight" size={labelSize + dimens.buttonChevronGrowth} color={labelColor} />}

      {showArrow && (
        <View style={styles.arrowWrap}>
          <AppIcon
            name="arrowNext"
            size={isTablet ? scale(28) : dimens.buttonArrowIcon}
            color={labelColor}
          />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },

  // borderWidth is set, not left out: a disabled button sets 0, and going back to "no value"
  // on enable is the step to avoid (device test, 30 Nov 2026 — see gradientClip).
  primary: {
    backgroundColor: colors.primary,
    borderWidth: 0,
  },

  // The gradient Rect is square-cornered; the button's own radius clips it.
  gradientClip: {
    overflow: 'hidden',
  },

  // Theme.EZazi.Button.White — gray_2 stroke, purple text
  outline: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.gray_2,
  },

  // Figma Component 1 / "secondary button"
  secondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.buttonSecondaryBorderFigma,
  },

  destructive: {
    backgroundColor: colors.error,
    borderWidth: 0,
  },

  // Android-style disabled button: gray fill, gray label
  disabled: {
    backgroundColor: colors.disabledBg,
    borderWidth: 0,
  },

  // Figma Component 1 / "disbaled" — lavender fill, white label
  disabledBrand: {
    backgroundColor: colors.buttonDisabledFigma,
    borderWidth: 0,
  },

  // flexShrink lets a long label wrap beside the chevron instead of pushing it out of the button.
  label: {
    flexShrink: 1,
    fontWeight: '700',
    letterSpacing: letterSpacing.button,
    textAlign: 'center',
  },

  arrowWrap: {
    position: 'absolute',
    right: dimens.btnArrowInset,
  },
});
