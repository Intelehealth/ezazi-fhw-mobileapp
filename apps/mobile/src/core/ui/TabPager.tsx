import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useTranslation } from 'react-i18next';

import { colors, deliveryUi, dimens, spacing } from '@/core/config/theme';

import { useControlSizes } from './hooks/useControlSizes';
import { useResponsive } from './hooks/useResponsive';
import { Text } from './Text';

export interface PagerTab {
  key: string;
  label: string;
  errorCount?: number; // fields on this tab still in error, shown as "Medication (2)"
}

interface TabPagerProps {
  tabs: readonly PagerTab[];
  index: number;
  onIndexChange: (index: number) => void;
  /** One page per tab, in the same order. */
  children: React.ReactNode[];
}

/**
 * Tabs over pages moved by tapping a tab or swiping, stopping at the first and last page
 * (Figma 251:556). Tablets spread the tabs across the width; phones scroll them.
 */
export const TabPager: React.FC<TabPagerProps> = ({ tabs, index, onIndexChange, children }) => {
  const { t } = useTranslation();
  const sizes = useControlSizes();
  const { fromFigma } = useResponsive();
  // Stage 3 look (Figma 1:10992): Bold labels, a 5-unit #2E1E91 underline, tabs sized to their label and left aligned.
  const delivery = sizes.skin === 'delivery';
  const margin = delivery ? (sizes.isTablet ? fromFigma(deliveryUi.pageMargin) : deliveryUi.phone.pageMargin) : 0;
  const indicatorHeight = delivery ? (sizes.isTablet ? fromFigma(deliveryUi.tabIndicator) : deliveryUi.phone.tabIndicator) : dimens.tabIndicator;
  const pager = useRef<PagerView>(null);

  useEffect(() => {
    pager.current?.setPage(index);
  }, [index]);

  const strip = tabs.map((tab, position) => {
    const selected = position === index;
    const hasErrors = (tab.errorCount ?? 0) > 0;
    const label = hasErrors ? t('common.tabWithErrors', { label: tab.label, count: tab.errorCount }) : tab.label;
    const color = hasErrors ? colors.controlErrorText : selected ? colors.primaryTextFigma : colors.tabUnselectedText;
    return (
      <Pressable
        key={tab.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => onIndexChange(position)}
        style={[
          styles.tab,
          sizes.isTablet && !delivery && styles.tabSpread,
          delivery && sizes.isTablet && { paddingHorizontal: fromFigma(deliveryUi.tabPadX) },
          // 2026-12-11: Figma 1:10992 puts the label straight under the title gap (titleToTabs); no extra top padding.
          // The phone has no frame and keeps its 8.
          delivery && sizes.isTablet && styles.tabDelivery,
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.tabText,
            { fontSize: sizes.tab, color },
            (selected || delivery) && styles.tabTextSelected,
            delivery && sizes.isTablet && { paddingBottom: fromFigma(deliveryUi.tabGap) },
          ]}
        >
          {label}
        </Text>
        <View
          style={[
            styles.indicator,
            { height: indicatorHeight },
            selected && styles.indicatorSelected,
            selected && delivery && { backgroundColor: colors.deliveryTabIndicator },
          ]}
        />
      </Pressable>
    );
  });

  return (
    <View style={styles.container}>
      <View
        accessibilityRole="tablist"
        style={[styles.strip, delivery && { borderBottomColor: colors.borderFigma, marginHorizontal: margin }]}
      >
        {/* The Stage 3 tabs keep their own widths, so at a large font they scroll instead of clipping the last tab
            (2026-12-14, device QA at font scale 1.3); the spread tablet tabs share the width and never overflow. */}
        {sizes.isTablet && !delivery ? (
          <View style={styles.spread}>{strip}</View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {strip}
          </ScrollView>
        )}
      </View>
      <PagerView
        ref={pager}
        style={styles.pager}
        initialPage={index}
        // Every page stays attached. With the default, the pager detaches and re-attaches a page when its height
        // changes, and the keyboard opening changes it (KeyboardSafeView): the field just tapped lost focus and
        // the first digits typed after a tab change went nowhere (device test, 30 Nov 2026).
        offscreenPageLimit={children.length}
        onPageSelected={(event) => onIndexChange(event.nativeEvent.position)}
      >
        {children.map((page, position) => (
          <View key={tabs[position]?.key ?? position} style={styles.page}>
            {page}
          </View>
        ))}
      </PagerView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  strip: {
    borderBottomWidth: 1,
    borderBottomColor: colors.headerDividerFigma,
  },
  spread: {
    flexDirection: 'row',
  },
  tab: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  tabDelivery: {
    paddingTop: 0,
  },
  tabSpread: {
    flex: 1,
  },
  tabText: {
    paddingBottom: spacing.sm,
  },
  tabTextSelected: {
    fontWeight: '700',
  },
  indicator: {
    alignSelf: 'stretch',
  },
  indicatorSelected: {
    backgroundColor: colors.tabIndicator,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
});
