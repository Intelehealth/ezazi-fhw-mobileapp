import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { SearchPatientTab } from '../domain/searchPatient.types';

/**
 * The two tabs at the top of Search Patient, each with its own line underneath.
 *
 * PLAIN BUTTONS. They report a tap and nothing else — the paging is the
 * screen's FlatList, and the screen tells this row which tab is active. So a
 * swipe and a tap move the same one piece of state.
 *
 * TRANSLATES NOTHING: both labels arrive ready, counts included.
 */
interface SearchPatientTabsProps {
  active: SearchPatientTab;
  /** Already translated, count included. */
  ongoingVisitsLabel: string;
  allPatientsLabel: string;
  onSelect: (tab: SearchPatientTab) => void;
  /** Placement only (margins). */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SearchPatientTabs: React.FC<SearchPatientTabsProps> = ({
  active,
  ongoingVisitsLabel,
  allPatientsLabel,
  onSelect,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const labelSize = fs('patientTab');

  const tabs: ReadonlyArray<{ tab: SearchPatientTab; label: string }> = [
    { tab: 'OngoingVisits', label: ongoingVisitsLabel },
    { tab: 'AllPatients', label: allPatientsLabel },
  ];

  return (
    <View
      accessibilityRole="tablist"
      // Figma 12.
      style={[styles.row, { gap: isTablet ? scale(9) : 8 }, containerStyle]}
    >
      {tabs.map(({ tab, label }) => {
        const selected = tab === active;

        return (
          <TouchableOpacity
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(tab)}
            style={styles.tab}
          >
            <Text
              style={[
                styles.label,
                {
                  fontSize: labelSize,
                  lineHeight: Math.round(labelSize * 1.5),
                  color: selected ? colors.primaryTextFigma : colors.secondaryTextFigma,
                },
              ]}
            >
              {label}
            </Text>

            <View
              style={[
                // Figma 8.
                { marginTop: isTablet ? scale(6) : 6 },
                selected ? styles.lineActive : styles.lineInactive,
              ]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },

  tab: {
    flex: 1,
  },

  // DM Sans Medium, so no fontWeight: the face carries the weight (Text.tsx).
  label: {
    fontFamily: 'DMSans_500Medium',
    textAlign: 'center',
  },

  lineActive: {
    alignSelf: 'stretch',
    height: 2,
    backgroundColor: colors.primary,
  },

  lineInactive: {
    alignSelf: 'stretch',
    height: 1,
    backgroundColor: colors.borderFigma,
  },
});
