import React from 'react';
import { Modal, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from './Text';
import { AppButton } from './AppButton';
import { AppIcon, CheckCircleIcon, DangerTriangleIcon } from './icons';
import { colors, deliveryUi, dialogCardShadow, dialogUi, dimens, radii, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/** `danger`: red triangle (Capture SOS); `warning`: orange circle (Save & Exit); `success`: green check-circle. */
export type ConfirmDialogTone = 'danger' | 'warning' | 'success';

interface ConfirmDialogProps {
  visible: boolean;
  tone: ConfirmDialogTone;
  title: string;
  message: string;
  /** Content under the message, e.g. a list (UI_CONVENTIONS §5). */
  children?: React.ReactNode;
  /** Optional highlighted line under the message (Figma's purple info banner). */
  note?: string;
  /** Without a cancel label and handler the dialog has one button and no ✕ (a blocking gate). */
  cancelLabel?: string;
  confirmLabel: string;
  onCancel?: () => void;
  onConfirm: () => void;
  /** The ✕ and the device Back button; defaults to onCancel. */
  onClose?: () => void;
  /** A gate: no ✕; the device Back button still calls onClose. */
  hideClose?: boolean;
  /** Screen-reader names for the buttons when their labels alone are too short. */
  cancelAccessibilityLabel?: string;
  confirmAccessibilityLabel?: string;
  /** QA locator; its parts get `-close`, `-cancel` and `-confirm`. */
  testID?: string;
  /**
   * `figmaModal`: the tablet look of the Figma "Modal" 1:14093 (560 wide, Lato Black title, 80 tall buttons); only the
   * Labour Care Guide and Stage 3 dialogs use it. `default` keeps the look every other screen has always had.
   */
  variant?: 'default' | 'figmaModal';
  /**
   * Two full-width buttons stacked, the primary on top (Figma "Delivery recorded successfully" 1:8339, added
   * 2026-12-29). Default: side by side, Cancel on the left.
   */
  stackButtons?: boolean;
}

const TONE = {
  danger: { bg: colors.dialogDangerBg, icon: colors.timelineSos },
  warning: { bg: colors.dialogWarningBg, icon: colors.dialogWarningIcon },
  success: { bg: colors.dialogSuccessBg, icon: colors.dialogSuccessIcon },
} as const;

// Figma's rings around the badge: diameter as a multiple of the badge's, and colour.
const RINGS = [
  { scale: 2.25, color: colors.dialogRing1 },
  { scale: 3.4, color: colors.dialogRing2 },
  { scale: 4.6, color: colors.dialogRing3 },
  { scale: 5.75, color: colors.dialogRing4 },
] as const;

/**
 * Every app dialog (Figma "Modal", UI_CONVENTIONS §5) on React Native `Modal`: tone badge with its rings, ✕,
 * title, message, optional content and note, then Cancel and the gradient Confirm side by side, or Confirm alone.
 * Dialogs Figma does not draw (low battery, permissions) use it too, so every dialog looks the same.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  tone,
  title,
  message,
  children,
  note,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  onClose = onCancel,
  hideClose = false,
  cancelAccessibilityLabel,
  confirmAccessibilityLabel,
  testID,
  variant = 'default',
  stackButtons = false,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs, fromFigma, fromFigmaExact } = useResponsive();
  const figmaVariant = variant === 'figmaModal';
  const figma = figmaVariant && isTablet;
  // 2026-12-11 QA (1:14093): the figmaModal warning badge is Accent/Light Orange with the Primary/Orange glyph.
  const look = figma && tone === 'warning' ? FIGMA_WARNING : TONE[tone];
  // figmaModal: capped at the window, the text scrolls, so a large font scale cannot push the buttons off screen. The
  // insets are read here, outside the Modal (its own window reports 0).
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const maxCardHeight = height - insets.top - insets.bottom - spacing.md * 2;
  // A phone's ✕ glyph is 20: the slop makes its target at least 48 (UI_CONVENTIONS §11); labour and Stage 3 only.
  const closeSlop = figmaVariant && !isTablet ? Math.ceil((dimens.minTouchTarget - dimens.dialogCloseIcon) / 2) : 12;
  const closeButton = onClose && !hideClose && (
    <TouchableOpacity
      onPress={onClose}
      accessibilityRole="button"
      accessibilityLabel={t('dialog.a11y.close')}
      hitSlop={closeSlop}
      testID={testID && `${testID}-close`}
      // figmaModal on the tablet: Figma's "Button close X", a 44 box 12 / 12 from the card's top right corner.
      style={
        figma
          ? [
              styles.closeFigma,
              { top: fromFigma(dialogUi.closeInset), right: fromFigma(dialogUi.closeInset), width: fromFigma(dialogUi.closeBox), height: fromFigma(dialogUi.closeBox) },
            ]
          : undefined
      }
    >
      <AppIcon
        name="close"
        size={figma ? fromFigma(dialogUi.closeIcon) : isTablet ? scale(22) : dimens.dialogCloseIcon}
        color={figma ? colors.dialogCloseIconFigma : colors.dialogCloseIcon}
      />
    </TouchableOpacity>
  );
  const text = (
    <>
      {title !== '' && (
        <Text
          style={[
            styles.title,
            { fontSize: fs('confirmTitle') },
            figma && {
              fontFamily: deliveryUi.blackFont, // Figma: Lato Black 34, tracking -0.68, Gray/900
              fontSize: fromFigmaExact(dialogUi.title),
              letterSpacing: fromFigmaExact(dialogUi.titleTracking),
              color: colors.dialogTitleFigma,
            },
          ]}
        >
          {title}
        </Text>
      )}
      <Text
        style={[
          styles.message,
          { fontSize: fs('confirmMessage') },
          figma && {
            fontSize: fromFigmaExact(dialogUi.message),
            lineHeight: fromFigmaExact(dialogUi.modalMessageLine),
            color: colors.dialogMessageFigma,
            marginTop: fromFigma(dialogUi.titleGap), // Figma: 14 between title and text
          },
        ]}
      >
        {message}
      </Text>
      {children && <View style={styles.content}>{children}</View>}

      {note && (
        <View style={styles.note}>
          <AppIcon name="infoCircle" size={isTablet ? scale(18) : dimens.dialogNoteIcon} color={colors.primary} />
          <Text style={[styles.noteText, { fontSize: fs('confirmNote') }]}>{note}</Text>
        </View>
      )}
    </>
  );
  const badge = figma ? fromFigma(dialogUi.modalBadge) : isTablet ? scale(44) : dimens.confirmDialogBadge;
  const padding = figma ? fromFigma(dialogUi.padX) : isTablet ? scale(dimens.confirmDialogPadding) : dimens.confirmDialogPadding;
  const iconSize = figma ? fromFigma(dialogUi.modalBadgeIcon) : Math.round(badge * 0.5);
  const buttonSize = figma ? 'large' : 'compact'; // Figma 1:14093: 80 tall, 24 SemiBold, radius 16

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose ?? noop}>
      <View style={[styles.backdrop, figma && { backgroundColor: colors.dialogOverlayFigma }]}>
        {/* figmaModal = Figma "Modal" 1:14093: 560 wide on the 800 frame, radius 16, 24 padding, the shadow-xl shadow.
            default = Figma's near square modal (~1.25 : 1): width about 15 times the title size. */}
        <View
          style={[
            styles.card,
            {
              maxWidth: figma ? fromFigma(dialogUi.modalWidth) : isTablet ? scale(300) : dimens.confirmDialogMaxWidth,
              padding,
            },
            figma && { borderRadius: fromFigma(dialogUi.cardRadius), boxShadow: dialogCardShadow },
            figmaVariant && { maxHeight: maxCardHeight },
          ]}
          testID={testID}
        >
          {/* Decorative rings behind the badge, clipped by the card. */}
          {RINGS.map((ring) => (
            <View
              key={ring.scale}
              pointerEvents="none"
              style={[styles.ring, ringBox(badge * ring.scale, ring.color, padding, badge)]}
            />
          ))}

          <View style={[styles.topRow, figma && { marginBottom: fromFigma(dialogUi.modalBadgeGap) }]}>
            <View style={[styles.badge, { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: look.bg }]}>
              {tone === 'danger' && <DangerTriangleIcon size={iconSize} color={look.icon} />}
              {tone === 'warning' && <AppIcon name="dangerCircle" size={iconSize} color={look.icon} />}
              {tone === 'success' && <CheckCircleIcon size={iconSize} color={look.icon} />}
            </View>
            {!figma && closeButton}
          </View>

          {figmaVariant ? (
            <ScrollView style={styles.scroll} bounces={false} keyboardShouldPersistTaps="handled">
              {text}
            </ScrollView>
          ) : (
            text
          )}

          <View
            style={[
              styles.actions,
              stackButtons && styles.actionsStacked,
              figma && { gap: fromFigma(dialogUi.buttonGap), marginTop: fromFigma(dialogUi.sectionGap + dialogUi.modalActionsTop) },
            ]}
          >
            {cancelLabel && onCancel && (
              <View style={stackButtons ? styles.stackedButton : styles.flex1}>
                <AppButton
                  label={cancelLabel}
                  onPress={onCancel}
                  variant="secondary"
                  size={buttonSize}
                  accessibilityLabel={cancelAccessibilityLabel}
                  figmaDialog={figmaVariant}
                  testID={testID && `${testID}-cancel`}
                />
              </View>
            )}
            <View style={stackButtons ? styles.stackedButton : styles.flex1}>
              <AppButton
                label={confirmLabel}
                onPress={onConfirm}
                size={buttonSize}
                gradient
                accessibilityLabel={confirmAccessibilityLabel}
                figmaDialog={figmaVariant}
                testID={testID && `${testID}-confirm`}
              />
            </View>
          </View>
          {figma && closeButton}
        </View>
      </View>
    </Modal>
  );
};

const noop = () => undefined;

const FIGMA_WARNING = { bg: colors.dialogWarningBgFigma, icon: colors.dialogWarningIconFigma } as const;

// A ring centred on the badge, which sits at the card's padding corner.
function ringBox(diameter: number, color: string, padding: number, badge: number) {
  const centre = padding + badge / 2;
  return {
    width: diameter,
    height: diameter,
    borderRadius: diameter / 2,
    borderColor: color,
    left: centre - diameter / 2,
    top: centre - diameter / 2,
  };
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  scroll: {
    flexShrink: 1,
  },
  closeFigma: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    color: colors.primaryTextFigma,
  },
  message: {
    color: colors.secondaryTextFigma,
    marginTop: spacing.xs,
  },
  content: {
    marginTop: spacing.md,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.dialogNoteBorder,
    backgroundColor: colors.dialogNoteBg,
  },
  noteText: {
    flex: 1,
    color: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  flex1: {
    flex: 1,
  },
  // Cancel comes first in the markup (side by side it is on the left); stacked, the primary goes on top.
  actionsStacked: {
    flexDirection: 'column-reverse',
  },
  stackedButton: {
    alignSelf: 'stretch',
  },
});
