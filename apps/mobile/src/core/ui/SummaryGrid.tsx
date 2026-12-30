import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, letterSpacing, spacing } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/** One "label over value" cell; a row holds one or two. */
export interface SummaryCell {
  readonly label: string;
  readonly value: string;
  readonly testID?: string;
}

interface SummaryGridProps {
  /** Rows of one or two cells, in reading order. */
  readonly rows: readonly (readonly [SummaryCell, SummaryCell?])[];
  /** Tablet: where the right column starts, in Figma units from the left one (the DELIVERY RECORDED card, 1:8567: 246); default: two equal columns. */
  readonly leftColumnFigma?: number;
  readonly testID?: string;
}

/**
 * A read-only summary laid out as label-over-value cells, two per row (Figma "Delivery recorded successfully"
 * 1:8339 and the "DELIVERY RECORDED" card 1:8567; added 2026-12-29). Captions in capitals, values in bold; sizes as
 * the patient-registered summary (Figma 14 / 18). The card around it is the caller's.
 */
export const SummaryGrid: React.FC<SummaryGridProps> = ({ rows, leftColumnFigma, testID }) => {
  const { fs, isTablet, fromFigma } = useResponsive();
  const rowGap = isTablet ? fromFigma(24) : spacing.md;
  const cellGap = isTablet ? fromFigma(4) : spacing.xs;
  const columnGap = isTablet ? fromFigma(46) : spacing.md;

  const leftWidth = isTablet && leftColumnFigma ? { flex: 0, width: fromFigma(leftColumnFigma) } : null;
  const cell = (item: SummaryCell | undefined, key: string) =>
    item ? (
      <View key={key} style={[styles.cell, key === 'left' && leftWidth, { gap: cellGap }]} testID={item.testID}>
        <Text style={[styles.label, { fontSize: fs('successFieldLabel') }]}>{item.label}</Text>
        <Text style={[styles.value, { fontSize: fs('successFieldValue') }]}>{item.value}</Text>
      </View>
    ) : (
      <View key={key} style={[styles.cell, key === 'left' && leftWidth]} />
    );

  return (
    <View style={{ gap: rowGap }} testID={testID}>
      {rows.map(([left, right], index) => (
        <View key={index} style={[styles.row, { columnGap: leftWidth ? 0 : columnGap }]}>
          {cell(left, 'left')}
          {cell(right, 'right')}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
  label: { color: colors.textSecondary, textTransform: 'uppercase', fontWeight: '700', letterSpacing: letterSpacing.caps },
  value: { color: colors.successTextDark, fontWeight: '700' },
});
