import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { showToast } from '@/core/utils/toast';
import { AddressSection } from '../components/AddressSection';
import { PatientDetailHeader } from '../components/PatientDetailHeader';
import { PatientIdentityCard } from '../components/PatientIdentityCard';
import { PatientRegistrationButton } from '../components/PatientRegistrationButton';
import { PersonalDetailsSection } from '../components/PersonalDetailsSection';
import { useLoggedInUserUuid } from '../stores/loggedInUser';
import { findOpenVisitUuid, useOpenVisitUuid } from '../stores/openVisit';
import { useRegistrationDraftStore } from '../stores/registrationDraft.store';
import { useRegisteredPatient } from '../stores/useRegisteredPatient';

/**
 * The patient profile — the real patient detail screen, reached from patient
 * search.
 *
 * THIS AND `PatientPopupScreen` ARE THE SAME SCREEN TWICE, and that is the
 * point of the split. Everything between the header and the footer is shared
 * through PatientDetailHeader, PatientIdentityCard, PersonalDetailsSection
 * and AddressSection. This file was written by copying the popup and deleting
 * from it, not by arranging the same parts a second way, so the two read
 * alike on purpose. A change that belongs to both goes in the component, not
 * in one of these two files.
 *
 * The six differences, and there are only six:
 *   title        `profileTitle`, not `popupTitle`
 *   subtitle     NONE. The profile frame has no subtitle line at all
 *   footer       one full-width Start Visit, no Back to Dashboard beside it
 *   edit origin  `'PatientProfile'`, so an edit returns here
 *   lock         another nurse's patient: Start Visit disabled, no Edit
 *   the X        goBack to Search Patient, not popTo('Home')
 *
 * TWO STATES, AND ONLY TWO, exactly as the popup has. `useRegisteredPatient`
 * reports loading or ready, and a read that finds nothing or throws is ready
 * with no row - it renders the dashes the fields already draw. There is no
 * error state here, no error branch and no failure copy. Do not add a third
 * status.
 *
 * Every field is read live, through the hook: an edit saved from here, a
 * pull, a new photo or the `openmrs_id` a push brings all show on this screen
 * by themselves, with no re-read on the way back.
 */

type Nav = NativeStackNavigationProp<RootStackParamList, 'PatientProfile'>;

/**
 * The route carries the uuid and nothing else — the same shape the popup's
 * route has, and for the same reason: everything on screen is read back out
 * of the database under it rather than carried through navigation state.
 */
type Route = RouteProp<RootStackParamList, 'PatientProfile'>;

export const PatientDetailScreen: React.FC = () => {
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
   * status to branch on. The row's values go straight through: SummaryField
   * draws its own em dash and so does the identity card's name line.
   */
  const row = state.status === 'ready' ? state.patient : null;

  /**
   * Only the nurse who registered her may start her visit or edit her, as the
   * legacy (PatientDetailActivity.java:368-388). Hers when the creator is her
   * OpenMRS user uuid, case ignored — the one value the legacy stamps and
   * compares. A null or empty creator locks it, as the legacy does too.
   * The screen waits for the uuid (below) rather than drawing these controls in
   * the wrong state first (Arpan, 2026-12-18).
   */
  const loggedInUserUuid = useLoggedInUserUuid();
  // undefined = the keystore read has not answered yet; it joins the loading gate below.
  const nurseIdLoading = loggedInUserUuid === undefined;
  const creatorUuid = state.status === 'ready' ? state.creatorUuid : null;
  const registeredByMe =
    creatorUuid !== null &&
    creatorUuid !== '' &&
    loggedInUserUuid !== null &&
    loggedInUserUuid !== undefined &&
    creatorUuid.toLowerCase() === loggedInUserUuid.toLowerCase();

  /**
   * The screen owns this fallback, not the hook: the hook returns data and the
   * screen owns `t`. N/A covers loading too, so the card never draws a blank
   * where an ID goes.
   *
   * THE PROFILE SHOWS THE OPENMRS ID, the same as the popup. The frame's
   * `EZ-10461 · 24 years` is placeholder text — the `EZ-` prefix is not the
   * Ezazi Registration Number, and the age is dropped because it is already a
   * field two rows down.
   */
  const patientId =
    state.status === 'ready' && state.patientId !== null
      ? t('patientDetail.patientId', { id: state.patientId })
      : t('patientDetail.patientIdUnavailable');

  /**
   * Back to the screen the profile was opened from — Search Patient. An edit
   * returns here with popTo('PatientProfile') (RegistrationStepLayout.tsx:41),
   * which leaves Search Patient under this screen, so goBack still lands there.
   */
  const close = () => navigation.goBack();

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
    if (!startEditing(patientUuid, 'PatientProfile')) {
      showToast(t('patientDetail.editUnavailable'));
      return;
    }
    navigation.navigate(step);
  };

  /**
   * Which card is open, and nothing else.
   *
   * NOT a tripwire 9 violation. That rule is about clinical data living
   * outside the database; this is screen state that dies with the screen.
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
        {/* NO `subtitle` PROP AT ALL, and not an empty string: the header
            renders no Text when the prop is absent, and an empty one would
            leave a 6dp hole under the title where the column's gap is. */}
        <PatientDetailHeader
          title={t('patientDetail.profileTitle')}
          onClose={close}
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

        {/* A spinner where the cards go, not a blank screen — the header and
            the footer stay up, so there is always a way off this screen. */}
        {state.status === 'loading' || nurseIdLoading ? (
          <ActivityIndicator size="large" color={colors.primary} style={cardSpacing} />
        ) : (
          <>
            {/* Each Edit opens its own section, and only that one. This screen
                and the popup call the same startEditing; the origin decides
                which screen a save or a discard comes back to. */}
            <PersonalDetailsSection
              patient={row}
              expanded={personalOpen}
              onToggle={() => setPersonalOpen((open) => !open)}
              onEdit={registeredByMe ? () => onEdit('AddPatientPersonal') : undefined}
              containerStyle={cardSpacing}
            />

            <AddressSection
              patient={row}
              expanded={addressOpen}
              onToggle={() => setAddressOpen((open) => !open)}
              onEdit={registeredByMe ? () => onEdit('AddPatientAddress') : undefined}
              containerStyle={cardSpacing}
            />
          </>
        )}
      </ScrollView>

      {/* ONE BUTTON, FULL WIDTH. The popup's footer puts Back to Dashboard
          beside this at 263:437; the profile frame draws Start Visit alone.
          You did not just finish registering a patient here, so there is no
          dashboard to go back to — the X is the way out. */}
      <View
        style={[
          styles.footer,
          { paddingHorizontal: gutter, paddingBottom: footerGap + bottomInset },
        ]}
      >
        <PatientRegistrationButton
          label={t(
            openVisitUuid === null
              ? 'patientDetail.startVisit'
              : 'patientDetail.currentVisitTimeline',
          )}
          onPress={onStartVisit}
          disabled={!registeredByMe}
          style={styles.flex1}
        />
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
// No gutter here: it is read per tier and merged inline, as the registration
// screens do.
//
// NO GRID STYLES, and none to be added. `grid`, `row` and `column` belong to
// PersonalDetailsSection and AddressSection. A copy here is how this screen
// and the popup drift apart one cell at a time.
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },

  flex1: { flex: 1 },

  footer: {
    flexDirection: 'row',
    paddingTop: 12,
  },
});
