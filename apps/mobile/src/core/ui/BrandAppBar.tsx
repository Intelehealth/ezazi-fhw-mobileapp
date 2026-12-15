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
import dayjs from 'dayjs';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { appState, PULL_EPOCH } from '@/core/db/schema';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';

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

/**
 * The pull cursor: the server's time of the last pull that landed (Arpan,
 * 2026-12-11), or a dash at the epoch. Live, so a pull that moves it shows at once.
 */
function LastRefreshedTime(): string {
  const { data } = useLiveQuery(
    getDb().select({ cursor: appState.last_successful_pull_time }).from(appState),
  );
  const cursor = data[0]?.cursor ?? PULL_EPOCH;
  return cursor === PULL_EPOCH ? '—' : dayjs(cursor).format('DD MMM YYYY HH:mm');
}

export const BrandAppBar: React.FC<BrandAppBarProps> = ({ onMenuPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();

  // Read only once the schema is in: before that there is no table, and before
  // login there is no database to open (CLAUDE.md tripwire 11).
  const dbReady = useDbBootstrapStore((s) => s.phase === 'ready');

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
    gap:           24,
  },

  refreshTxt: {
    color: colors.secondaryTextFigma,
  },
});
