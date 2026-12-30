import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, dimens, radii, spacing } from '@/core/config/theme';

import { useResponsive } from './hooks/useResponsive';
import { AppIcon, type IconName } from './icons';
import { Text } from './Text';

type ShortcutKey = 'viewLcg' | 'postpartumReport';

// Labels and accessibility text come from `timeline.<key>` / `timeline.a11y.<key>`.
const SHORTCUTS: readonly { key: ShortcutKey; icon: IconName }[] = [
  { key: 'viewLcg', icon: 'document' },
  { key: 'postpartumReport', icon: 'report' },
];

interface HeaderShortcutChipsProps {
  onViewLcg: () => void;
  onViewPostpartumReport: () => void;
}

/**
 * The "View LCG" and "Postpartum Report" chips of a labour screen's header (Figma 1:10975 / 1:10978: 50 high, radius
 * 15, #F8F7FE, 1.333 #DED9F0 border, 24 icon, Lato Bold 16 in the brand colour). Shared by the Timeline header and
 * the Stage 3 form's header. On the tablet the chips sit in the header's top row; on the phone the caller puts them
 * under the name (this draws the row with its own top margin there).
 */
export const HeaderShortcutChips: React.FC<HeaderShortcutChipsProps> = ({ onViewLcg, onViewPostpartumReport }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma, fromFigmaExact } = useResponsive();
  const onPress: Record<ShortcutKey, () => void> = { viewLcg: onViewLcg, postpartumReport: onViewPostpartumReport };
  const iconSize = isTablet ? fromFigma(24) : dimens.patientPillIcon;
  const pillStyle = isTablet
    ? {
        height: fromFigma(50),
        paddingHorizontal: fromFigma(12),
        gap: fromFigma(9),
        borderRadius: fromFigma(15),
        borderWidth: fromFigmaExact(1.333),
      }
    : styles.pillPhone;
  const labelSize = isTablet ? fromFigma(16) : fs('timelineCardLabel');

  return (
    <View style={[styles.row, isTablet ? { gap: fromFigma(14) } : styles.rowPhone]}>
      {SHORTCUTS.map(({ key, icon }) => (
        <TouchableOpacity
          key={key}
          onPress={onPress[key]}
          accessibilityRole="button"
          accessibilityLabel={t(`timeline.a11y.${key}`)}
          style={[styles.pill, pillStyle]}
          activeOpacity={0.8}
        >
          <AppIcon name={icon} size={iconSize} color={colors.primary} />
          <Text style={[styles.label, { fontSize: labelSize }]} numberOfLines={1}>
            {t(`timeline.${key}`)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  rowPhone: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderFigma,
    backgroundColor: colors.headerPillBg,
  },
  pillPhone: {
    gap: spacing.xs,
    borderRadius: radii.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  label: {
    color: colors.primary,
    fontWeight: '700',
  },
});
