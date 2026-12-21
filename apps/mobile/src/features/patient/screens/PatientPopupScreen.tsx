import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { showToast } from '@/core/utils/toast';
import { AddressSection } from '../components/AddressSection';
import { PatientDetailHeader } from '../components/PatientDetailHeader';
import { PatientIdentityCard } from '../components/PatientIdentityCard';
import { PatientRegistrationButton } from '../components/PatientRegistrationButton';
import { PersonalDetailsSection } from '../components/PersonalDetailsSection';
import { findOpenVisitUuid, useOpenVisitUuid } from '../stores/openVisit';
import { useRegistrationDraftStore } from '../stores/registrationDraft.store';
import { useRegisteredPatient } from '../stores/useRegisteredPatient';

/**
 * The full-screen popup a completed registration lands on — photo or initials,
 * id, and the details back in a read-only form, with Start Visit beside Back
 * to Dashboard.
 *
 * THIS IS THE POPUP, NOT THE PATIENT PROFILE. The profile is
 * PatientDetailScreen, a second screen reached from patient search; the two
 * share the header, the identity card and both sections and differ only in
 * their title, their subtitle, their footer, the edit origin, where the X
 * goes, and the profile's lock on another nurse's patient (never here).
 * If a change belongs to both, it goes in the shared component, never in one
 * of these two files.
 *
 * THE TITLE IS A HEADING, NOT A SUCCESS MESSAGE. It is constant copy on a
 * screen you arrive at, not a toast or a banner that something went right, so
 * there is no error twin to it and no response state behind it.
 *
 * ROLLS ITS OWN CHROME, deliberately. RegistrationStepLayout hardcodes
 * `STEP_INDEX = { personal: 1, address: 2 }` and `TOTAL_STEPS = 2`, renders
 * RegistrationStepper, and owns a discard dialog plus a usePreventRemove guard
 * that calls discardRegistration(). This screen is not a step, has no stepper,
 * and must not discard anything — the patient is already saved. Widening
 * RegistrationStep to a third member to borrow the scroll body would put a
 * third pill on both registration screens. ScreenLayout and FormScreenLayout
 * are auth's and neither has a pinned footer. So the structure below is that
 * layout minus the stepper, the dialog and the back guard.
 *
 * TWO STATES, AND ONLY TWO. `useRegisteredPatient` reports loading or ready,
 * and a read that finds nothing or throws is ready with no row - it renders
 * the dashes the fields already draw. There is no error state on this screen,
 * no error branch and no failure copy: the title is a heading, so there is
 * nothing for a failure to contradict. Do not add a third status.
 *
 * Every field is read live, through the hook: an edit saved from here, a
 * pull, a new photo or the `openmrs_id` a push brings all show on this screen
 * by themselves, with no re-read on the way back.
 */

/** Back to Dashboard : Start Visit — 263 : 437 off the frame. */
const START_VISIT_FLEX = 1.66;

type Nav = NativeStackNavigationProp<RootStackParamList, 'PatientRegistered'>;

/**
 * The route carries the uuid and nothing else. The draft is cleared the moment
 * the write succeeds, so the uuid is all that survives the step before this
 * one - everything on screen is read back out of the database under it.
 *
 * THE ROUTE IS STILL `PatientRegistered` and stays that way. The file was
 * called PatientDetailScreen until 2026-12-06 and the route never was: the
 * name was always accurate, because this screen IS what a completed
 * registration lands on. Renaming it would move RootStackParamList, the
 * navigator and the address step's `reset` call for no gain.
 */
type Route = RouteProp<RootStackParamList, 'PatientRegistered'>;

export const PatientPopupScreen: React.FC = () => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();

  const { patientUuid } = useRoute<Route>().params;
  const state = useRegisteredPatient(patientUuid);

  // The label only; the tap reads again (onStartVisit).
  const openVisitUuid = useOpenVisitUuid(patientUuid);

  /**
   * The row, or null while it is still being read AND when the read came back
   * with nothing. Both render the same way, which is why there is no third
   * status to branch on.
   *
   * No `field()` helper beside it any more: SummaryField takes
   * `string | undefined` and draws its own em dash, and the identity card
   * draws the same mark on its name line. The row's values go straight
   * through to all three components.
   */
  const row = state.status === 'ready' ? state.patient : null;

  /**
   * The screen owns this fallback, not the hook: the hook returns data and the
   * screen owns `t`. N/A covers loading too, so the card never draws a blank
   * where an ID goes.
   */
  const patientId =
    state.status === 'ready' && state.patientId !== null
      ? t('patientDetail.patientId', { id: state.patientId })
      : t('patientDetail.patientIdUnavailable');

  /**
   * The X and Back to Dashboard are one destination drawn twice, which is how
   * the frame draws them.
   *
   * `popTo`, never `navigate` — tripwire 6: navigate() behaves like push() in
   * nav v7, so it would stack a second Home behind the first. The address
   * step's `reset` leaves exactly [Home, PatientRegistered] underneath, so
   * there is always a Home to pop back to.
   */
  const goHome = () => navigation.popTo('Home');

  /**
   * No open visit: admit her in Pregnancy Details. An open one: show it on the
   * Timeline. Read at the tap, as the legacy (PatientDetailActivity.java:479-492).
   * `navigate` is right: both push a screen that is not in the stack.
   */
  const onStartVisit = () => {
    const openVisitUuid = findOpenVisitUuid(patientUuid);
    if (openVisitUuid === null) {
      navigation.navigate('PregnancyDetails', { patientUuid });
    } else {
      navigation.navigate('Timeline', { visitUuid: openVisitUuid });
    }
  };

  const startEditing = useRegistrationDraftStore((s) => s.startEditing);

  /**
   * Opens one section for editing, on top of this screen. A save or a discard
   * comes back here, because the origin is this screen.
   *
   * `navigate` is right here: it pushes a screen that is not in the stack.
   * Tripwire 6 is about returning, and the returns use `popTo`.
   */
  const onEdit = (step: 'AddPatientPersonal' | 'AddPatientAddress') => {
    if (!startEditing(patientUuid, 'PatientRegistered')) {
      showToast(t('patientDetail.editUnavailable'));
      return;
    }
    navigation.navigate(step);
  };

  /**
   * Which card is open, and nothing else.
   *
   * NOT a tripwire 9 violation. That rule is about clinical data living
   * outside the database; this is screen state that dies with the screen, the
   * same exception the address step takes for its dropdown open flags.
   *
   * Both start open because the frame draws both open.
   */
  const [personalOpen, setPersonalOpen] = useState(true);
  const [addressOpen, setAddressOpen] = useState(true);

  const gutter = isTablet ? scale(dimens.registrationHPad.tablet) : dimens.registrationHPad.phone;
  const sectionGap = isTablet
    ? scale(dimens.successSectionGap.tablet)
    : dimens.successSectionGap.phone;
  const footerGap = isTablet
    ? scale(dimens.registrationFooterGap.tablet)
    : dimens.registrationFooterGap.phone;

  const cardSpacing = { marginTop: sectionGap };

  return (
    <View style={styles.root}>
      <View style={{ paddingHorizontal: gutter, paddingTop: sectionGap }}>
        <PatientDetailHeader
          title={t('patientDetail.popupTitle')}
          subtitle={t('patientDetail.popupSubtitle')}
          onClose={goHome}
          closeAccessibilityLabel={t('common.a11y.close')}
        />
      </View>

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: sectionGap }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <PatientIdentityCard
          name={row?.name}
          patientId={patientId}
          photoPath={row?.photoPath ?? null}
          photoVersion={row?.photoVersion ?? null}
          containerStyle={cardSpacing}
        />

        {/* The chrome stays up while the read runs. The patient IS saved and
            the heading saying so is already true, so this is a spinner where
            the cards go rather than a blank screen - and the footer below is
            live either way, so there is always a way off this screen. */}
        {state.status === 'loading' ? (
          <ActivityIndicator size="large" color={colors.primary} style={cardSpacing} />
        ) : (
          <>
            {/* Each Edit opens its own section, and only that one. This screen
                and the profile call the same startEditing; the origin decides
                which screen a save or a discard comes back to. */}
            <PersonalDetailsSection
              patient={row}
              expanded={personalOpen}
              onToggle={() => setPersonalOpen((open) => !open)}
              onEdit={() => onEdit('AddPatientPersonal')}
              containerStyle={cardSpacing}
            />

            <AddressSection
              patient={row}
              expanded={addressOpen}
              onToggle={() => setAddressOpen((open) => !open)}
              onEdit={() => onEdit('AddPatientAddress')}
              containerStyle={cardSpacing}
            />
          </>
        )}
      </ScrollView>

      {/* Both buttons already exist exactly as the frame draws them: the
          secondary variant is the frame's white fill, #D5D7DA stroke and
          #414651 label, and the gradient button's two stops are its
          #2E1E91 → #3922CF. Neither is disabled.

          THE TWO-BUTTON FOOTER IS THIS SCREEN'S. The profile draws one
          full-width Start Visit and no Back to Dashboard. */}
      <View
        style={[
          styles.footer,
          { paddingHorizontal: gutter, paddingBottom: footerGap + bottomInset },
        ]}
      >
        <AppButton
          label={t('patientDetail.backToDashboard')}
          variant="secondary"
          onPress={goHome}
          style={styles.flex1}
        />
        <PatientRegistrationButton
          label={t(
            openVisitUuid === null
              ? 'patientDetail.startVisit'
              : 'patientDetail.currentVisitTimeline',
          )}
          onPress={onStartVisit}
          style={styles.startVisit}
        />
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
// No gutter here: it is read per tier and merged inline, as the registration
// screens do.
//
// NO GRID STYLES. `grid`, `row` and `column` left with the two sections on
// 2026-12-06 and must not come back — a second copy here is how the popup and
// the profile drift apart one cell at a time.
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },

  flex1: { flex: 1 },

  footer: {
    flexDirection: 'row',
    gap: 15,
    paddingTop: 12,
  },

  startVisit: {
    flex: START_VISIT_FLEX,
  },
});
