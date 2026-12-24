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
import { colors, dimens, fontSizes } from '@/core/config/theme';
import { clientConfig } from '@/core/config/clients';
import { format24HourTime, formatDate } from '@/core/utils/calendar';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { appState, PULL_EPOCH } from '@/core/db/schema';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { useAuthStore } from '@/core/session/auth.store';

/**
 * The app bar — client wordmark, "Last Refreshed", the green sync icon and the menu
 * button. Mounted by the navigator (`brandAppBar` in navigation/screenOptions), never
 * by a screen.
 * Drawn only while someone is logged in.
 * Tablet sizes are the design's (600dp reference); phone sizes are theme tokens.
 */

// setup_logo.png is pre-cropped (no padding) — same aspect as authFormScreen.styles
const LOGO_ASPECT = 364 / 144;

// Each button reaches only 4 toward the other, so the two tap areas never overlap.
const SYNC_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 4 };
const MENU_HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 8 };

interface BrandAppBarProps {
  /**
   * Left out, the icon is drawn but is not a button. The bar wires its own taps
   * from inside core, never from a screen.
   */
  onMenuPress?: () => void;
  /**
   * Left out, the icon is drawn but is not a button. The bar wires its own taps
   * from inside core, never from a screen.
   */
  onSyncPress?: () => void;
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

export const BrandAppBar: React.FC<BrandAppBarProps> = ({ onMenuPress, onSyncPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale, fromFigma } = useResponsive();

  // Read only once the schema is in: before that there is no table, and before
  // login there is no database to open (CLAUDE.md tripwire 11).
  const dbReady = useDbBootstrapStore((s) => s.phase === 'ready');

  const loggedIn = useAuthStore((s) => s.status === 'authenticated');

  const statusBarH = Platform.OS === 'android' ? (StatusBar.currentHeight ?? dimens.statusBarFallback) : 0;

  // Logged out, the bar is not shown, but it keeps the status bar's height
  // (like Android's View.INVISIBLE, not GONE): the bar is what holds the screen
  // below the status bar, and ScreenLayout counts on that.
  if (!loggedIn) return <View testID="brand-app-bar-hidden" style={{ height: statusBarH }} />;

  const barHeight  = isTablet ? fromFigma(64) : dimens.appBarHeight;
  const logoH      = isTablet ? scale(28) : dimens.appBarLogoHeight;
  const textSize   = isTablet ? scale(13) : fontSizes.appBarRefreshed.phone;
  const textLineH  = isTablet ? scale(17) : dimens.appBarTextLineHeight;
  const menuButton = isTablet ? fromFigma(40) : dimens.appBarMenuButton;
  const menuRadius = isTablet ? fromFigma(8) : dimens.appBarMenuButtonRadius;
  const syncSize   = isTablet ? fromFigma(35) : dimens.appBarSyncIcon;
  const syncGap    = isTablet ? fromFigma(16) : dimens.appBarSyncGap;
  const menuGap    = isTablet ? fromFigma(14.5) : dimens.appBarMenuGap;
  const hPad       = isTablet ? scale(30) : dimens.appBarHPad;

  const syncIcon = <AppIcon name="refresh" size={syncSize} color={colors.appBarSync} />;
  // The glyph fills the button: its 24 × 24 box is the whole 40 × 40 Figma button.
  const menuIcon = <AppIcon name="menu" size={menuButton} color={colors.appBarText} />;
  const menuBox  = [styles.menuBox, { width: menuButton, height: menuButton, borderRadius: menuRadius }];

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
          <View style={{ marginRight: syncGap }}>
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {t('appBar.lastRefreshed')}
            </Text>
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {dbReady ? <LastRefreshedTime /> : '—'}
            </Text>
          </View>

          {onSyncPress ? (
            <TouchableOpacity
              onPress={onSyncPress}
              accessibilityRole="button"
              accessibilityLabel={t('appBar.a11y.sync')}
              hitSlop={SYNC_HIT_SLOP}
              activeOpacity={0.7}
              style={{ marginRight: menuGap }}
            >
              {syncIcon}
            </TouchableOpacity>
          ) : (
            <View style={{ marginRight: menuGap }}>{syncIcon}</View>
          )}

          {onMenuPress ? (
            <TouchableOpacity
              onPress={onMenuPress}
              accessibilityRole="button"
              accessibilityLabel={t('appBar.a11y.menu')}
              hitSlop={MENU_HIT_SLOP}
              activeOpacity={0.7}
              style={menuBox}
            >
              {menuIcon}
            </TouchableOpacity>
          ) : (
            <View style={menuBox}>{menuIcon}</View>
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
  },

  // The white 40 × 40 button around the ☰.
  menuBox: {
    backgroundColor: colors.white,
    alignItems:      'center',
    justifyContent:  'center',
  },

  refreshTxt: {
    color: colors.appBarText,
  },
});
