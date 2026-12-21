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
import { colors, dimens, fontSizes, spacing } from '@/core/config/theme';
import { clientConfig } from '@/core/config/clients';
import { format24HourTime, formatDate } from '@/core/utils/calendar';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { appState, PULL_EPOCH } from '@/core/db/schema';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';

/**
 * The app bar — client wordmark, "Last Refreshed" + hamburger menu. Mounted by
 * the navigator (`brandAppBar` in navigation/screenOptions), never by a screen.
 * Tablet sizes are the design's (600dp reference); phone sizes are theme tokens.
 */

// setup_logo.png is pre-cropped (no padding) — same aspect as authFormScreen.styles
const LOGO_ASPECT = 364 / 144;

interface BrandAppBarProps {
  /** Omit while there's no menu to open — the icon then renders static. */
  onMenuPress?: () => void;
}

/**
 * "02 Dec 2026 16:44" — the stored cursor as the legacy shows it, through the shared date
 * helpers. The string is NOT converted to an instant first: the helpers read it as wall-clock,
 * so the time on the bar is the one in the column (Arpan: match the legacy per column).
 */
const formatLastRefreshed = (stored: string): string => `${formatDate(stored)} ${format24HourTime(stored)}`;

/**
 * The pull cursor: the server's time of the last pull that landed (Arpan,
 * 2026-12-11), or a dash at the epoch. Live, so a pull that moves it shows at once.
 */
function LastRefreshedTime(): string {
  const { data } = useLiveQuery(
    getDb().select({ cursor: appState.last_successful_pull_time }).from(appState),
  );
  const cursor = data[0]?.cursor ?? PULL_EPOCH;
  if (cursor === PULL_EPOCH) return '—';
  // Trimmed: the column carries the legacy's trailing space (see PULL_EPOCH).
  return formatLastRefreshed(cursor.trim());
}

export const BrandAppBar: React.FC<BrandAppBarProps> = ({ onMenuPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();

  // Read only once the schema is in: before that there is no table, and before
  // login there is no database to open (CLAUDE.md tripwire 11).
  const dbReady = useDbBootstrapStore((s) => s.phase === 'ready');

  const statusBarH = Platform.OS === 'android' ? (StatusBar.currentHeight ?? dimens.statusBarFallback) : 0;
  const barHeight  = isTablet ? scale(56) : dimens.appBarHeight;
  const logoH      = isTablet ? scale(28) : dimens.appBarLogoHeight;
  const textSize   = isTablet ? scale(13) : fontSizes.appBarRefreshed.phone;
  const textLineH  = isTablet ? scale(17) : dimens.appBarTextLineHeight;
  const menuSize   = isTablet ? scale(24) : dimens.appBarMenuIcon;
  const hPad       = isTablet ? scale(30) : dimens.appBarHPad;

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
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {dbReady ? <LastRefreshedTime /> : '—'}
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
    gap:           spacing.lg,
  },

  refreshTxt: {
    color: colors.secondaryTextFigma,
  },
});
