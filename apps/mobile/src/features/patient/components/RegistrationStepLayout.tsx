import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useIsFocused, useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { useRegistrationDraftStore, type EditOrigin } from '../stores/registrationDraft.store';
import { DiscardRegistrationDialog } from './DiscardRegistrationDialog';
import { RegistrationStepper, type RegistrationStep } from './RegistrationStepper';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/** Where a registration screen goes when it leaves the flow. */
export type LeaveTarget = 'Home' | { name: EditOrigin; patientUuid: string };

/**
 * popTo with the params each route needs. Branches so tsc can check
 * each route. Takes only `popTo`: the screens' navigation objects are typed to
 * their own route, and a full NativeStackNavigationProp<RootStackParamList>
 * parameter would reject them.
 */
export function leaveTo(
  navigation: Pick<NativeStackNavigationProp<RootStackParamList>, 'popTo'>,
  target: LeaveTarget,
): void {
  if (target === 'Home') navigation.popTo('Home');
  else if (target.name === 'PatientRegistered')
    navigation.popTo('PatientRegistered', { patientUuid: target.patientUuid });
  else navigation.popTo('PatientProfile', { patientUuid: target.patientUuid });
}

/**
 * The chrome both registration steps sit in — title, step counter, X, stepper,
 * the scrolling card and the pinned footer. It rolls its own scroll body:
 * FormScreenLayout puts no ref on its ScrollView and is not safe-area aware,
 * ScreenLayout has no footer, and both are auth's, so neither may change.
 */
interface RegistrationStepLayoutProps {
  currentStep: RegistrationStep;
  title: string;
  subtitle: string;
  /** The screen's fields. They render inside the card, which the layout owns. */
  children: React.ReactNode;
  /** The screen's own buttons. The layout owns only the pinning and the inset. */
  footer: React.ReactNode;
  /** Attached to the ScrollView so a screen can scroll to its first error. */
  scrollRef?: React.RefObject<ScrollView | null>;
}

const STEP_INDEX: Record<RegistrationStep, number> = { personal: 1, address: 2 };
const TOTAL_STEPS = 2;

export const RegistrationStepLayout: React.FC<RegistrationStepLayoutProps> = ({
  currentStep,
  title,
  subtitle,
  children,
  footer,
  scrollRef,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();
  const [discardVisible, setDiscardVisible] = useState(false);

  const gutter = isTablet ? scale(dimens.registrationHPad.tablet) : dimens.registrationHPad.phone;
  const sectionGap = isTablet
    ? scale(dimens.registrationSectionGap.tablet)
    : dimens.registrationSectionGap.phone;
  const footerGap = isTablet
    ? scale(dimens.registrationFooterGap.tablet)
    : dimens.registrationFooterGap.phone;
  const cardRadius = isTablet
    ? scale(dimens.registrationCardRadius.tablet)
    : dimens.registrationCardRadius.phone;
  const closeSize = isTablet
    ? scale(dimens.registrationCloseSize.tablet)
    : dimens.registrationCloseSize.phone;

  const navigation = useNavigation<Nav>();
  const isFocused = useIsFocused();
  const discardRegistration = useRegistrationDraftStore((s) => s.discardRegistration);
  const isSaving = useRegistrationDraftStore((s) => s.isSaving);
  // Set by Yes. A ref so a second Yes in the same frame sees it; the state redraws.
  const discardingRef = useRef(false);
  const [discarding, setDiscarding] = useState(false);

  // Read ONCE, at mount. A save or a discard resets the store to create, and a
  // live selector would redraw this screen in create while it animates out.
  const [mode] = useState(() => useRegistrationDraftStore.getState().mode);

  // Where to go, set once the draft is actually gone; null until then. It does
  // two jobs: anything but null lifts the hardware-back guard so the navigation
  // below is not caught by it, and it is what the effect waits on — navigating
  // inside the confirm handler would run while the guard is still armed and be
  // swallowed. A destination rather than a flag, because an edit leaves to the
  // screen it came from, not to Home.
  const [leavingTo, setLeavingTo] = useState<LeaveTarget | null>(null);

  /**
   * Hardware back, on the BOTTOM step of the flow only — `guardsBack`.
   *
   * IN CREATE that is step 1. DELIBERATE DEVIATION, flagged rather than
   * silently taken. In the legacy app, hardware back abandons the whole
   * registration from either step. That was
   * true of the legacy because `AddNewPatientActivity` had no back stack —
   * there was no step to pop, so system back could only mean "leave". Here
   * step 2 sits on top of step 1, so on the address step hardware back and the
   * on-screen Back button are the same gesture and both step back. Guarding it
   * there would make the two buttons disagree, and the user still reaches the
   * confirm with one more back.
   *
   * IN EDIT there is no step behind the open one. Each edit opens a single
   * step, personal or address, straight on top of the screen it came from, so
   * back from it leaves the edit. It is guarded on whichever step is open, and
   * asks first with the same dialog the X raises.
   */
  const isFirstStep = currentStep === 'personal';

  // The bottom step of this flow. In create, step 1 — step 2's back returns to it.
  // In edit, each edit opens ONE step on top of the screen it came from, so the
  // open step is the bottom.
  const guardsBack = mode === 'edit' || isFirstStep;

  // Nothing to lose once the draft is empty. This is what lets a screen's own
  // exit after a successful save through: the save empties the store first.
  const hasDraft = useRegistrationDraftStore((s) => s.patientUuid !== null);

  /**
   * AND ONLY WHILE THIS SCREEN IS THE ONE ON SHOW.
   *
   * Both steps render this layout, so while the user is on step 2 there are
   * two of these mounted and two dialog Modals in the tree — step 1 is still
   * alive underneath. `leavingTo` is local to each, so step 2 deciding to
   * leave tells step 1 nothing.
   *
   * Without `isFocused`, confirming the discard on step 2 showed the dialog
   * TWICE: the confirm calls `popTo('Home')`, which removes step 1 as well,
   * and step 1's still-armed guard did exactly what it is written to do and
   * opened its own copy. Focus is the honest condition — guard the back
   * gesture on the screen the user is actually looking at, and nowhere else.
   * While a discard runs, Back is held on every step until the screen leaves.
   */
  usePreventRemove(isFocused && leavingTo === null && ((guardsBack && hasDraft) || discarding), () => {
    // Back does nothing during a save or once Yes was pressed: that save or discard is leaving.
    if (discardingRef.current || useRegistrationDraftStore.getState().isSaving) return;
    setDiscardVisible(true); // ask first, in create and in edit alike
  });

  useEffect(() => {
    // `popTo`, not `navigate` — tripwire 6: navigate() behaves like push() in
    // Nav v7 and would stack a second Home behind the first. One call clears
    // both registration screens whichever one we are on.
    if (leavingTo !== null) leaveTo(navigation, leavingTo);
  }, [leavingTo, navigation]);

  /**
   * The one exit that throws the registration away — raised by the X on either
   * step, and by hardware back on the first. A new registration goes back to
   * Home. An edit goes back to the screen it was opened from, the popup or the
   * profile, with that patient's uuid.
   *
   * The store clears the draft first, then deletes the photo with the uuid it
   * read before the clear. That ordering lives in `discardRegistration`
   * precisely so this call site cannot get it wrong. The same reset empties the
   * origin and the uuid, so the destination is read before the discard starts.
   */
  const onDiscardConfirmed = () => {
    if (discardingRef.current) return;
    discardingRef.current = true;
    setDiscarding(true);
    setDiscardVisible(false);
    // Read BEFORE the await — the discard resets mode, origin and uuid.
    const { editOrigin, patientUuid } = useRegistrationDraftStore.getState();
    const target: LeaveTarget =
      mode === 'edit' && editOrigin !== null && patientUuid !== null
        ? { name: editOrigin, patientUuid }
        : 'Home';
    void discardRegistration().then(() => setLeavingTo(target));
  };

  return (
    <View style={styles.root}>
      <View style={{ paddingHorizontal: gutter, paddingTop: sectionGap }}>
        <View style={styles.titleRow}>
          <View style={styles.titleColumn}>
            <Text style={[styles.title, { fontSize: fs('registrationTitle') }]}>{title}</Text>
            <Text style={[styles.subtitle, { fontSize: fs('registrationSubtitle') }]}>
              {subtitle}
            </Text>
          </View>

          {/* The counter and the X share this row, so an edit hides the text and
              keeps the row: an edit is one step, not step N of 2, and the X is
              still its way out. */}
          <View style={styles.counterRow}>
            {mode !== 'edit' && (
              <Text style={[styles.counter, { fontSize: fs('label') }]}>
                {t('patient.common.stepCounter', {
                  current: STEP_INDEX[currentStep],
                  total: TOTAL_STEPS,
                })}
              </Text>
            )}
            <TouchableOpacity
              onPress={() => {
                if (discardingRef.current || useRegistrationDraftStore.getState().isSaving) return;
                setDiscardVisible(true);
              }}
              disabled={isSaving || discarding}
              accessibilityState={{ disabled: isSaving || discarding }}
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.close')}
              hitSlop={closeSize / 2}
            >
              <AppIcon name="close" size={closeSize / 2} color={colors.primaryTextFigma} />
            </TouchableOpacity>
          </View>
        </View>

        {mode !== 'edit' && (
          <RegistrationStepper
            currentStep={currentStep}
            containerStyle={{ marginTop: sectionGap }}
          />
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex1}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: sectionGap }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, { borderRadius: cardRadius }]}>{children}</View>
        </ScrollView>

        <View
          style={{
            paddingHorizontal: gutter,
            paddingTop: footerGap,
            paddingBottom: sectionGap + bottomInset,
          }}
        >
          {footer}
        </View>
      </KeyboardAvoidingView>

      {/* The mode read at mount, so the wording does not flip to create when
          the discard empties the store. */}
      <DiscardRegistrationDialog
        visible={discardVisible}
        onConfirm={onDiscardConfirmed}
        onDismiss={() => setDiscardVisible(false)}
        mode={mode}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },

  flex1: { flex: 1 },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  titleColumn: {
    flex: 1,
  },

  title: {
    color: colors.primaryTextFigma,
    fontWeight: '900',
    letterSpacing: -0.4,
  },

  subtitle: {
    color: colors.registrationSubtitle,
    marginTop: 2,
  },

  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  counter: {
    color: colors.registrationSubtitle,
    fontWeight: '700',
  },

  // Figma: white, radius 24 @800dp, shadow 0 1px 1.5px rgba(23,19,52,0.04).
  // Content sits flush — the frame has the fields and the card both 720 wide.
  //
  // The shadow is DELIBERATELY not carried (Arpan, 2026-11-24, seen on device).
  // `root` is white and the card is white, so there is nothing for a shadow to
  // separate: on Android `elevation: 1` against a white parent renders as a
  // hard grey outline hugging the card, which reads as an ugly border around
  // the whole field block on both screens. If the page ever gets a tinted
  // background of its own, restore the shadow then — it will do its job.
  card: {
    backgroundColor: colors.white,
  },
});
