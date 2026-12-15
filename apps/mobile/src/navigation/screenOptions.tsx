import type { NativeStackHeaderProps, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { BrandAppBar } from '@/core/ui/BrandAppBar';
import { DeliveryAppBar } from '@/features/delivery-details/components/DeliveryAppBar';
import { PatientAppBar } from '@/features/labour-care-guide/components/PatientAppBar';
import type { HeaderNavigation } from '@/features/labour-care-guide/components/PatientHeader';
import type { VisitRouteParams } from './types';

/**
 * The header presets (MOBILE_STACK §3.1). A navigator group picks the default its screens
 * mostly need; an exception overrides it with one `options={…}` on the screen.
 */
export const brandAppBar: NativeStackNavigationOptions = {
  headerShown: true,
  header: () => <BrandAppBar />,
};

export const noHeader: NativeStackNavigationOptions = {
  headerShown: false,
};

/**
 * Which patient bar a labour route draws: the labour `PatientAppBar` (Timeline, capture), or the Stage 3 form's own look
 * (`delivery`: Figma "Delivery Details" 1:10966, Lato Black name, the four-step strip inside the white block; close only).
 */
type PatientBarLook = 'labour' | 'delivery';

// Only labour routes use these presets, and each carries its visit (VisitRouteParams).
const patientHeader = (navigation: HeaderNavigation, look: PatientBarLook = 'labour'): NativeStackNavigationOptions => ({
  headerShown: true,
  statusBarStyle: 'dark', // the patient header is white; light icons vanish on it
  header: ({ navigation: stack, route }: NativeStackHeaderProps) => {
    const { visitUuid } = route.params as VisitRouteParams;
    // Back / ✕ is the navigator's back: a screen's own leave guard (`beforeRemove`) still asks first.
    const onNavigate = () => stack.goBack();
    return look === 'delivery' ? (
      <DeliveryAppBar visitUuid={visitUuid} onClose={onNavigate} />
    ) : (
      <PatientAppBar visitUuid={visitUuid} navigation={navigation} onNavigate={onNavigate} />
    );
  },
});

/** Timeline: the patient, LCG / Postpartum shortcuts, close. */
export const patientAppBar = patientHeader('close');

/** Card capture: back first; the screen's own guard asks to save before leaving. */
export const patientCaptureAppBar = patientHeader('back');

/** Stage 3 Delivery Details: the patient, LCG / Postpartum shortcuts, ✕ and the strip; the screen hides it sideways with the keyboard up. */
export const deliveryAppBar = patientHeader('close', 'delivery');
