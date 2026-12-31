import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Lato_400Regular, Lato_700Bold, Lato_900Black } from '@expo-google-fonts/lato';
import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RootNavigator, openNotificationScreen } from '@/navigation/RootNavigator';
import { ThemeProvider } from '@/core/ui/ThemeContext';
import { useMonitorService } from '@/core/services/monitor';
import { useBatteryGuard } from '@/core/services/batteryGuard';
import { handleFcmTap, useFcm } from '@/core/services/fcm';
import { useNotifications, type NotificationTap } from '@/core/services/notifications';
import { useDbDevTools } from '@/core/db/devtools';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import '@/core/i18n';

// Keep the native splash up until the fonts load — core/ui/Text.tsx assumes the
// Lato faces (and DM Sans, for callers that set it with fontFamily) are registered before anything renders.
void SplashScreen.preventAutoHideAsync();

/** Every notification tap, ours or a push Android showed: a patients-shifted one also syncs; then its screen opens. */
function onNotificationTap(tap: NotificationTap): void {
  handleFcmTap(tap);
  openNotificationScreen(tap);
}

// Note: Drizzle needs no DB provider — import `db` from '@/core/db' and read via
// `useLiveQuery` in components. Do NOT gate the app on `useMigrations` here: migrations
// run through `migrate()` inside `ensureSchema()`, after login, triggered from Home.
// Applying them on boot would create the database for a logged-out user
// (ARCHITECTURE_RULES §6 "DB lifecycle").
export default function App() {
  const [fontsLoaded] = useFonts({
    Lato_400Regular,
    Lato_700Bold,
    Lato_900Black,
    DMSans_400Regular,
    DMSans_500Medium,
  });
  const authStatus = useAuthStore((s) => s.status);
  const dbPhase = useDbBootstrapStore((s) => s.phase);

  useMonitorService(authStatus === 'authenticated');
  useBatteryGuard(authStatus === 'authenticated');
  // Taps open their screen only once the tables exist; logout clears every notification.
  const notificationsOn = authStatus === 'authenticated' && dbPhase === 'ready';
  useNotifications(notificationsOn, onNotificationTap);
  // Push: the token upload, pushes with the app open, and taps on pushes Android showed itself.
  useFcm(notificationsOn, onNotificationTap);

  // Drizzle Studio, dev builds only. `dbPhase` is passed as a re-render
  // trigger and is never read — core/db/devtools.ts says why the handle
  // cannot simply be fetched here.
  useDbDevTools(dbPhase);

  useEffect(() => {
    if (fontsLoaded) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          {/* No StatusBar here: each screen sets its own icon colour (navigation/screenOptions.tsx). */}
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
