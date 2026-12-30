import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { DELIVERY_FIELD_ID as F } from '@ezazi/clinical-rules';
import type { DeliveryFieldId, DeliverySectionId } from '@ezazi/clinical-rules';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, deliveryCardShadow, deliveryUi, spacing } from '@/core/config/theme';
import { useControlSizes } from '@/core/ui/hooks/useControlSizes';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import type { DeliveryFormViewModel } from '../stores/useDeliveryFormViewModel';
import { DELIVERY_TEST_IDS } from '../testIds';
import { DeliveryField } from './DeliveryField';

interface DeliveryTabPageProps {
  tab: DeliverySectionId;
  form: DeliveryFormViewModel;
  /**
   * The Next / Back / Save buttons as the bottom of the card (tablet, upright: Figma 1:11004 pins them to its bottom
   * and they follow the content on a long tab). Only the shown tab's page gets them; null: the screen draws a bar.
   */
  actionBar?: React.ReactNode;
}

// A date and its time sit side by side (Figma "Date of delivery | Time of delivery").
const PAIRS: Readonly<Partial<Record<DeliveryFieldId, DeliveryFieldId>>> = {
  [F.DATE_OF_DELIVERY]: F.TIME_OF_DELIVERY,
  [F.PLACENTA_DATE]: F.PLACENTA_TIME,
};
const SECOND_OF_PAIR: ReadonlySet<DeliveryFieldId> = new Set(Object.values(PAIRS));

/**
 * One tab of the delivery form (Figma "Delivery Details"): its inputs in Android's order inside a card, only the
 * ones the answers so far show. A failed Next or Save scrolls to the first input in error on this tab.
 */
export const DeliveryTabPage: React.FC<DeliveryTabPageProps> = ({ tab, form, actionBar }) => {
  const sizes = useControlSizes();
  const { isTablet, fromFigma } = useResponsive();
  const insets = useSafeAreaInsets();
  // Tablet: Figma's card, white on the page grey, no padding, a 40 page margin and a 24 gap between inputs.
  // Phone: no frame; the bordered, padded card it had.
  const margin = isTablet ? fromFigma(deliveryUi.pageMargin) : spacing.md;
  const gap = isTablet ? fromFigma(deliveryUi.fieldGap) : sizes.gap * 2;
  const top = isTablet ? fromFigma(deliveryUi.tabsToCard) : spacing.md;
  const scroll = useRef<ScrollView>(null);
  // `onLayout` gives a position inside the immediate parent only, so each level is kept and added up on scroll:
  // card (in the scroll content) + rows block (in the card: its padding) + date|time row (in the rows) + slot (in its row).
  const cardY = useRef(0);
  const rowsY = useRef(0);
  const rowY = useRef(new Map<DeliveryFieldId, number>());
  const slotY = useRef(new Map<DeliveryFieldId, { y: number; row: DeliveryFieldId | null }>());
  const shown = form.visibleFieldsOf(tab);
  const { focusRequest } = form;

  useEffect(() => {
    if (!focusRequest) return;
    const slot = slotY.current.get(focusRequest.id);
    if (slot === undefined) return;
    const at = cardY.current + rowsY.current + (slot.row ? (rowY.current.get(slot.row) ?? 0) : 0) + slot.y;
    scroll.current?.scrollTo({ y: Math.max(0, at - spacing.md), animated: true });
  }, [focusRequest]);

  const place = (id: DeliveryFieldId, content: React.ReactNode, row: DeliveryFieldId | null = null) => (
    <View
      key={id}
      style={row !== null && styles.half}
      testID={DELIVERY_TEST_IDS.fieldSlot(id)}
      onLayout={(event) => slotY.current.set(id, { y: event.nativeEvent.layout.y, row })}
    >
      {content}
    </View>
  );
  const rows = shown
    .filter((id) => !SECOND_OF_PAIR.has(id) || !shown.some((other) => PAIRS[other] === id))
    .map((id) => {
      const partner = PAIRS[id];
      if (!partner || !shown.includes(partner)) return place(id, <DeliveryField id={id} form={form} />);
      return (
        <View
          key={id}
          style={[styles.row, { gap: isTablet ? fromFigma(deliveryUi.fieldGap - 8) : sizes.gap * 2 }]}
          testID={DELIVERY_TEST_IDS.tabRow(id)}
          onLayout={(event) => rowY.current.set(id, event.nativeEvent.layout.y)}
        >
          {place(id, <DeliveryField id={id} form={form} />, id)}
          {place(partner, <DeliveryField id={partner} form={form} />, id)}
        </View>
      );
    });

  const inCard = !!actionBar;
  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: margin, paddingTop: top },
        inCard && { flexGrow: 1, paddingBottom: (isTablet ? fromFigma(deliveryUi.tabsToCard) : spacing.md) + insets.bottom },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.card,
          isTablet ? { borderRadius: fromFigma(deliveryUi.cardRadius), boxShadow: deliveryCardShadow } : styles.cardPhone,
          !isTablet && { borderRadius: sizes.radius },
          inCard && { flexGrow: 1, justifyContent: 'space-between' },
        ]}
        testID={DELIVERY_TEST_IDS.tabCard}
        onLayout={(event) => {
          cardY.current = event.nativeEvent.layout.y;
        }}
      >
        <View
          style={{ gap }}
          testID={DELIVERY_TEST_IDS.tabRows}
          onLayout={(event) => {
            rowsY.current = event.nativeEvent.layout.y;
          }}
        >
          {rows}
        </View>
        {inCard && <View style={{ paddingTop: gap }}>{actionBar}</View>}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    // room under the last input, so its error text clears the keyboard / the bar when scrolled to the end
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.white,
  },
  cardPhone: {
    borderWidth: deliveryUi.phone.cardBorder,
    borderColor: colors.borderFigma,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
  },
  half: {
    flex: 1,
  },
});
