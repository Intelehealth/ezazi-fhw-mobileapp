import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors, dimens, labourCaptureUi, radii, spacing } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { AppIcon, ChatRoundIcon, PillIcon, VideoCameraIcon, type IconProps } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';

import { LABOUR_TEST_IDS } from '../testIds';

interface CaptureActionBarProps {
  showBack: boolean;
  onBack: () => void;
  onVideoCall: () => void;
  onChat: () => void;
  onRx: () => void;
  onNext: () => void;
  /** Next, or Save / Update on the last tab (i18n key). */
  nextLabelKey?: string;
  nextDisabled: boolean;
}

type ActionKey = 'videoCall' | 'chat' | 'rx';

// Figma 251:556 order; labels and accessibility text are the Timeline's (`timeline.actions.*`).
// `figmaIcon`: the glyph's Figma size on the tablet (Record 8, 2026-12-11).
const ACTIONS: readonly { key: ActionKey; Icon: React.FC<IconProps>; figmaIcon: number }[] = [
  { key: 'videoCall', Icon: VideoCameraIcon, figmaIcon: labourCaptureUi.barIconVideo },
  { key: 'chat', Icon: ChatRoundIcon, figmaIcon: labourCaptureUi.barIcon },
  { key: 'rx', Icon: PillIcon, figmaIcon: labourCaptureUi.barIcon },
];

/**
 * The capture screen's fixed bottom bar (Figma 251:556): Back from the second tab on, Video Call,
 * Chat and Rx, then Next. Sizes follow the Timeline's bar (TimelineActionBar).
 */
export const CaptureActionBar: React.FC<CaptureActionBarProps> = ({
  showBack,
  onBack,
  onVideoCall,
  onChat,
  onRx,
  onNext,
  nextLabelKey = 'capture.next',
  nextDisabled,
}) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma } = useResponsive();
  const insets = useSafeAreaInsets();
  const onPress: Record<ActionKey, () => void> = { videoCall: onVideoCall, chat: onChat, rx: onRx };
  const iconSize = (figmaUnits: number) => (isTablet ? fromFigma(figmaUnits) : dimens.actionBarIcon);
  // Figma: Lato SemiBold 24. SemiBold is not bundled, so the label draws Bold (the closer weight), 2026-12-11.
  const labelStyle = { fontSize: isTablet ? fromFigma(labourCaptureUi.barLabel) : fs('timelineActionLabel') };
  const pillStyle = isTablet
    ? { height: fromFigma(80), gap: fromFigma(12), borderRadius: fromFigma(16) }
    : { height: dimens.actionBarPillHeight, gap: spacing.xs, borderRadius: radii.card };

  const pill = (key: keyof typeof LABOUR_TEST_IDS.capture, label: string, accessibilityLabel: string, icon: React.ReactNode, onTap: () => void) => (
    <TouchableOpacity
      key={key}
      style={[styles.pill, pillStyle]}
      onPress={onTap}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeOpacity={0.8}
      testID={LABOUR_TEST_IDS.capture[key]}
    >
      {icon}
      <Text style={[styles.pillLabel, labelStyle]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View
      style={[
        styles.container,
        isTablet
          ? {
              paddingHorizontal: fromFigma(40),
              paddingTop: fromFigma(labourCaptureUi.barPadY),
              paddingBottom: insets.bottom + fromFigma(labourCaptureUi.barPadY),
            }
          : { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md },
      ]}
    >
      <View style={[styles.actions, { gap: isTablet ? fromFigma(16) : spacing.sm }]}>
        {showBack &&
          pill('back', t('capture.back'), t('capture.back'), <AppIcon name="chevronLeft" color={colors.primary} size={iconSize(labourCaptureUi.barIconBack)} />, onBack)}
        {ACTIONS.map(({ key, Icon, figmaIcon }) =>
          pill(key, t(`timeline.actions.${key}`), t(`timeline.a11y.${key}`), <Icon size={iconSize(figmaIcon)} color={colors.primary} />, onPress[key]),
        )}
      </View>
      <AppButton
        label={t(nextLabelKey)}
        onPress={onNext}
        disabled={nextDisabled}
        disabledTone="brand"
        gradient
        style={{ marginTop: isTablet ? fromFigma(16) : spacing.md }}
        testID={LABOUR_TEST_IDS.capture.next}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.headerDividerFigma,
  },
  actions: {
    flexDirection: 'row',
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.timelineActionBorder,
    backgroundColor: colors.white,
  },
  pillLabel: {
    color: colors.timelineActionText,
    fontWeight: '700',
  },
});
