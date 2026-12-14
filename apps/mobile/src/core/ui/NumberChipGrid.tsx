import React from 'react';
import { StyleSheet, View } from 'react-native';

import { deliveryUi } from '@/core/config/theme';

import { ChoiceButton } from './ChoiceButton';
import type { ChoiceOption } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';
import { useResponsive } from './hooks/useResponsive';

interface NumberChipGridProps {
  options: readonly ChoiceOption[];
  value: string | null;
  onChange: (value: string) => void;
  /** Chips per row (Figma APGAR 0–10: 6, so 0–5 over 6–10). */
  columns?: number;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** QA locator; each chip is `<id>-<value>`. */
  testID?: string;
}

const DEFAULT_COLUMNS = 6;

/** A longer scale wrapped into equal chips (Figma "APGAR Score at 1 minute": 0–5, then 6–10 under it). */
export const NumberChipGrid: React.FC<NumberChipGridProps> = ({ options, value, onChange, columns = DEFAULT_COLUMNS, error, disabled, readOnly, testID }) => {
  const sizes = useControlSizes();
  const { fromFigma } = useResponsive();
  // Figma "APGAR Score": 104-106-wide chips, left aligned, not stretched over the row. Elsewhere: equal columns.
  const fixed = sizes.skin === 'delivery' && sizes.isTablet;
  const rows: (ChoiceOption | null)[][] = [];
  for (let start = 0; start < options.length; start += columns) {
    const row: (ChoiceOption | null)[] = options.slice(start, start + columns);
    while (!fixed && row.length < columns) row.push(null); // an empty slot keeps the last row's chips as wide as the others
    rows.push(row);
  }

  return (
    <View accessibilityRole="radiogroup" style={{ gap: sizes.gap }}>
      {rows.map((row, index) => (
        <View key={index} style={[styles.row, { gap: sizes.gap }]}>
          {row.map((option, slot) =>
            option ? (
              <ChoiceButton
                key={option.value}
                testID={testID ? `${testID}-${option.value}` : undefined}
                label={option.label}
                state={{ selected: option.value === value, alert: option.value === value && option.alert, error, disabled, readOnly }}
                onPress={() => onChange(option.value)}
                style={fixed ? { width: fromFigma(deliveryUi.apgarChipWidth), paddingHorizontal: 0 } : styles.chip}
              />
            ) : (
              <View key={`empty-${slot}`} style={styles.chip} />
            ),
          )}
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
    flex: 1,
    paddingHorizontal: 0,
  },
});
