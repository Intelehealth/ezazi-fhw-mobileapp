import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Lato_400Regular, Lato_700Bold, Lato_900Black } from '@expo-google-fonts/lato';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RootNavigator } from '@/navigation/RootNavigator';
import { ThemeProvider } from '@/core/ui/ThemeContext';
import { useMonitorService } from '@/core/services/monitor';
import { useBatteryGuard } from '@/core/services/batteryGuard';
import { useAuthStore } from '@/core/session/auth.store';
import '@/core/i18n';

// Keep the native splash up until Lato is loaded — core/ui/Text.tsx assumes
// Lato_400Regular/Lato_700Bold are already registered (Lato_900Black too, used only by the Stage 3 form's title and patient name), so nothing should
// render (and fall back to the system font for a frame) before that.
void SplashScreen.preventAutoHideAsync();

// Note: Drizzle needs no DB provider — import `db` from '@/core/db' and read via
// `useLiveQuery` in components. Do NOT gate the app on `useMigrations` here: migrations
// run through `migrate()` inside `ensureSchema()`, after login, triggered from Home.
// Applying them on boot would create the database for a logged-out user
// (ARCHITECTURE_RULES §6 "DB lifecycle").
export default function App() {
  const [fontsLoaded] = useFonts({ Lato_400Regular, Lato_700Bold, Lato_900Black });
  const authStatus = useAuthStore((s) => s.status);

  useMonitorService(authStatus === 'authenticated');
  useBatteryGuard(authStatus === 'authenticated');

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
          <StatusBar style="auto" />
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
