import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, usePreventRemove, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { RootStackParamList } from '@/navigation/types';
import { AppButton } from '@/core/ui/AppButton';
import { showToast } from '@/core/utils/toast';
import { PregnancyDetailsAdmissionStep } from '../components/PregnancyDetailsAdmissionStep';
import { PregnancyDetailsDialog } from '../components/PregnancyDetailsDialog';
import { PregnancyDetailsGradientButton } from '../components/PregnancyDetailsGradientButton';
import { PregnancyDetailsLabourStep } from '../components/PregnancyDetailsLabourStep';
import { PregnancyDetailsObstetricStep } from '../components/PregnancyDetailsObstetricStep';
import { PregnancyDetailsReviewStep } from '../components/PregnancyDetailsReviewStep';
import type { PregnancyDetailsStepNumber } from '../components/PregnancyDetailsStepIndicator';
import { PregnancyDetailsStepLayout } from '../components/PregnancyDetailsStepLayout';
import {
  createFieldOffsetRecorder,
  PregnancyDetailsFieldOffsetsProvider,
  type PregnancyDetailsFieldOffsets,
  type PregnancyDetailsFieldPath,
} from '../components/pregnancyDetailsFieldOffsets';
import { checkGravida, parityExceedsAge } from '../domain/admissionChecks';
import { addOtherRiskFactor } from '../domain/riskFactors';
import { computeGravida } from '../domain/admissionValues';
import {
  createPregnancyDetailsFormSchema,
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
  type PregnancyDetailsSection,
} from '../domain/pregnancyDetailsForm.schema';
import { useAdmissionSave } from '../stores/useAdmissionSave';
import { useFacilityDoctors } from '../stores/useFacilityDoctors';
import { usePatientDateOfBirth } from '../stores/usePatientDateOfBirth';

/**
 * The legacy AdmissionDataActivity as four steps on ONE route. One form holds
 * every step, so Back and Review's Edit never lose a value. Which step shows is
 * screen state that dies with the screen, not clinical data.
 */

type Nav = NativeStackNavigationProp<RootStackParamList, 'PregnancyDetails'>;
type Route = RouteProp<RootStackParamList, 'PregnancyDetails'>;

/** Where Continue and Back go. Step 1 has no Back; Review is the last step. */
const NEXT_STEP: Record<PregnancyDetailsStepNumber, PregnancyDetailsStepNumber> = {
  1: 2,
  2: 3,
  3: 4,
  4: 4,
};
const PREVIOUS_STEP: Record<PregnancyDetailsStepNumber, PregnancyDetailsStepNumber> = {
  1: 1,
  2: 1,
  3: 2,
  4: 3,
};

/** The sections in step order: Start Observation checks them all again in this order. */
const SECTIONS: readonly PregnancyDetailsSection[] = ['admission', 'obstetric', 'labour'];

/** Where Review's Edit goes for each card. */
const SECTION_STEP: Record<PregnancyDetailsSection, PregnancyDetailsStepNumber> = {
  admission: 1,
  obstetric: 2,
  labour: 3,
};

/**
 * A footer tap this soon after a step opens is the second tap of a double tap on
 * the step before: Continue and Start Observation sit in the same place.
 */
const STEP_TAP_GUARD_MS = 400;

/** Keeps the field's label in view (PatientAddressInfoScreen.tsx:83). */
const SCROLL_MARGIN = 12;

/** Each section's checked fields, top to bottom as its step draws them. */
const ERROR_ORDER: Record<PregnancyDetailsSection, readonly PregnancyDetailsFieldPath[]> = {
  admission: ['admission.admissionDate', 'admission.admissionTime', 'admission.primaryDoctorName'],
  obstetric: ['obstetric.lmp', 'obstetric.births', 'obstetric.abortions'],
  labour: [
    'labour.labourOnset',
    'labour.activeLabourDate',
    'labour.activeLabourTime',
    'labour.membraneChoice',
    'labour.membraneDate',
    'labour.membraneTime',
  ],
};

export const PregnancyDetailsScreen: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const [step, setStep] = useState<PregnancyDetailsStepNumber>(1);
  const doctors = useFacilityDoctors();
  const { patientUuid } = useRoute<Route>().params;
  const dateOfBirth = usePatientDateOfBirth(patientUuid);
  const [parityWarningVisible, setParityWarningVisible] = useState(false);
  const [discardVisible, setDiscardVisible] = useState(false);

  // How the screen is leaving; null while it stays. Leaving goes through state
  // so a back guard never catches the screen's own exit.
  const [leaving, setLeaving] = useState<'back' | 'timeline' | null>(null);
  // The visit the save just opened — the Timeline route needs it.
  const [startedVisitUuid, setStartedVisitUuid] = useState<string | null>(null);
  const { isSaving, save } = useAdmissionSave();

  /** Back is blocked while the save runs, as the legacy (AdmissionDataActivity.kt:472-477). */
  const blockedWhileSaving = () => {
    if (isSaving) showToast(t('pregnancyDetails.errors.saving'));
    return isSaving;
  };

  /** The X, hardware back and the swipe: ask first (AdmissionDataActivity.kt:485-494). */
  const askToLeave = () => {
    if (!blockedWhileSaving()) setDiscardVisible(true);
  };

  const onDiscardConfirmed = () => {
    setDiscardVisible(false);
    setLeaving('back');
  };

  /** Saves, then leaves for the Timeline (AdmissionDataActivity.kt:175-228). */
  const startObservation = async () => {
    const result = await save(patientUuid, form.getValues());
    if (result.ok) {
      setStartedVisitUuid(result.visitUuid);
      setLeaving('timeline');
      return;
    }
    // busy: the first tap's save is still running and will answer.
    if (result.reason === 'failed') showToast(t('pregnancyDetails.errors.saveFailed'), 'long');
  };

  // Hardware back and the swipe, on every step. Down once leaving is set.
  usePreventRemove(leaving === null, askToLeave);

  useEffect(() => {
    // goBack, not navigate (tripwire 6): this screen was pushed on its caller.
    if (leaving === 'back') navigation.goBack();
    // replace: back from the Timeline never returns to a saved form.
    else if (leaving === 'timeline' && startedVisitUuid !== null)
      navigation.replace('Timeline', { visitUuid: startedVisitUuid });
  }, [leaving, navigation, startedVisitUuid]);

  const schema = useMemo(() => createPregnancyDetailsFormSchema(t), [t]);
  const form = useForm<PregnancyDetailsFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_PREGNANCY_DETAILS_FORM,
    reValidateMode: 'onSubmit', // typing clears an error; only Continue sets one
  });

  const scrollRef = useRef<ScrollView>(null);
  // A ref, not state: recording a layout must not cause a render.
  const fieldOffsets = useRef<PregnancyDetailsFieldOffsets>({});
  const recordFieldOffset = useMemo(() => createFieldOffsetRecorder(fieldOffsets.current), []);

  // The four steps share one ScrollView, so each step is opened at its top.
  const stepOpenedAt = useRef(0);
  useEffect(() => {
    stepOpenedAt.current = performance.now();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const scrollToOffset = (offset: number | undefined) => {
    if (offset === undefined) return;
    scrollRef.current?.scrollTo({ y: Math.max(offset - SCROLL_MARGIN, 0), animated: true });
  };

  /** The failing field highest on the step (AdmissionDataActivity.kt:381). */
  const scrollToFirstError = (section: PregnancyDetailsSection) => {
    const first = ERROR_ORDER[section].find((path) => form.getFieldState(path).error !== undefined);
    scrollToOffset(first === undefined ? undefined : fieldOffsets.current[first]);
  };

  // From this render's step, so two quick taps during a check move one step.
  const goToNextStep = () => setStep(NEXT_STEP[step]);
  const goToPreviousStep = () => {
    if (!blockedWhileSaving()) setStep(PREVIOUS_STEP[step]);
  };

  /**
   * Step 2's last rule, after the section rules and the parity warning (legacy order).
   * A failure scrolls to the counts row, just above the gravida card, as the legacy
   * scrolls to its card (AdmissionDataActivity.kt:307-316).
   */
  const checkGravidaThenNext = () => {
    const { births, abortions } = form.getValues('obstetric');
    const errorKey = checkGravida(computeGravida(births, abortions));
    if (errorKey === null) {
      goToNextStep();
      return;
    }
    form.setError('root.gravida', { type: 'custom', message: t(errorKey) });
    scrollToOffset(fieldOffsets.current['obstetric.births']);
  };

  /**
   * Every section again before the save, as the legacy checks every rule at Save
   * (AdmissionDataActivity.kt:149-171): a date or time can fall out of its window
   * while the nurse is on Review. A failure goes to that section's step.
   */
  const checkAllThenSave = async () => {
    for (const section of SECTIONS) {
      if (!(await form.trigger(section))) {
        setStep(SECTION_STEP[section]);
        return;
      }
    }
    await startObservation();
  };

  /**
   * Text left in the Other risk factors box is added as + Add would: the legacy
   * stored the typed text (AdmissionDataActivity.kt:249), so it is never lost.
   */
  const addOtherRiskDraft = () => {
    const { otherRiskFactors, otherRiskDraft } = form.getValues('obstetric');
    form.setValue('obstetric.otherRiskFactors', addOtherRiskFactor(otherRiskFactors, otherRiskDraft));
    form.setValue('obstetric.otherRiskDraft', '');
  };

  /** Continue checks only the section of the step on screen, with the legacy rules. */
  const onContinue = async () => {
    if (performance.now() - stepOpenedAt.current < STEP_TAP_GUARD_MS) return;
    if (step === 1 && !(await form.trigger('admission'))) {
      scrollToFirstError('admission');
      return;
    }
    if (step === 2) {
      addOtherRiskDraft();
      form.clearErrors('root.gravida'); // trigger() never touches root errors
      if (!(await form.trigger('obstetric'))) {
        scrollToFirstError('obstetric');
        return;
      }
      const { births, abortions } = form.getValues('obstetric');
      if (parityExceedsAge(births, abortions, dateOfBirth)) {
        setParityWarningVisible(true); // soft: Confirm & Submit still goes on
        return;
      }
      checkGravidaThenNext();
      return;
    }
    if (step === 3 && !(await form.trigger('labour'))) {
      scrollToFirstError('labour');
      return;
    }
    if (step === 4) await checkAllThenSave();
    else goToNextStep();
  };

  /** The parity warning's Confirm & Submit (AdmissionDataActivity.kt:264-273). */
  const confirmParity = () => {
    setParityWarningVisible(false);
    checkGravidaThenNext();
  };

  const isReview = step === 4;

  // Step 1 has Continue alone; from step 2 on, Back sits beside it.
  const footer =
    step === 1 ? (
      <PregnancyDetailsGradientButton
        label={t('pregnancyDetails.common.continue')}
        onPress={onContinue}
      />
    ) : (
      <View style={styles.footer}>
        <AppButton
          label={t('pregnancyDetails.common.back')}
          variant="secondary"
          onPress={goToPreviousStep}
          style={styles.backButton}
        />
        <PregnancyDetailsGradientButton
          label={
            isReview
              ? t('pregnancyDetails.review.startObservation')
              : t('pregnancyDetails.common.continue')
          }
          onPress={onContinue}
          disabled={isSaving}
          style={styles.nextButton}
        />
      </View>
    );

  return (
    <FormProvider {...form}>
      <PregnancyDetailsStepLayout
        currentStep={step}
        title={isReview ? t('pregnancyDetails.review.title') : t('pregnancyDetails.common.title')}
        subtitle={
          isReview ? t('pregnancyDetails.review.subtitle') : t('pregnancyDetails.common.subtitle')
        }
        onClose={askToLeave}
        scrollRef={scrollRef}
        footer={footer}
      >
        <PregnancyDetailsFieldOffsetsProvider value={recordFieldOffset}>
          {step === 1 && <PregnancyDetailsAdmissionStep doctors={doctors} />}
          {step === 2 && <PregnancyDetailsObstetricStep />}
          {step === 3 && <PregnancyDetailsLabourStep />}
          {step === 4 && (
            <PregnancyDetailsReviewStep
              values={form.getValues()}
              onEdit={(section) => {
                if (!blockedWhileSaving()) setStep(SECTION_STEP[section]);
              }}
            />
          )}
        </PregnancyDetailsFieldOffsetsProvider>
      </PregnancyDetailsStepLayout>

      <PregnancyDetailsDialog
        visible={parityWarningVisible}
        title={t('pregnancyDetails.common.parityWarning.title')}
        body={t('pregnancyDetails.common.parityWarning.body')}
        confirmLabel={t('pregnancyDetails.common.parityWarning.confirm')}
        dismissLabel={t('pregnancyDetails.common.parityWarning.review')}
        onConfirm={confirmParity}
        onDismiss={() => setParityWarningVisible(false)}
      />

      <PregnancyDetailsDialog
        visible={discardVisible}
        body={t('pregnancyDetails.common.discard.body')}
        confirmLabel={t('pregnancyDetails.common.confirm')}
        dismissLabel={t('pregnancyDetails.common.cancel')}
        onConfirm={onDiscardConfirmed}
        onDismiss={() => setDiscardVisible(false)}
      />
    </FormProvider>
  );
};

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    gap: 12,
  },

  backButton: {
    flex: 1,
  },

  nextButton: {
    flex: 2.8, // 187 : 521 in the frame
  },
});
