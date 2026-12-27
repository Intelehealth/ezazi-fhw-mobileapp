import React, { useRef, useState } from 'react';
import {
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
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
import { syncNow } from '@/core/session/manualSync';
import { checkEndShiftEntry } from '@/core/session/endShiftEntry';
import { useResetAppStore } from '@/core/session/resetApp.store';
import { showToast } from '@/core/utils/toast';
import { MenuCard } from './MenuCard';
import { LogoutDialog } from './LogoutDialog';
import { EndShiftOfflineDialog } from './EndShiftOfflineDialog';

/**
 * The app bar — client wordmark, "Last Refreshed", the green sync icon and the menu
 * button. Mounted by the navigator (`brandAppBar` in navigation/screenOptions), never
 * by a screen. It wires its own taps, on every screen with the bar: the sync icon runs
 * the manual sync, the menu button opens the menu card, whose rows log out, reset the
 * app and open End Shift.
 * Drawn only while someone is logged in.
 * Tablet sizes are the design's (600dp reference); phone sizes are theme tokens.
 */

// setup_logo.png is pre-cropped (no padding) — same aspect as authFormScreen.styles
const LOGO_ASPECT = 364 / 144;

const MIN_TOUCH = 48; // Android guidance: no touch target smaller than this (UI_CONVENTIONS §11)
const TOWARD = 4;     // short reach toward the other button, so they never overlap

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

export const BrandAppBar: React.FC = () => {
  const { t } = useTranslation();
  const { isTablet, scale, fromFigma } = useResponsive();

  // Read only once the schema is in: before that there is no table, and before
  // login there is no database to open (CLAUDE.md tripwire 11).
  const dbReady = useDbBootstrapStore((s) => s.phase === 'ready');

  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  const providerUuid = useAuthStore((s) => s.userUuid);
  const logout = useAuthStore((s) => s.logout);
  const startReset = useResetAppStore((s) => s.startReset);
  // The header sits inside its screen's navigation context, so this is that screen's navigation.
  const navigation = useNavigation();

  // The legacy's first-sync dialog blocks every tap; the sync icon and the rows wait for it too.
  const firstSyncRunning = useDbBootstrapStore(
    (s) => s.phase === 'preparing' || s.phase === 'hydrating',
  );
  // Each screen in the stack has its own bar, so this state is this bar's own. Every dialog
  // here is a Modal and draws over the whole screen.
  const [menuOpen, setMenuOpen] = useState(false);
  const [askingLogout, setAskingLogout] = useState(false);
  const [endShiftOffline, setEndShiftOffline] = useState(false);
  // A second End Shift tap while the first check runs does nothing.
  const checkingEndShift = useRef(false);

  // Each row closes the menu first, then acts.
  const onLogoutRow = () => {
    setMenuOpen(false);
    setAskingLogout(true);
  };

  const onResetRow = () => {
    setMenuOpen(false);
    void startReset(); // its dialogs are mounted once, in RootNavigator
  };

  // The legacy order (HomeActivity.java:535-597): offline, then no visit held, then open.
  const onEndShiftRow = async () => {
    setMenuOpen(false);
    if (checkingEndShift.current) return;
    checkingEndShift.current = true;
    try {
      const entry = await checkEndShiftEntry(providerUuid);
      // The screen may have changed while the check ran; only the bar on top acts.
      if (!navigation.isFocused()) return;
      if (entry === 'open') {
        navigation.navigate('EndShift');
      } else if (entry === 'offline') {
        setEndShiftOffline(true);
      } else if (entry === 'noneHeld') {
        showToast(t('menu.noVisitsToAssign')); // short, as the legacy
        setAskingLogout(true); // then the logout question, as the legacy
      }
      // null: the read failed and was logged; nothing shows, as the legacy.
    } finally {
      checkingEndShift.current = false;
    }
  };

  const statusBarH = Platform.OS === 'android' ? (StatusBar.currentHeight ?? dimens.statusBarFallback) : 0;

  // Logged out, the bar keeps only the status bar's height (Android's INVISIBLE, not GONE):
  // it holds the screen below the status bar, and ScreenLayout counts on that.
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
  const hPad       = isTablet ? scale(dimens.appBarHPadTablet) : dimens.appBarHPad;

  // 48 x 48 touch areas, worked out from the sizes. Sync reaches left toward the text, menu
  // right toward the screen edge: neither side has a button to overlap.
  const syncSlop = {
    top:    Math.max(0, (MIN_TOUCH - syncSize) / 2),
    bottom: Math.max(0, (MIN_TOUCH - syncSize) / 2),
    left:   Math.max(0, MIN_TOUCH - syncSize - TOWARD),
    right:  TOWARD,
  };
  const menuSlop = {
    top:    Math.max(0, (MIN_TOUCH - menuButton) / 2),
    bottom: Math.max(0, (MIN_TOUCH - menuButton) / 2),
    left:   TOWARD,
    right:  Math.max(0, MIN_TOUCH - menuButton - TOWARD),
  };

  const syncIcon = <AppIcon name="refresh" size={syncSize} color={colors.appBarSync} />;
  // The glyph fills the button: its 24 × 24 box is the whole 40 × 40 Figma button.
  const menuIcon = <AppIcon name="menu" size={menuButton} color={colors.appBarText} />;
  const menuBox  = [styles.menuBox, { width: menuButton, height: menuButton, borderRadius: menuRadius }];

  return (
    <View testID="brand-app-bar" style={[styles.container, { paddingTop: statusBarH }]}>
      <View style={[styles.row, { height: barHeight, paddingLeft: hPad }]}>
        <Image
          source={clientConfig.assets.setupLogo ?? clientConfig.assets.logo}
          style={{ height: logoH, width: logoH * LOGO_ASPECT }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />

        {/* This container fills the row's height and reaches the screen edge, so both
            buttons' reach areas stay inside it and keep working if a parent ever clips. */}
        <View testID="brand-app-bar-actions" style={[styles.right, { paddingRight: hPad }]}>
          <View style={{ marginRight: syncGap }}>
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {t('appBar.lastRefreshed')}
            </Text>
            <Text style={[styles.refreshTxt, { fontSize: textSize, lineHeight: textLineH }]}>
              {dbReady ? <LastRefreshedTime /> : '—'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={syncNow}
            disabled={firstSyncRunning}
            accessibilityRole="button"
            accessibilityLabel={t('appBar.a11y.sync')}
            hitSlop={syncSlop}
            activeOpacity={0.7}
            style={{ marginRight: menuGap }}
          >
            {syncIcon}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('appBar.a11y.menu')}
            hitSlop={menuSlop}
            activeOpacity={0.7}
            style={menuBox}
          >
            {menuIcon}
          </TouchableOpacity>
        </View>
      </View>

      {/* Its top is the bar's bottom edge: the status bar, the row, then the 1 dp bottom border. */}
      <MenuCard
        visible={menuOpen}
        top={statusBarH + barHeight + 1}
        onClose={() => setMenuOpen(false)}
        onResetApp={onResetRow}
        onLogout={onLogoutRow}
        onEndShift={() => void onEndShiftRow()}
        disabled={firstSyncRunning}
      />

      <LogoutDialog
        visible={askingLogout}
        onConfirm={() => {
          setAskingLogout(false); // closed first, so Yes cannot run twice
          void logout(); // the status change unmounts every bar
        }}
        onDismiss={() => setAskingLogout(false)}
      />

      <EndShiftOfflineDialog visible={endShiftOffline} onClose={() => setEndShiftOffline(false)} />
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
    alignSelf:     'stretch',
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
