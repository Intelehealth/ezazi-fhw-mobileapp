import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { RootStackParamList } from '@/navigation/types';
import { AppButton } from '@/core/ui/AppButton';
import { PregnancyDetailsAdmissionStep } from '../components/PregnancyDetailsAdmissionStep';
import { PregnancyDetailsGradientButton } from '../components/PregnancyDetailsGradientButton';
import type { PregnancyDetailsStepNumber } from '../components/PregnancyDetailsStepIndicator';
import { PregnancyDetailsStepLayout } from '../components/PregnancyDetailsStepLayout';
import {
  createPregnancyDetailsFormSchema,
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../domain/pregnancyDetailsForm.schema';
import { useFacilityDoctors } from '../stores/useFacilityDoctors';

/**
 * The legacy AdmissionDataActivity as four steps on ONE route (C1). One form holds
 * every step, so Back and Review's Edit never lose a value. Which step shows is
 * screen state that dies with the screen, not clinical data.
 */

type Nav = NativeStackNavigationProp<RootStackParamList, 'PregnancyDetails'>;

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

export const PregnancyDetailsScreen: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const [step, setStep] = useState<PregnancyDetailsStepNumber>(1);
  const doctors = useFacilityDoctors();

  const schema = useMemo(() => createPregnancyDetailsFormSchema(t), [t]);
  const form = useForm<PregnancyDetailsFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_PREGNANCY_DETAILS_FORM,
    reValidateMode: 'onSubmit', // typing clears an error; only Continue sets one
  });

  // From this render's step, so two quick taps during a check move one step.
  const goToNextStep = () => setStep(NEXT_STEP[step]);
  const goToPreviousStep = () => setStep(PREVIOUS_STEP[step]);

  /** Continue checks only the section of the step on screen (C1, DF1). */
  const onContinue = async () => {
    if (step === 1 && !(await form.trigger('admission'))) return;
    goToNextStep();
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
      </PregnancyDetailsStepLayout>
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
