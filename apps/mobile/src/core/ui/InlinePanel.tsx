import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, deliveryUi, dimens, spacing } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

interface InlinePanelProps {
  readonly title: string;
  readonly supporting: string;
  readonly buttonLabel: string;
  readonly onPress: () => void;
  readonly testID?: string;
}

/** Figma's faint rings behind the panel's title (1:8662 "Background pattern decorative": seven circles, 96 to 336). */
const RING_SIZES = [96, 144, 192, 240, 288, 336] as const;

/**
 * Figma's inline panel (UI_CONVENTIONS §10, "End First Stage on the Timeline" 1:8661; used by "Set up Early
 * Postpartum Monitoring" 1:8567, added 2026-12-29): a white card inside the screen with a title, one line of
 * supporting text, faint rings behind the title, and one full-width button.
 * Sizes matched to a Figma screenshot by eye (2026-12-29); exact values to confirm when the Figma tool limit allows.
 */
export const InlinePanel: React.FC<InlinePanelProps> = ({ title, supporting, buttonLabel, onPress, testID }) => {
  const { fs, isTablet, fromFigma, fromFigmaExact, cornerRadius } = useResponsive();
  const unit = (figma: number, phone: number) => (isTablet ? fromFigma(figma) : phone);
  const ringBox = unit(336, 240);

  return (
    <View
      style={[styles.panel, { padding: unit(24, spacing.md), gap: unit(24, spacing.md), borderRadius: cornerRadius }]}
      testID={testID}
    >
      <View pointerEvents="none" style={[styles.rings, { width: ringBox, height: ringBox, top: -ringBox / 2.8 }]}>
        {RING_SIZES.map((size) => {
          const ring = (size / 336) * ringBox;
          return (
            <View
              key={size}
              style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2, top: (ringBox - ring) / 2, left: (ringBox - ring) / 2 }]}
            />
          );
        })}
      </View>
      <View style={{ gap: unit(14, spacing.sm) }}>
        {/* Tablet sizes from Figma by eye (2026-12-29): title Lato Black 32, supporting 24, button 20. */}
        <Text
          style={[
            styles.title,
            { fontSize: isTablet ? fromFigma(32) : fs('confirmTitle') },
            isTablet && { fontFamily: deliveryUi.blackFont, fontWeight: 'normal', letterSpacing: fromFigmaExact(deliveryUi.titleTracking) },
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.supporting, { fontSize: isTablet ? fromFigma(24) : fs('dialogSupporting') }]}>{supporting}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { minHeight: Math.max(dimens.minTouchTarget, unit(80, dimens.minTouchTarget)), borderRadius: cornerRadius, opacity: pressed ? 0.8 : 1 },
        ]}
        testID={testID ? `${testID}-button` : undefined}
      >
        <Text style={[styles.buttonLabel, { fontSize: isTablet ? fromFigma(20) : fs('button') }]}>{buttonLabel}</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.white,
    overflow: 'hidden',
    shadowColor: colors.deliveryShadowChip,
    shadowOpacity: 1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8, // Figma's soft, wide shadow (by eye, 2026-12-29)
  },
  rings: { position: 'absolute', alignSelf: 'center', opacity: 0.45 }, // Figma's rings are barely visible (by eye)
  ring: { position: 'absolute', borderWidth: 1, borderColor: colors.successSectionBorder },
  title: { color: colors.textPrimary, fontWeight: '700' },
  supporting: { color: colors.textSecondary },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.deliveryChipSelectedBg,
    borderWidth: 1,
    borderColor: colors.deliveryChipSelectedBorder,
  },
  buttonLabel: { color: colors.deliveryChipSelectedText, fontWeight: '700' },
});
