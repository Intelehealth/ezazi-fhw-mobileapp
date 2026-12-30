import React, { useId, useState } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { colors, deliveryUi, dimens, letterSpacing, skeuomorphicShadow, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { AppIcon } from './icons';
import { Text } from './Text';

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
 * size 'large'          → Figma "Buttons/Button" of the Stage 3 form: 80 units tall, label SemiBold 24 (drawn Bold, the
 *                         closest bundled weight), radius 16, the skeuomorphic shadow, and on the gradient the 2px
 *                         #FFFFFF1F inner border; phone keeps the regular height
 * showChevron           → chevron (›) right after the label, centred with it (Figma "Record Now")
 * gradient              → Figma "Main CTA" left-to-right gradient on a primary button (Next / Save,
 *                         Record Now, End First Stage); a disabled button keeps its flat disabled fill
 */

type AppButtonVariant = 'primary' | 'outline' | 'secondary' | 'destructive';
type AppButtonDisabledTone = 'neutral' | 'brand';
type AppButtonSize = 'regular' | 'compact' | 'large';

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
  /**
   * The End Stage sheets and the figmaModal dialog (labour and Stage 3 only, 2026-12-11 QA). Large: Figma's Cancel label
   * colour and the #D4154A destructive fill with the 2px inner border (1:13929). Compact on a phone: at least 48 dp tall.
   */
  figmaDialog?: boolean;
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
  figmaDialog = false,
}) => {
  const gradientId = `cta-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { isTablet, fs, cornerRadius, scale, fromFigma } = useResponsive();
  const compact = size === 'compact';
  const large = size === 'large';
  // Flat per phone/tablet, NOT run through scale() — a touch target doesn't
  // need to grow with screen width the way text/icons do, and doing so blew
  // the button up to ~85dp on the 11" A11+ (64 * ~1.33), visibly oversized.
  // Compact follows its Figma frame instead, like the rest of the Timeline.
  const regularHeight = large && isTablet ? fromFigma(deliveryUi.buttonHeight) : isTablet ? dimens.buttonHeight.tablet : dimens.buttonHeight.phone;
  const compactHeight = isTablet ? fromFigma(50) : figmaDialog ? Math.max(dimens.compactButtonHeight, dimens.minTouchTarget) : dimens.compactButtonHeight;
  const height = compact ? compactHeight : regularHeight;
  const figmaLook = figmaDialog && large && isTablet;
  const figmaDestructive = figmaLook && variant === 'destructive' && !disabled;
  const labelSize = compact
    ? isTablet ? fromFigma(18) : fs('compactButton')
    : large && isTablet ? fromFigma(deliveryUi.buttonText) : fs('button');
  const radius = large && isTablet ? fromFigma(deliveryUi.buttonRadius) : cornerRadius;
  const disabledColor = disabledTone === 'brand' ? colors.onPrimary : colors.disabledText;
  const labelColor = disabled
    ? disabledColor
    : figmaLook && variant === 'secondary'
      ? colors.dialogCancelTextFigma
      : LABEL_COLOR[variant];
  const showGradient = gradient && variant === 'primary' && !disabled;
  const borderW = isTablet ? fromFigma(deliveryUi.buttonBorder) : 1;
  // The gradient is sized from the measured button: a '100%' Svg kept its old width after a rotation and
  // left a flat band on the right (device-tested 2026-12-10).
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);

  return (
    <TouchableOpacity
      style={[
        styles.base,
        { height, borderRadius: radius },
        large && !disabled && { boxShadow: showGradient ? skeuomorphicShadow.slice(0, 1) : skeuomorphicShadow },
        styles[variant],
        figmaDestructive && { backgroundColor: colors.dialogDestructiveFigma, borderWidth: borderW, borderColor: colors.dialogDestructiveBorderFigma },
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
      onLayout={showGradient ? (e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height }) : undefined}
    >
      {showGradient && (
        <Svg
          width={box ? box.width : '100%'}
          height={box ? box.height : '100%'}
          style={StyleSheet.absoluteFill}
          testID="app-button-gradient"
        >
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.ctaGradientStart} />
              <Stop offset="1" stopColor={colors.ctaGradientEnd} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      )}
      {large && showGradient && (
        <>
          {/* The 2px #FFFFFF1F border, then the 1px ring and bottom band, drawn over the gradient. */}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: radius, boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: borderW, color: colors.deliveryButtonBorder, inset: true }] }]}
          />
          <View
            pointerEvents="none"
            style={[styles.inner, { top: borderW, left: borderW, right: borderW, bottom: borderW, borderRadius: Math.max(radius - borderW, 0), boxShadow: skeuomorphicShadow.slice(1) }]}
          />
        </>
      )}
      <Text
        style={[styles.label, { color: labelColor, fontSize: labelSize }, large && styles.labelLarge]}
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

  label: {
    fontWeight: '700',
    letterSpacing: letterSpacing.button,
  },

  // Figma large button: SemiBold 24, no letter spacing (Bold here: only Regular and Bold are bundled).
  labelLarge: {
    fontWeight: '600',
    letterSpacing: 0,
  },

  inner: {
    position: 'absolute',
  },

  arrowWrap: {
    position: 'absolute',
    right: dimens.btnArrowInset,
  },
});
