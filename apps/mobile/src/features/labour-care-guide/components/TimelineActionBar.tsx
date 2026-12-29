import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/core/ui/Text';

import { LABOUR_TEST_IDS } from '../testIds';
import { AppButton } from '@/core/ui/AppButton';
import { ChatRoundIcon, DangerTriangleIcon, PillIcon, VideoCameraIcon, type IconProps } from '@/core/ui/icons';
import { colors, dimens, labourCaptureUi, radii, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

interface TimelineActionBarProps {
  onSos: () => void;
  /** SOS cannot be captured now (not the visit holder, Decision Pending): the button is disabled. */
  sosDisabled?: boolean;
  onChat: () => void;
  onVideoCall: () => void;
  onRx: () => void;
  /**
   * The end-stage button's label: Android's "End First Stage", "End Second Stage" … for the active stage. Without it
   * there is no End button (after the delivery is saved, Figma 1:8567; 2026-12-29).
   */
  endStageLabel?: string;
  onEndStage: () => void;
  /** Android disables End Stage for a nurse who does not hold the visit. */
  endStageDisabled?: boolean;
}

type ActionKey = 'sos' | 'chat' | 'videoCall' | 'rx';

// In Figma order (251:527); `weight` = the button's Figma width, as a flex weight so the row keeps
// its proportions; `figmaIcon` = the glyph's Figma size on the tablet ("Stage 12", 2026-12-11). Labels and
// accessibility text come from `timeline.actions.*` / `timeline.a11y.*`.
const ACTIONS: readonly { key: ActionKey; Icon: React.FC<IconProps>; weight: number; figmaIcon: number }[] = [
  { key: 'sos', Icon: DangerTriangleIcon, weight: 152, figmaIcon: labourCaptureUi.barIcon },
  { key: 'chat', Icon: ChatRoundIcon, weight: 151, figmaIcon: labourCaptureUi.barIcon },
  { key: 'videoCall', Icon: VideoCameraIcon, weight: 219, figmaIcon: labourCaptureUi.barIconVideo },
  { key: 'rx', Icon: PillIcon, weight: 150, figmaIcon: labourCaptureUi.barIcon },
];

/**
 * Fixed bottom bar: SOS/Chat/Video Call/Rx quick actions, then the primary end-stage action.
 * Tablet follows Figma 251:526 (icon beside its label); phone stacks them to fit four across.
 */
export const TimelineActionBar: React.FC<TimelineActionBarProps> = ({
  onSos,
  sosDisabled = false,
  onChat,
  onVideoCall,
  onRx,
  endStageLabel,
  onEndStage,
  endStageDisabled = false,
}) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma } = useResponsive();
  // The app draws edge to edge, so the bottom inset is the system navigation bar; the Figma
  // bottom margin goes on top of it.
  const insets = useSafeAreaInsets();
  const onPress: Record<ActionKey, () => void> = { sos: onSos, chat: onChat, videoCall: onVideoCall, rx: onRx };
  const iconSize = (figmaUnits: number) => (isTablet ? fromFigma(figmaUnits) : dimens.actionBarIcon);
  // Figma: Lato SemiBold 24. SemiBold is not bundled, so the label draws Bold (the closer weight), 2026-12-11.
  const labelStyle = { fontSize: isTablet ? fromFigma(labourCaptureUi.barLabel) : fs('timelineActionLabel') };
  const pillStyle = isTablet
    ? { flexDirection: 'row' as const, height: fromFigma(80), gap: fromFigma(12), borderRadius: fromFigma(16) }
    : styles.pillPhone;

  return (
    <View
      style={[
        styles.container,
        isTablet
          ? {
              paddingHorizontal: fromFigma(40),
              paddingTop: fromFigma(25),
              paddingBottom: insets.bottom + fromFigma(24),
            }
          : { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md },
      ]}
    >
      <View style={[styles.quickActions, isTablet && { gap: fromFigma(16) }]}>
        {ACTIONS.map(({ key, Icon, weight, figmaIcon }) => {
          const isSos = key === 'sos';
          const disabled = isSos && sosDisabled;
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.pill,
                pillStyle,
                isTablet ? { flex: weight } : styles.flex1,
                isSos && styles.sosPill,
                disabled && styles.disabledPill,
              ]}
              onPress={onPress[key]}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ disabled }}
              accessibilityLabel={t(`timeline.a11y.${key}`)}
              activeOpacity={0.8}
              testID={LABOUR_TEST_IDS.timeline[key]}
            >
              <Icon size={iconSize(figmaIcon)} color={isSos ? colors.onPrimary : colors.primary} />
              <Text style={[styles.pillLabel, isSos && styles.sosLabel, labelStyle]}>{t(`timeline.actions.${key}`)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {endStageLabel !== undefined && (
        <AppButton
          label={endStageLabel}
          onPress={onEndStage}
          disabled={endStageDisabled}
          disabledTone="brand"
          gradient
          style={{ marginTop: isTablet ? fromFigma(16) : spacing.md }}
          testID={LABOUR_TEST_IDS.timeline.endStage}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.headerDividerFigma,
  },
  flex1: {
    flex: 1,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.timelineActionBorder,
    backgroundColor: colors.white,
  },
  pillPhone: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radii.card,
  },
  sosPill: {
    backgroundColor: colors.timelineSos,
    borderWidth: 0,
  },
  disabledPill: {
    opacity: 0.4,
  },
  pillLabel: {
    color: colors.timelineActionText,
    fontWeight: '700',
  },
  sosLabel: {
    color: colors.onPrimary,
  },
});
