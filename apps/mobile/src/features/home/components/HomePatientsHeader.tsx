import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The header over the Home patient cards. Figma 1:23472.
 *
 * "PATIENTS (in care)" on the left and a "View all ›" link on the right.
 * With no handler the link is greyed out and cannot be pressed.
 */

const MIN_TOUCH = 48; // Android guidance: no touch target smaller than this (UI_CONVENTIONS §11)
// The link reaches 48 dp through hitSlop, not a taller box, so the row keeps its Figma height;
// in React Native 0.86 a tap there still arrives past the row's edge, as nothing clips.

export interface HomePatientsHeaderProps {
  /** "View all". Left out: the link is greyed out. */
  onViewAll?: () => void;
}

export const HomePatientsHeader: React.FC<HomePatientsHeaderProps> = ({ onViewAll }) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  const titleSize = fs('homeSectionTitle');
  const titleLineH = isTablet
    ? scale(dimens.homeSectionTitleLineHeight.tablet)
    : dimens.homeSectionTitleLineHeight.phone;
  const linkSize = fs('homeViewAll');
  const chevron = isTablet ? scale(dimens.homeChevron.tablet) : dimens.homeChevron.phone;
  const linkGap = isTablet ? scale(dimens.homeViewAllGap.tablet) : dimens.homeViewAllGap.phone;

  const viewAllLabel = t('home.viewAll');

  // No handler means nothing to press, so the link reads as disabled and greys out.
  const linkDisabled = !onViewAll;
  const linkColor = linkDisabled ? colors.textDisabled : colors.primary;
  // What the link's own height is short of the 48 dp touch area, split above and below.
  const linkSlop = Math.max(0, (MIN_TOUCH - linkSize) / 2);

  return (
    <View style={styles.row}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: titleSize, lineHeight: titleLineH }]}
      >
        <Text
          style={[
            styles.title,
            { fontSize: titleSize, letterSpacing: letterSpacing.homeSectionTitle },
          ]}
        >
          {t('home.patientsSectionTitle')}
        </Text>{' '}
        <Text
          style={[
            styles.title,
            { fontSize: titleSize, letterSpacing: letterSpacing.homeSectionNote },
          ]}
        >
          {t('home.patientsSectionNote')}
        </Text>
      </Text>

      <TouchableOpacity
        testID={HOME_TEST_IDS.patientsHeader.viewAll}
        onPress={onViewAll}
        disabled={linkDisabled}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={viewAllLabel}
        accessibilityState={{ disabled: linkDisabled }}
        hitSlop={{ top: linkSlop, bottom: linkSlop, left: 0, right: 0 }}
        style={styles.link}
      >
        <Text
          style={[styles.linkText, { fontSize: linkSize, lineHeight: linkSize, color: linkColor }]}
        >
          {viewAllLabel}
        </Text>
        <View style={{ marginLeft: linkGap }}>
          <AppIcon name="chevronRightLine" size={chevron} color={linkColor} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  title: {
    fontWeight: '700',
    color: colors.homeSectionTitle,
  },

  link: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  linkText: {
    fontWeight: '700',
  },
});
