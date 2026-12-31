import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The header of End Shift and Transfer Patients To: outlined back button, title,
 * the line under it, and the green sync icon. Figma 172:4964. It does not pad for
 * the status bar: the screen does that.
 */

const MIN_TOUCH = 48; // Android guidance: no touch target smaller than this (UI_CONVENTIONS §11)

/** Even reach on every side, so a square of `size` gets a touch area of at least 48 × 48. */
const reachTo48 = (size: number) => {
  const reach = Math.max(0, (MIN_TOUCH - size) / 2);
  return { top: reach, bottom: reach, left: reach, right: reach };
};

export interface ShiftHeaderProps {
  /** Already translated. */
  title: string;
  /** Already translated. */
  subtitle: string;
  onBack: () => void;
  /** Left out, the sync icon is drawn but is not a button. */
  onSyncPress?: () => void;
}

export const ShiftHeader: React.FC<ShiftHeaderProps> = ({ title, subtitle, onBack, onSyncPress }) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale, fromFigma, cornerRadius } = useResponsive();

  const backSize = isTablet ? scale(dimens.patientBackButton.tablet) : dimens.patientBackButton.phone;
  const backBorder = isTablet ? scale(dimens.shiftBackBorder.tablet) : dimens.shiftBackBorder.phone;
  const glyphSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;
  const headerGap = isTablet ? scale(dimens.shiftHeaderGap.tablet) : dimens.shiftHeaderGap.phone;
  const titleGap = isTablet ? scale(dimens.shiftTitleGap.tablet) : dimens.shiftTitleGap.phone;
  const syncGap = isTablet ? scale(dimens.shiftSyncGap.tablet) : dimens.shiftSyncGap.phone;
  const syncSize = isTablet ? fromFigma(35) : dimens.appBarSyncIcon;

  const syncIcon = <AppIcon name="refresh" size={syncSize} color={colors.appBarSync} />;

  // Nothing in this row clips, so the reach areas outside the buttons' boxes still take taps.
  return (
    <View style={styles.row}>
      <TouchableOpacity
        testID={SHIFT_TEST_IDS.header.back}
        accessibilityRole="button"
        accessibilityLabel={t('common.a11y.goBack')}
        onPress={onBack}
        hitSlop={reachTo48(backSize)}
        style={[
          styles.back,
          {
            width: backSize,
            height: backSize,
            borderRadius: cornerRadius,
            borderWidth: backBorder,
          },
        ]}
      >
        <AppIcon name="chevronLeftLine" size={glyphSize} color={colors.primary} />
      </TouchableOpacity>

      <View style={[styles.column, { marginLeft: headerGap, marginRight: syncGap }]}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { fontSize: fs('registrationTitle') }]}
        >
          {title}
        </Text>

        <Text style={[styles.subtitle, { fontSize: fs('registrationSubtitle'), marginTop: titleGap }]}>
          {subtitle}
        </Text>
      </View>

      {onSyncPress ? (
        <TouchableOpacity
          testID={SHIFT_TEST_IDS.header.sync}
          accessibilityRole="button"
          accessibilityLabel={t('appBar.a11y.sync')}
          onPress={onSyncPress}
          hitSlop={reachTo48(syncSize)}
          activeOpacity={0.7}
        >
          {syncIcon}
        </TouchableOpacity>
      ) : (
        <View testID={SHIFT_TEST_IDS.header.syncIcon}>{syncIcon}</View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // Back button and sync icon are centred on the title column.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  back: {
    backgroundColor: colors.white,
    borderColor: colors.borderFigma,
    alignItems: 'center',
    justifyContent: 'center',
  },

  column: {
    flex: 1,
  },

  title: {
    color: colors.shiftTitle,
    fontWeight: '900',
    letterSpacing: letterSpacing.shiftTitle,
  },

  subtitle: {
    color: colors.shiftSubtitle,
    fontWeight: '400',
  },
});
