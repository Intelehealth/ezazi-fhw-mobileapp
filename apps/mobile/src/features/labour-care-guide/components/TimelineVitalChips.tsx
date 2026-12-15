import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/core/ui/Text';
import { colors, dimens, radii, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { CardVitals } from '../domain/timeline.types';
import { LABOUR_TEST_IDS } from '../testIds';

interface TimelineVitalChipsProps {
  checkpointId: string;
  vitals: CardVitals | undefined;
}

interface Chip {
  key: 'fhr' | 'bp' | 'temp';
  label: string;
  value: string;
}

/**
 * The captured FHR, BP and temperature of a completed card, one chip each (Figma 1:2295). A value the
 * card did not capture has no chip; with none captured nothing is drawn. BP shows when either half was
 * captured, the other half as a dash.
 */
export const TimelineVitalChips: React.FC<TimelineVitalChipsProps> = ({ checkpointId, vitals }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma } = useResponsive();
  if (!vitals) return null;

  const chips: Chip[] = [];
  if (vitals.fhr) {
    chips.push({ key: 'fhr', label: t('timeline.vitals.fhr'), value: t('timeline.vitals.fhrValue', { value: vitals.fhr }) });
  }
  if (vitals.systolic || vitals.diastolic) {
    const missing = t('timeline.vitals.missingPart');
    chips.push({
      key: 'bp',
      label: t('timeline.vitals.bp'),
      value: t('timeline.vitals.bpValue', { systolic: vitals.systolic ?? missing, diastolic: vitals.diastolic ?? missing }),
    });
  }
  if (vitals.temperature) {
    chips.push({ key: 'temp', label: t('timeline.vitals.temp'), value: vitals.temperature });
  }
  if (chips.length === 0) return null;

  const sizes = isTablet
    ? {
        // One line, as the frame: each chip is 150 wide but may give up a few points when the card is a
        // little narrower than Figma's 522 (it is 520 on the 8.7" tablet), instead of wrapping Temp.
        row: { gap: fromFigma(16), marginTop: fromFigma(16), flexWrap: 'nowrap' as const },
        chip: {
          flexBasis: fromFigma(150),
          flexShrink: 1,
          minWidth: 0,
          height: fromFigma(61),
          paddingLeft: fromFigma(13.6),
          borderRadius: fromFigma(8),
          borderLeftWidth: fromFigma(dimens.timelineVitalEdge),
        },
        text: { fontSize: fromFigma(16), lineHeight: fromFigma(24) },
      }
    : {
        row: { gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' as const },
        chip: {
          width: dimens.timelineVitalChip.width,
          height: dimens.timelineVitalChip.height,
          paddingLeft: spacing.sm,
          borderRadius: radii.md,
          borderLeftWidth: dimens.timelineVitalEdge,
        },
        text: { fontSize: fs('timelineVitalValue') },
      };
  const labelText = isTablet ? sizes.text : { fontSize: fs('timelineVitalLabel') };

  return (
    <View style={[styles.row, sizes.row]}>
      {chips.map((chip) => (
        <View
          key={chip.key}
          style={[styles.chip, sizes.chip]}
          accessible
          accessibilityLabel={t('timeline.vitals.a11y', { label: chip.label, value: chip.value })}
          testID={LABOUR_TEST_IDS.timeline.vital(checkpointId, chip.key)}
        >
          <Text numberOfLines={1} style={[styles.label, labelText]}>
            {chip.label}
          </Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.value, sizes.text]}>
            {chip.value}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  chip: {
    justifyContent: 'center',
    backgroundColor: colors.timelineVitalBg,
    borderLeftColor: colors.timelineVitalAccent,
  },
  label: {
    color: colors.timelineVitalText,
  },
  value: {
    color: colors.timelineVitalText,
    fontWeight: '700',
  },
});
