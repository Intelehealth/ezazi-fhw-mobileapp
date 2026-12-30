import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/core/config/theme';
import type { CalendarSystem } from '@/core/utils/calendar';

import { controlLook } from '../controlLook';
import { useControlSizes } from '../hooks/useControlSizes';
import { AppIcon } from '../icons';
import { Text } from '../Text';
import { buildMonthGrid, monthHasEnabledDay, openingMonth, shiftMonth, type DateLimits } from './calendarGrid';
import { PickerSheet } from './PickerSheet';

interface DatePickerSheetProps extends DateLimits {
  title: string;
  /** Gregorian `YYYY-MM-DD`, or null. */
  value: string | null;
  /** Today as `YYYY-MM-DD`; passed in, the grid reads no clock. */
  todayIso: string;
  system: CalendarSystem;
  onSelect: (iso: string) => void;
  onClose: () => void;
  testID?: string;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const YEAR = 12;
const GRID_ROWS = 6; // the longest month spans six weeks; every month draws six so the sheet never changes height

/**
 * A month calendar in AD or BS; the picked day is reported as a Gregorian ISO date. Days outside `minDate` / `maxDate`
 * are disabled and the arrows stop at the last month with a pickable day (Android's BS wheel had no maximum).
 */
export const DatePickerSheet: React.FC<DatePickerSheetProps> = ({ title, value, todayIso, system, minDate, maxDate, onSelect, onClose, testID }) => {
  const { t } = useTranslation();
  const sizes = useControlSizes();
  const limits = { minDate, maxDate };
  const [month, setMonth] = useState(() => openingMonth(value, todayIso, system, limits));
  const grid = buildMonthGrid(month, limits);
  const weeks = [...grid.weeks, ...Array.from({ length: Math.max(GRID_ROWS - grid.weeks.length, 0) }, () => Array<null>(7).fill(null))];
  const canGo = (by: number) => monthHasEnabledDay(shiftMonth(month, by), limits);

  const nav = (by: number, name: 'chevronLeft' | 'chevronRight', label: string, twice = false) => {
    const enabled = canGo(by);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        hitSlop={spacing.xs}
        onPress={() => setMonth(shiftMonth(month, by))}
        style={[styles.nav, { minWidth: sizes.rowHeight, minHeight: sizes.rowHeight }, !enabled && styles.navOff]}
      >
        <AppIcon name={name} color={colors.primaryTextFigma} size={sizes.icon} />
        {twice && <AppIcon name={name} color={colors.primaryTextFigma} size={sizes.icon} />}
      </Pressable>
    );
  };

  return (
    <PickerSheet title={title} onClose={onClose} testID={testID}>
      <View style={styles.monthRow}>
        {nav(-YEAR, 'chevronLeft', t('common.a11y.previousYear'), true)}
        {nav(-1, 'chevronLeft', t('common.a11y.previousMonth'))}
        <Text accessibilityRole="header" style={[styles.month, { fontSize: sizes.text }]}>
          {grid.title}
        </Text>
        {nav(1, 'chevronRight', t('common.a11y.nextMonth'))}
        {nav(YEAR, 'chevronRight', t('common.a11y.nextYear'), true)}
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={[styles.weekday, { fontSize: sizes.label }]}>
            {t(`common.calendar.weekdays.${day}`)}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} testID={testID ? `${testID}-week-${row}` : undefined} style={styles.week}>
          {week.map((cell, column) => {
            if (!cell) return <View key={column} style={[styles.cell, { minHeight: sizes.rowHeight }]} />;
            const selected = cell.iso === value;
            const look = controlLook({ selected, disabled: cell.disabled }, sizes.skin);
            return (
              <Pressable
                key={cell.iso}
                testID={testID ? `${testID}-day-${cell.iso}` : undefined}
                accessibilityRole="button"
                accessibilityLabel={`${cell.day} ${grid.title}`}
                accessibilityState={{ selected, disabled: cell.disabled }}
                disabled={cell.disabled}
                onPress={() => onSelect(cell.iso)}
                style={[
                  styles.cell,
                  styles.day,
                  { minHeight: sizes.rowHeight, borderRadius: sizes.radius, backgroundColor: selected ? look.background : undefined },
                  selected && sizes.skin === 'delivery' && { borderColor: look.border },
                  cell.iso === todayIso && { borderColor: sizes.skin === 'delivery' ? colors.deliveryChipSelectedBorder : colors.controlSelectedBorder },
                ]}
              >
                <Text style={[styles.dayText, { fontSize: sizes.text, color: cell.disabled ? colors.textDisabled : look.text }]}>{cell.day}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </PickerSheet>
  );
};

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOff: {
    opacity: 0.3,
  },
  month: {
    flex: 1,
    textAlign: 'center',
    color: colors.primaryTextFigma,
    fontWeight: '700',
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    color: colors.secondaryTextFigma,
    fontWeight: '700',
  },
  cell: {
    flex: 1,
  },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayText: {
    fontWeight: '500',
  },
});
