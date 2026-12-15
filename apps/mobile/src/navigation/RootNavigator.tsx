import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { useAuthStore } from '@/core/session/auth.store';
import { ApiProgressOverlay } from '@/core/ui/ApiProgressOverlay';
import { LowBatteryDialog } from '@/core/ui/LowBatteryDialog';
import { brandAppBar, noHeader } from './screenOptions';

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
import { TimelineScreen } from '@/features/labour-care-guide/screens/TimelineScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const status = useAuthStore((s) => s.status);

  const needsAuthStack = status === 'needsSetup' || status === 'needsLogin';

  return (
    <>
    <NavigationContainer>
      <Stack.Navigator
        // Default: no header. A group opts in with screenOptions={brandAppBar};
        // a single screen overrides its group with options={…}.
        screenOptions={noHeader}
        // Setup vs Login is app logic (first-run vs returning-with-expired-
        // session), not screen order — both are always registered below so
        // in-stack navigation between them still works either way.
        initialRouteName={needsAuthStack ? (status === 'needsSetup' ? 'Setup' : 'Login') : undefined}
      >
        {status === 'unknown' && <Stack.Screen name="Splash" component={SplashScreen} />}

        {needsAuthStack && (
          <>
            <Stack.Screen name="Setup" component={SetupScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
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
            <Stack.Screen name="Timeline" component={TimelineScreen} />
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
            {/* Has its own PatientHeader — opts out of the app bar */}
            <Stack.Screen name="Timeline" component={TimelineScreen} options={noHeader} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
    <ApiProgressOverlay />
    <LowBatteryDialog />
    </>
  );
};
