import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/core/config/theme';

import { AppButton } from '../AppButton';
import { controlLook } from '../controlLook';
import { useControlSizes } from '../hooks/useControlSizes';
import { Text } from '../Text';
import { PickerSheet } from './PickerSheet';

interface TimePickerSheetProps {
  title: string;
  /** `HH:mm` (24-hour), or null. */
  value: string | null;
  /** Where the lists open when there is no value, `HH:mm`; passed in, the sheet reads no clock. */
  startAt: string;
  onSelect: (time: string) => void;
  onClose: () => void;
  testID?: string;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));
const LIST_ROWS = 5;
const FLING_VELOCITY = 0.2; // dp per ms; slower than this is a drag that stopped

// The window shows LIST_ROWS rows and the selected one rests in the middle: ROWS_ABOVE_SELECTED rows of padding above the
// first value and below the last let even 00 and 59 reach the centre. Offset = index * rowHeight puts an item there.
const ROWS_ABOVE_SELECTED = (LIST_ROWS - 1) / 2;

const isTime = (value: string | null): value is string => !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** A 24-hour time: an hour list and a minute list, then Confirm (Android's 24-hour time picker). Reports `HH:mm`. */
export const TimePickerSheet: React.FC<TimePickerSheetProps> = ({ title, value, startAt, onSelect, onClose, testID }) => {
  const { t } = useTranslation();
  const sizes = useControlSizes();
  const [hour, setHour] = useState(() => (isTime(value) ? value : startAt).slice(0, 2));
  const [minute, setMinute] = useState(() => (isTime(value) ? value : startAt).slice(3, 5));

  // A press that ends a swipe, or that stops a fling, is not a pick: rows react to a tap only while the list rests.
  const moving = useRef(false);
  const scrollers = useRef<Partial<Record<'hour' | 'minute', ScrollView | null>>>({});

  const column = (kind: 'hour' | 'minute', items: string[], current: string, set: (item: string) => void, label: string) => {
    const offsetOf = (item: string) => Math.max(items.indexOf(item), 0) * sizes.rowHeight;
    // A wheel: whatever rests in the middle is the pick. Snaps the list to the nearest row and selects it.
    const settle = (y: number) => {
      const index = Math.min(Math.max(Math.round(y / sizes.rowHeight), 0), items.length - 1);
      scrollers.current[kind]?.scrollTo({ y: index * sizes.rowHeight, animated: true });
      set(items[index]!);
    };
    return (
      <View style={styles.column}>
        <Text style={[styles.heading, { fontSize: sizes.label }]}>{label.toUpperCase()}</Text>
        <ScrollView
          accessibilityLabel={label}
          style={{ height: LIST_ROWS * sizes.rowHeight }}
          contentContainerStyle={{ paddingVertical: ROWS_ABOVE_SELECTED * sizes.rowHeight }}
          nestedScrollEnabled
          snapToInterval={sizes.rowHeight}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          contentOffset={{ x: 0, y: offsetOf(current) }}
          onLayout={() => {
            // contentOffset is not honoured on every Android build: scroll to the current value once the list is laid out
            scrollers.current[kind]?.scrollTo({ y: offsetOf(current), animated: false });
          }}
          ref={(node) => {
            scrollers.current[kind] = node;
          }}
          onScrollBeginDrag={() => {
            moving.current = true;
          }}
          onScrollEndDrag={(event) => {
            // a drag that lets go with speed keeps moving (a fling): the momentum end settles it
            if (Math.abs(event.nativeEvent.velocity?.y ?? 0) < FLING_VELOCITY) {
              moving.current = false;
              settle(event.nativeEvent.contentOffset.y);
            }
          }}
          onMomentumScrollBegin={() => {
            moving.current = true;
          }}
          onMomentumScrollEnd={(event) => {
            moving.current = false;
            settle(event.nativeEvent.contentOffset.y);
          }}
        >
          {items.map((item) => {
            const selected = item === current;
            const look = controlLook({ selected }, sizes.skin);
            return (
              <Pressable
                key={item}
                testID={testID ? `${testID}-${kind}-${item}` : undefined}
                accessibilityRole="radio"
                accessibilityLabel={item}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (moving.current) return;
                  set(item);
                  scrollers.current[kind]?.scrollTo({ y: offsetOf(item), animated: true });
                }}
                style={[styles.item, { height: sizes.rowHeight, borderRadius: sizes.radius, backgroundColor: selected ? look.background : undefined }]}
              >
                <Text style={[styles.itemText, { fontSize: sizes.text, color: look.text }]}>{item}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  return (
    <PickerSheet title={title} onClose={onClose} testID={testID}>
      <View style={[styles.columns, { gap: sizes.gap }]}>
        {column('hour', HOURS, hour, setHour, t('common.a11y.hours'))}
        {column('minute', MINUTES, minute, setMinute, t('common.a11y.minutes'))}
      </View>
      <AppButton testID={testID ? `${testID}-confirm` : undefined} label={t('common.confirm')} gradient size={sizes.skin === 'delivery' ? 'large' : 'regular'} onPress={() => onSelect(`${hour}:${minute}`)} />
    </PickerSheet>
  );
};

const styles = StyleSheet.create({
  columns: {
    flexDirection: 'row',
  },
  column: {
    flex: 1,
    gap: spacing.xs,
  },
  heading: {
    textAlign: 'center',
    color: colors.secondaryTextFigma,
    fontWeight: '700',
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontWeight: '500',
  },
});
