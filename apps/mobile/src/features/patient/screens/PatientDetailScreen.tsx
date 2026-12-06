import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { PatientIdentityCard } from '../components/PatientIdentityCard';
import { PatientRegistrationButton } from '../components/PatientRegistrationButton';
import { SummaryField } from '../components/SummaryField';
import { SummarySection } from '../components/SummarySection';
import { useRegisteredPatient } from '../stores/useRegisteredPatient';

/**
 * What the user lands on once a patient is written — photo, id, and the
 * details back in a read-only form, with Start Visit beside Back to Dashboard.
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
 * The twelve fields are read once, because nothing here writes them. Only
 * `openmrs_id` is live, and it arrives when the push lands.
 */

/**
 * What a field shows when it has nothing to show - both when there is no row
 * behind it at all and when the row's value is empty.
 *
 * ONE MARK FOR BOTH, deliberately (Arpan, 2026-12-06, off a device). An empty
 * line under a label does not read as "this patient has no postal code", it
 * reads as something that failed to render, and the two cases a reader cannot
 * tell apart are not worth distinguishing on screen. The dash says the field
 * was looked at and there is nothing in it.
 *
 * This reverses the earlier call that a blank line was the honest rendering of
 * something never entered. Do not put the blank back.
 */
const NO_VALUE = '—';

/** Back to Dashboard : Start Visit — 263 : 437 off the frame. */
const START_VISIT_FLEX = 1.66;

type Nav = NativeStackNavigationProp<RootStackParamList, 'PatientRegistered'>;

/**
 * The route carries the uuid and nothing else. The draft is cleared the moment
 * the write succeeds, so the uuid is all that survives the step before this
 * one - everything on screen is read back out of the database under it.
 *
 * The file is PatientDetailScreen and the route is PatientRegistered. That is
 * deliberate: this is a patient detail view that registration happens to land
 * on, and renaming the route would move RootStackParamList and every navigate
 * call with it.
 */
type Route = RouteProp<RootStackParamList, 'PatientRegistered'>;

export const PatientDetailScreen: React.FC = () => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();

  const { patientUuid } = useRoute<Route>().params;
  const state = useRegisteredPatient(patientUuid);

  /**
   * The row, or null while it is still being read AND when the read came back
   * with nothing. Both render the same way, which is why there is no third
   * status to branch on.
   */
  const row = state.status === 'ready' ? state.patient : null;

  /**
   * A value off the row, or the dash - when there is no row, and equally when
   * the row holds nothing for this line. Written out rather than `stored ||
   * NO_VALUE` so it does not read as a falsy-value trap: the only falsy string
   * is '', and an age of '0' for a newborn must survive this.
   */
  const field = (stored: string | undefined): string =>
    stored === undefined || stored === '' ? NO_VALUE : stored;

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
  const closeSize = isTablet
    ? scale(dimens.registrationCloseSize.tablet)
    : dimens.registrationCloseSize.phone;

  const personalTitle = t('patient.personal.title');
  const addressTitle = t('patient.address.title');

  /** The component does not translate, so the caller interpolates. */
  const toggleLabel = (section: string, open: boolean) =>
    open
      ? t('patientDetail.a11y.collapseSection', { section })
      : t('patientDetail.a11y.expandSection', { section });

  const cardSpacing = { marginTop: sectionGap };

  return (
    <View style={styles.root}>
      <View style={{ paddingHorizontal: gutter, paddingTop: sectionGap }}>
        <View style={styles.titleRow}>
          <View style={styles.titleColumn}>
            <Text style={[styles.title, { fontSize: fs('registrationTitle') }]}>
              {t('patientDetail.popupTitle')}
            </Text>
            <Text style={[styles.subtitle, { fontSize: fs('registrationSubtitle') }]}>
              {t('patientDetail.popupSubtitle')}
            </Text>
          </View>

          {/* The glyph is half the token and the token is the touch target —
              the same split RegistrationStepLayout makes, so the X on this
              screen is the size of the X on the two before it.

              TouchableOpacity, not Pressable, for the same reason: the X on
              the two registration screens dims on touch, and the one here has
              to answer a tap the same way. A bare Pressable gives no feedback
              at all. */}
          <TouchableOpacity
            onPress={goHome}
            accessibilityRole="button"
            accessibilityLabel={t('common.a11y.close')}
            hitSlop={closeSize / 2}
          >
            <AppIcon name="close" size={closeSize / 2} color={colors.primaryTextFigma} />
          </TouchableOpacity>
        </View>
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
            <SummarySection
              title={personalTitle}
              expanded={personalOpen}
              onToggle={() => setPersonalOpen((open) => !open)}
              onEdit={() => {}}
              editLabel={t('patientDetail.edit')}
              a11yToggleLabel={toggleLabel(personalTitle, personalOpen)}
              a11yEditLabel={t('patientDetail.a11y.editSection', { section: personalTitle })}
              containerStyle={cardSpacing}
            >
              {/* Left to right, top to bottom, read straight off the frame. */}
              <View style={styles.grid}>
                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField label={t('patientDetail.name')} value={field(row?.name)} />
                  </View>
                  <View style={styles.column}>
                    <SummaryField label={t('patient.personal.gender')} value={field(row?.gender)} />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.personal.dateOfBirth')}
                      value={field(row?.dateOfBirth)}
                    />
                  </View>
                  <View style={styles.column}>
                    <SummaryField label={t('patient.personal.age')} value={field(row?.age)} />
                  </View>
                </View>

                {/* ALTERNATE MOBILE NUMBER is 24 characters and wraps to two lines
                    in a half-width column on a phone while MOBILE NUMBER beside it
                    stays on one. `alignItems: 'flex-start'` on the row is what
                    keeps that from stretching the left column to match. */}
                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.personal.mobileNumber')}
                      value={field(row?.mobileNumber)}
                    />
                  </View>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.personal.alternateMobileNumber')}
                      value={field(row?.alternateMobileNumber)}
                    />
                  </View>
                </View>
              </View>
            </SummarySection>

            <SummarySection
              title={addressTitle}
              expanded={addressOpen}
              onToggle={() => setAddressOpen((open) => !open)}
              onEdit={() => {}}
              editLabel={t('patientDetail.edit')}
              a11yToggleLabel={toggleLabel(addressTitle, addressOpen)}
              a11yEditLabel={t('patientDetail.a11y.editSection', { section: addressTitle })}
              containerStyle={cardSpacing}
            >
              <View style={styles.grid}>
                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.address.country')}
                      value={field(row?.country)}
                    />
                  </View>
                  <View style={styles.column}>
                    <SummaryField label={t('patient.address.state')} value={field(row?.state)} />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.address.district')}
                      value={field(row?.district)}
                    />
                  </View>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.address.village')}
                      value={field(row?.village)}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.column}>
                    <SummaryField
                      label={t('patient.address.postalCode')}
                      value={field(row?.postalCode)}
                    />
                  </View>
                  {/* A real empty cell, not an omission. The frame leaves this
                      slot blank, and without the View POSTAL CODE stretches the
                      full width and stops lining up with DISTRICT above it. */}
                  <View style={styles.column} />
                </View>

                {/* Full width, below the grid's rows and outside any of them. The
                    composed address is long and must wrap — SummaryField draws no
                    numberOfLines, deliberately. */}
                <SummaryField
                  label={t('patientDetail.fullAddress')}
                  value={field(row?.fullAddress)}
                />
              </View>
            </SummarySection>
          </>
        )}
      </ScrollView>

      {/* Both buttons already exist exactly as the frame draws them: the
          secondary variant is the frame's white fill, #D5D7DA stroke and
          #414651 label, and the gradient button's two stops are its
          #2E1E91 → #3922CF. Neither is disabled — Start Visit renders
          normally and simply has nowhere to go yet. */}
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
        {/* The callback is empty on purpose, not by oversight: there is no
            visit route, no visit screen and no visit repository, and visits
            are out of scope for this port. The button renders exactly as the
            frame draws it and is deliberately NOT disabled — a half-built
            disabled state outlives the gap that caused it. */}
        <PatientRegistrationButton
          label={t('patientDetail.startVisit')}
          onPress={() => {}}
          style={styles.startVisit}
        />
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
// No gutter here: it is read per tier and merged inline, as the registration
// screens do.
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },

  flex1: { flex: 1 },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },

  titleColumn: {
    flex: 1,
    gap: 6,
  },

  title: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
    letterSpacing: -0.5,
  },

  subtitle: {
    color: colors.registrationSubtitle,
    fontWeight: '400',
  },

  // Row gap between the grid's rows — Figma 16 ÷ 1.3333.
  grid: {
    gap: 12,
  },

  // Copied verbatim from the two registration screens, `alignItems` included.
  // That one is load-bearing: without it a label that wraps to two lines in
  // one column drags the other column's box taller with it. Column gap is
  // Figma 18 ÷ 1.3333.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
  },

  column: {
    flex: 1,
  },

  footer: {
    flexDirection: 'row',
    gap: 15,
    paddingTop: 12,
  },

  startVisit: {
    flex: START_VISIT_FLEX,
  },
});
