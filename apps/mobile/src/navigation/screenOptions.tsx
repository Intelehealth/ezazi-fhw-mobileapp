import type { NativeStackHeaderProps, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { BrandAppBar } from '@/core/ui/BrandAppBar';
import { PatientAppBar } from '@/features/labour-care-guide/components/PatientAppBar';
import type { HeaderNavigation } from '@/features/labour-care-guide/components/PatientHeader';
import type { VisitRouteParams } from './types';

/**
 * The header presets (MOBILE_STACK §3.1). A navigator group picks the default its screens
 * mostly need; an exception overrides it with one `options={…}` on the screen.
 *
 * Every preset sets its own status bar style. Once one screen sets a style, the
 * navigator applies a style on every screen change, and a screen that sets none
 * gets white icons. So Home, after End Shift, would show white icons on a white bar.
 * 'dark' is the same dark icons App.tsx's "auto" gives in light mode.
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

/** A screen that draws its own header on white (End Shift, and Transfer Patients To in U12). */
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
