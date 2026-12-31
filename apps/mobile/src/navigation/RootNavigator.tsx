import React from 'react';
import { CommonActions, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import type { NotificationTap } from '@/core/services/notifications';
import { useAuthStore } from '@/core/session/auth.store';
import { ApiProgressOverlay } from '@/core/ui/ApiProgressOverlay';
import { LowBatteryDialog } from '@/core/ui/LowBatteryDialog';
import { ResetAppDialogsHost } from '@/core/ui/ResetAppDialogsHost';
import {
  brandAppBar,
  noHeader,
  noHeaderOnPurple,
  ownHeader,
  patientAppBar,
  patientCaptureAppBar,
} from './screenOptions';
import { endRegistrationIfOffStack } from './registrationWatch';

import { SplashScreen } from '@/features/auth/screens/SplashScreen';
import { SetupScreen } from '@/features/auth/screens/SetupScreen';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { PrivacyNoticeScreen } from '@/features/auth/screens/PrivacyNoticeScreen';
import { ForgotPasswordRequestOtpScreen } from '@/features/auth/screens/ForgotPasswordRequestOtpScreen';
import { ForgotPasswordVerifyOtpScreen } from '@/features/auth/screens/ForgotPasswordVerifyOtpScreen';
import { ForgotPasswordResetScreen } from '@/features/auth/screens/ForgotPasswordResetScreen';
import { HomeScreen } from '@/features/home/screens/HomeScreen';
import { PatientPersonalInfoScreen } from '@/features/patient/screens/PatientPersonalInfoScreen';
import { PatientAddressInfoScreen } from '@/features/patient/screens/PatientAddressInfoScreen';
import { PatientPopupScreen } from '@/features/patient/screens/PatientPopupScreen';
import { PatientDetailScreen } from '@/features/patient/screens/PatientDetailScreen';
import { SearchPatientScreen } from '@/features/search/screens/SearchPatientScreen';
import { PregnancyDetailsScreen } from '@/features/pregnancy-details/screens/PregnancyDetailsScreen';
import { CardCaptureScreen } from '@/features/labour-care-guide/screens/CardCaptureScreen';
import { TimelineScreen } from '@/features/labour-care-guide/screens/TimelineScreen';
import { EndShiftScreen } from '@/features/shift/screens/EndShiftScreen';
import { TransferPatientsScreen } from '@/features/shift/screens/TransferPatientsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Module level, not a hook: RootNavigator.test calls RootNavigator as a plain function. */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Opens the screen a notification tap names: back to it if it is in the stack, otherwise on top. */
export function openNotificationScreen(tap: NotificationTap): void {
  if (!tap.opens || !navigationRef.isReady()) return;
  const params = tap.buttonId === 'default' ? tap.params : { ...tap.params, button: tap.buttonId };
  navigationRef.dispatch(CommonActions.navigate(tap.opens, params, { pop: true }));
}

const onNavigationReady = () => endRegistrationIfOffStack(navigationRef.getRootState());

export const RootNavigator: React.FC = () => {
  const status = useAuthStore((s) => s.status);

  const needsAuthStack = status === 'needsSetup' || status === 'needsLogin';

  return (
    <>
    <NavigationContainer
      ref={navigationRef}
      onStateChange={endRegistrationIfOffStack}
      onReady={onNavigationReady}
    >
      <Stack.Navigator
        // Default: no header. A group opts in with screenOptions={brandAppBar};
        // a single screen overrides its group with options={…}.
        screenOptions={noHeader}
        // Setup vs Login is app logic (first-run vs returning-with-expired-
        // session), not screen order — both are always registered below so
        // in-stack navigation between them still works either way.
        initialRouteName={needsAuthStack ? (status === 'needsSetup' ? 'Setup' : 'Login') : undefined}
      >
        {status === 'unknown' && (
          <Stack.Screen name="Splash" component={SplashScreen} options={noHeaderOnPurple} />
        )}

        {/* initialRouteName is read on the first mount only, while the status is still
            'unknown'. When Splash goes, the stack opens its FIRST registered screen, so
            the screen that status asks for must come first: a returning user gets Login,
            not first-time Setup (cold start with an expired token, and logout). */}
        {needsAuthStack &&
          (status === 'needsLogin' ? (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Setup" component={SetupScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Setup" component={SetupScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
            </>
          ))}

        {needsAuthStack && (
          <>
            {/* TEMPORARY — duplicate so SetupScreen's dev/QA shortcut can reach it
                pre-login. The real registration is in the authenticated group. */}
            <Stack.Screen name="PrivacyNotice" component={PrivacyNoticeScreen} options={brandAppBar} />
            <Stack.Screen
              name="ForgotPasswordRequest"
              component={ForgotPasswordRequestOtpScreen}
            />
            <Stack.Screen
              name="ForgotPasswordVerify"
              component={ForgotPasswordVerifyOtpScreen}
            />
            <Stack.Screen
              name="ForgotPasswordReset"
              component={ForgotPasswordResetScreen}
            />
            {/* TEMPORARY — registered here (not just under `authenticated`)
                so SetupScreen's dev/QA shortcut can reach it pre-login.
                Remove this duplicate registration once a real, authenticated
                entry point (a patient-list screen) exists. */}
            <Stack.Screen name="Timeline" component={TimelineScreen} options={patientAppBar} />
          </>
        )}

        {status === 'authenticated' && (
          <Stack.Group screenOptions={brandAppBar}>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="PrivacyNotice" component={PrivacyNoticeScreen} />
            {/* Patient registration, two steps. Inside the group, so both
                inherit brandAppBar - a route that omits it renders with no
                app bar at all. Each screen draws its own title, subtitle and
                stepper inside RegistrationStepLayout, below the bar. */}
            <Stack.Screen name="AddPatientPersonal" component={PatientPersonalInfoScreen} />
            <Stack.Screen name="AddPatientAddress" component={PatientAddressInfoScreen} />
            {/* Where step 2's save lands. In the group for the same reason as
                the two steps above it - it draws its own title and footer but
                the eZazi bar at the top is the group's. No options of its
                own. */}
            <Stack.Screen name="PatientRegistered" component={PatientPopupScreen} />
            {/* The patient profile — the same screen the popup is, minus its
                subtitle and its second footer button. Opened from a row on
                SearchPatient. In the group and with no options of its own, for
                the same reason as the popup above it. */}
            <Stack.Screen name="PatientProfile" component={PatientDetailScreen} />
            {/* Search Patient. In the group, so it gets the eZazi app bar. No options of its own. */}
            <Stack.Screen name="SearchPatient" component={SearchPatientScreen} />
            {/* Pregnancy Details, opened by Start Visit. In the group, so it gets the app bar. */}
            <Stack.Screen name="PregnancyDetails" component={PregnancyDetailsScreen} />
            {/* End Shift. It draws its own header on white, so no app bar: ownHeader overrides the group. */}
            <Stack.Screen name="EndShift" component={EndShiftScreen} options={ownHeader} />
            {/* Transfer Patients To, opened by End Shift's Continue. Its own header too, so ownHeader. */}
            <Stack.Screen name="TransferPatients" component={TransferPatientsScreen} options={ownHeader} />
            <Stack.Screen name="Timeline" component={TimelineScreen} options={patientAppBar} />
            <Stack.Screen name="CardCapture" component={CardCaptureScreen} options={patientCaptureAppBar} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
    <ApiProgressOverlay />
    <LowBatteryDialog />
    <ResetAppDialogsHost />
    </>
  );
};
