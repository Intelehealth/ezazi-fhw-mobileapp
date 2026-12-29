import type { NativeStackHeaderProps, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { BrandAppBar } from '@/core/ui/BrandAppBar';
import { PatientAppBar } from '@/features/labour-care-guide/components/PatientAppBar';
import type { HeaderNavigation } from '@/features/labour-care-guide/components/PatientHeader';
import type { VisitRouteParams } from './types';

/**
 * Header presets (MOBILE_STACK §3.1): a navigator group picks a default; a screen overrides it with
 * `options={…}`. Each sets its status bar style: once any screen sets one, a screen that sets none
 * gets white icons (Home after End Shift: white on white). These are the only setting: App.tsx's
 * old StatusBar "auto" turned the icons white whenever the phone was in dark mode.
 */
export const brandAppBar: NativeStackNavigationOptions = {
  headerShown: true,
  statusBarStyle: 'dark',
  header: () => <BrandAppBar />,
};

export const noHeader: NativeStackNavigationOptions = {
  headerShown: false,
  statusBarStyle: 'dark',
};

/** The splash screen: no header, and white icons on its brand purple. */
export const noHeaderOnPurple: NativeStackNavigationOptions = {
  headerShown: false,
  statusBarStyle: 'light', // dark icons vanish on the purple
};

/** A screen that draws its own header on white (End Shift and Transfer Patients To). */
export const ownHeader: NativeStackNavigationOptions = {
  headerShown: false,
  statusBarStyle: 'dark', // the screen is white; light icons vanish on it
};

// Only labour routes use these presets, and each carries its visit (VisitRouteParams).
const patientHeader = (navigation: HeaderNavigation): NativeStackNavigationOptions => ({
  headerShown: true,
  statusBarStyle: 'dark', // the patient header is white; light icons vanish on it
  header: ({ navigation: stack, route }: NativeStackHeaderProps) => (
    <PatientAppBar
      visitUuid={(route.params as VisitRouteParams).visitUuid}
      navigation={navigation}
      onNavigate={() => stack.goBack()}
    />
  ),
});

/** Timeline: the patient, LCG / Postpartum shortcuts, close. */
export const patientAppBar = patientHeader('close');

/** Card capture: back first; the screen's own guard asks to save before leaving. */
export const patientCaptureAppBar = patientHeader('back');
