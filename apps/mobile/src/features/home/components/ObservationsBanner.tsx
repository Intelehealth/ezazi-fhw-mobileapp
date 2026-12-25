import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The observations banner on Home. Figma 1:23472 (due) and 183:3129 (nothing due).
 *
 * A bell in a white circle, a title, and the patient count under it. With one or
 * more due it is pale red and carries a "View alerts" link; with none it is
 * grey-lilac and carries no link. The counts arrive as props — what is due
 * belongs to the labour module, and nothing here works it out.
 */

const MIN_TOUCH = 48; // Android guidance: no touch target smaller than this (UI_CONVENTIONS §11)
// The link gets there through a reach area, not a taller box, so the row keeps its
// Figma height; in React Native 0.86 a tap in that area still arrives past the card's
// edge, because nothing here clips.

// Close to the Figma shadow: y 4, blur 16, #1B163A at 6%.
const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: colors.successTextDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  default: { elevation: 3 },
});

export interface ObservationsBannerProps {
  /** Observations due now, as read from the labour module. 0 shows the "nothing due" look. */
  dueCount: number;
  /** Patients those observations belong to. */
  patientCount: number;
  /** "View alerts". There is no Alerts screen yet, so for now nothing passes it and the link is greyed out. */
  onViewAlerts?: () => void;
}

export const ObservationsBanner: React.FC<ObservationsBannerProps> = ({
  dueCount,
  patientCount,
  onViewAlerts,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  const isDue = dueCount > 0;
  const accent = isDue ? colors.observationsDueAccent : colors.observationsEmptyText;
  const background = isDue ? colors.observationsDueBg : colors.observationsEmptyBg;

  const minHeight = isTablet
    ? scale(dimens.observationsBannerHeight.tablet)
    : dimens.observationsBannerHeight.phone;
  const radius = isTablet
    ? scale(dimens.observationsBannerRadius.tablet)
    : dimens.observationsBannerRadius.phone;
  const inset = isTablet ? scale(dimens.homeCardInset.tablet) : dimens.homeCardInset.phone;
  const circle = isTablet ? scale(dimens.homeIconCircle.tablet) : dimens.homeIconCircle.phone;
  const iconSize = isTablet
    ? scale(dimens.observationsBannerIcon.tablet)
    : dimens.observationsBannerIcon.phone;
  const gap = isTablet ? scale(dimens.homeIconTextGap.tablet) : dimens.homeIconTextGap.phone;
  const chevron = isTablet ? scale(dimens.homeChevron.tablet) : dimens.homeChevron.phone;
  const titleLineH = isTablet
    ? scale(dimens.observationsTitleLineHeight.tablet)
    : dimens.observationsTitleLineHeight.phone;
  const lineLineH = isTablet
    ? scale(dimens.observationsLineLineHeight.tablet)
    : dimens.observationsLineLineHeight.phone;

  const title = isDue
    ? t('home.observationsDue', { count: dueCount })
    : t('home.noObservations');
  const patientsLine = t('home.patientsCount', { count: patientCount });
  const alertsLabel = t('home.viewAlerts');

  // No handler means nothing to press, so the link reads as disabled and greys out.
  const linkDisabled = !onViewAlerts;
  const linkColor = linkDisabled ? colors.textDisabled : colors.observationsDueAccent;
  // What the link's own height is short of the 48 dp touch area, split above and below.
  const linkSlop = Math.max(0, (MIN_TOUCH - lineLineH) / 2);

  return (
    <View
      testID="observations-banner"
      style={[
        styles.card,
        CARD_SHADOW,
        { minHeight, borderRadius: radius, padding: inset, backgroundColor: background },
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2 }]}>
          <AppIcon name="bell" size={iconSize} color={accent} />
        </View>

        <View style={[styles.text, { marginLeft: gap }]}>
          {/* Figma asks for Lato ExtraBold (800); Lato ships no 800 face, so Text draws it Bold. */}
          <Text
            style={[
              styles.title,
              { fontSize: fs('observationsTitle'), lineHeight: titleLineH, color: accent },
            ]}
          >
            {title}
          </Text>
          {/* core/ui/Text keeps a caller's own fontFamily. */}
          <Text
            style={[styles.line, { fontSize: fs('observationsLine'), lineHeight: lineLineH }]}
          >
            {patientsLine}
          </Text>
        </View>

        {isDue && (
          <TouchableOpacity
            testID="observations-view-alerts"
            onPress={onViewAlerts}
            disabled={linkDisabled}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={alertsLabel}
            accessibilityState={{ disabled: linkDisabled }}
            hitSlop={{ top: linkSlop, bottom: linkSlop, left: 0, right: 0 }}
            style={[styles.link, { marginLeft: gap }]}
          >
            <Text
              style={[
                styles.linkText,
                { fontSize: fs('observationsLine'), lineHeight: lineLineH, color: linkColor },
              ]}
            >
              {alertsLabel}
            </Text>
            <View style={{ marginLeft: gap }}>
              <AppIcon name="chevronRightLine" size={chevron} color={linkColor} />
            </View>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: on a phone the due title wraps to two lines.
  card: {},

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },

  text: {
    flex: 1,
  },

  title: {
    fontWeight: '800',
  },

  line: {
    fontFamily: 'DMSans_400Regular',
    color: colors.homeMutedText,
  },

  link: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  linkText: {
    fontFamily: 'DMSans_400Regular',
    textAlign: 'right',
  },
});
