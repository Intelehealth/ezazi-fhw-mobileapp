import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, dimens, spacing } from '@/core/config/theme';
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
 * Provisional look until the Figma pixel check (the tool limit blocked colours and type on 2026-12-29).
 */
export const InlinePanel: React.FC<InlinePanelProps> = ({ title, supporting, buttonLabel, onPress, testID }) => {
  const { fs, isTablet, fromFigma, cornerRadius } = useResponsive();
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
        <Text style={[styles.title, { fontSize: fs('confirmTitle') }]}>{title}</Text>
        <Text style={[styles.supporting, { fontSize: fs('dialogSupporting') }]}>{supporting}</Text>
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
        <Text style={[styles.buttonLabel, { fontSize: fs('button') }]}>{buttonLabel}</Text>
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
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  rings: { position: 'absolute', alignSelf: 'center' },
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
