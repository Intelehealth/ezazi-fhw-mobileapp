import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { RootStackParamList } from '@/navigation/types';
import { AppButton } from '@/core/ui/AppButton';
import { PregnancyDetailsAdmissionStep } from '../components/PregnancyDetailsAdmissionStep';
import { PregnancyDetailsDialog } from '../components/PregnancyDetailsDialog';
import { PregnancyDetailsGradientButton } from '../components/PregnancyDetailsGradientButton';
import { PregnancyDetailsLabourStep } from '../components/PregnancyDetailsLabourStep';
import { PregnancyDetailsObstetricStep } from '../components/PregnancyDetailsObstetricStep';
import { PregnancyDetailsReviewStep } from '../components/PregnancyDetailsReviewStep';
import type { PregnancyDetailsStepNumber } from '../components/PregnancyDetailsStepIndicator';
import { PregnancyDetailsStepLayout } from '../components/PregnancyDetailsStepLayout';
import { checkGravida, parityExceedsAge } from '../domain/admissionChecks';
import { computeGravida } from '../domain/admissionValues';
import {
  createPregnancyDetailsFormSchema,
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
  type PregnancyDetailsSection,
} from '../domain/pregnancyDetailsForm.schema';
import { useFacilityDoctors } from '../stores/useFacilityDoctors';
import { usePatientDateOfBirth } from '../stores/usePatientDateOfBirth';

/**
 * The legacy AdmissionDataActivity as four steps on ONE route (C1). One form holds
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

/** Where Review's Edit goes for each card. */
const SECTION_STEP: Record<PregnancyDetailsSection, PregnancyDetailsStepNumber> = {
  admission: 1,
  obstetric: 2,
  labour: 3,
};

export const PregnancyDetailsScreen: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const [step, setStep] = useState<PregnancyDetailsStepNumber>(1);
  const doctors = useFacilityDoctors();
  const { patientUuid } = useRoute<Route>().params;
  const dateOfBirth = usePatientDateOfBirth(patientUuid);
  const [parityWarningVisible, setParityWarningVisible] = useState(false);

  const schema = useMemo(() => createPregnancyDetailsFormSchema(t), [t]);
  const form = useForm<PregnancyDetailsFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_PREGNANCY_DETAILS_FORM,
    reValidateMode: 'onSubmit', // typing clears an error; only Continue sets one
  });

  // From this render's step, so two quick taps during a check move one step.
  const goToNextStep = () => setStep(NEXT_STEP[step]);
  const goToPreviousStep = () => setStep(PREVIOUS_STEP[step]);

  /** Step 2's last rule (C3), after the section rules and the parity warning. */
  const checkGravidaThenNext = () => {
    const { births, abortions } = form.getValues('obstetric');
    const errorKey = checkGravida(computeGravida(births, abortions));
    if (errorKey === null) goToNextStep();
    else form.setError('root.gravida', { type: 'custom', message: t(errorKey) });
  };

  /** Continue checks only the section of the step on screen (C1, DF1). */
  const onContinue = async () => {
    if (step === 1 && !(await form.trigger('admission'))) return;
    if (step === 2) {
      form.clearErrors('root.gravida'); // trigger() never touches root errors
      if (!(await form.trigger('obstetric'))) return;
      const { births, abortions } = form.getValues('obstetric');
      if (parityExceedsAge(births, abortions, dateOfBirth)) {
        setParityWarningVisible(true); // soft: Confirm & Submit still goes on
        return;
      }
      checkGravidaThenNext();
      return;
    }
    if (step === 3 && !(await form.trigger('labour'))) return;
    goToNextStep();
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
        onClose={() => navigation.goBack()}
        footer={footer}
      >
        {step === 1 && <PregnancyDetailsAdmissionStep doctors={doctors} />}
        {step === 2 && <PregnancyDetailsObstetricStep />}
        {step === 3 && <PregnancyDetailsLabourStep />}
        {step === 4 && (
          <PregnancyDetailsReviewStep
            values={form.getValues()}
            onEdit={(section) => setStep(SECTION_STEP[section])}
          />
        )}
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
