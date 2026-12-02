import React from 'react';
import {
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/core/ui/icons';
import { Text } from './Text';
import { colors } from '@/core/config/theme';
import { clientConfig } from '@/core/config/clients';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The app bar — client wordmark, "Last Refreshed" + hamburger menu. Mounted by
 * the navigator (`brandAppBar` in navigation/screenOptions), never by a screen.
 * Tablet sizes are the design's (600dp reference); phone has its own literals.
 */

// setup_logo.png is pre-cropped (no padding) — same aspect as authFormScreen.styles
const LOGO_ASPECT = 364 / 144;

interface BrandAppBarProps {
  /** Omit while there's no menu to open — the icon then renders static. */
  onMenuPress?: () => void;
}

export const BrandAppBar: React.FC<BrandAppBarProps> = ({ onMenuPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();

  const statusBarH = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0;
  const barHeight  = isTablet ? scale(56) : 52;
  const logoH      = isTablet ? scale(28) : 24;
  const textSize   = isTablet ? scale(13) : 11;
  const textLineH  = isTablet ? scale(17) : 14;
  const menuSize   = isTablet ? scale(24) : 22;
  const hPad       = isTablet ? scale(30) : 20;

  const menuIcon = <AppIcon name="menu" size={menuSize} color={colors.secondaryTextFigma} />;

  return (
    <View testID="brand-app-bar" style={[styles.container, { paddingTop: statusBarH }]}>
      <View style={[styles.row, { height: barHeight, paddingHorizontal: hPad }]}>
        <Image
          source={clientConfig.assets.setupLogo ?? clientConfig.assets.logo}
          style={{ height: logoH, width: logoH * LOGO_ASPECT }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />

        <View style={styles.right}>
          <View>
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {t('appBar.lastRefreshed')}
            </Text>
            {/*
              A dash until SYNC_PLAN.md 13.2 puts a real timestamp back. Better
              than what was here: the old value was `new Date()` at module load,
              so every cold start claimed a refresh that never happened.
            */}
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {'—'}
            </Text>
          </View>

          {onMenuPress ? (
            <TouchableOpacity
              onPress={onMenuPress}
              accessibilityRole="button"
              accessibilityLabel={t('appBar.a11y.menu')}
              hitSlop={8}
              activeOpacity={0.7}
            >
              {menuIcon}
            </TouchableOpacity>
          ) : (
            menuIcon
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor:   colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.appBarBorder,
  },

  row: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
  },

  right: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           24,
  },

  refreshTxt: {
    color: colors.secondaryTextFigma,
  },
});
