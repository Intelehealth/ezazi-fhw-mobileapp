import React from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceButton } from './ChoiceButton';
import type { ChoiceOption } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';

interface SegmentedChoiceProps {
  options: readonly ChoiceOption[];
  value: string | null;
  onChange: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** QA locator; each option is `<id>-<value>`. */
  testID?: string;
  /**
   * `fill`: the options share the row's width equally (Figma "SELECT DEGREE": four 174-wide chips over 720).
   * `fixed` (default): each keeps its own minimum width and the row stays left aligned.
   */
  layout?: 'fixed' | 'fill';
}

/**
 * A single choice shown as option buttons that wrap onto more rows (Figma "COMPANION?",
 * "FETAL POSITION"). Picking the selected option again keeps it, as Android's dialogs do.
 */
export const SegmentedChoice: React.FC<SegmentedChoiceProps> = ({ options, value, onChange, error, disabled, readOnly, testID, layout = 'fixed' }) => {
  const sizes = useControlSizes();

  return (
    <View accessibilityRole="radiogroup" style={[styles.row, { gap: sizes.gap }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <ChoiceButton
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            label={option.label}
            state={{ selected, alert: selected && option.alert, error, disabled, readOnly }}
            onPress={() => onChange(option.value)}
            style={layout === 'fill' && sizes.isTablet ? styles.fill : { minWidth: sizes.minWidth }}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fill: {
    flexGrow: 1,
    flexBasis: 0,
    paddingHorizontal: 0,
  },
});
