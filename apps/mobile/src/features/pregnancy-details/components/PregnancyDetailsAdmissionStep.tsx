import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Controller, useFormContext, useFormState, useWatch } from 'react-hook-form';
import { spacing } from '@/core/config/theme';
import { showToast } from '@/core/utils/toast';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { keepAlphanumeric } from '../domain/inputFilters';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';
import type { ProviderSummary } from '../stores/useFacilityDoctors';
import { PregnancyDetailsDateField } from './PregnancyDetailsDateField';
import { PregnancyDetailsDoctorField } from './PregnancyDetailsDoctorField';
import { DOCTOR_LIST_GAP, DOCTOR_LIST_MAX_HEIGHT } from './PregnancyDetailsDoctorList';
import { PregnancyDetailsTextField } from './PregnancyDetailsTextField';
import { PregnancyDetailsTimeField } from './PregnancyDetailsTimeField';
import { usePregnancyDetailsFieldOffset } from './pregnancyDetailsFieldOffsets';

/**
 * Step 1, Admission. It reads and writes the screen's one form through its
 * FormProvider. A pick clears that field's error; the rules run on Continue.
 */
interface PregnancyDetailsAdmissionStepProps {
  /** The facility's doctors, as `useFacilityDoctors` read them. */
  doctors: ProviderSummary[];
}

export const PregnancyDetailsAdmissionStep: React.FC<PregnancyDetailsAdmissionStepProps> = ({
  doctors,
}) => {
  const { t } = useTranslation();
  const { control, clearErrors, setValue } = useFormContext<PregnancyDetailsFormValues>();
  const { errors } = useFormState({ control });
  const [primaryUuid, primaryName, secondaryUuid, secondaryName] = useWatch({
    control,
    name: [
      'admission.primaryDoctorUuid',
      'admission.primaryDoctorName',
      'admission.secondaryDoctorUuid',
      'admission.secondaryDoctorName',
    ],
  });
  const recordOffset = usePregnancyDetailsFieldOffset();

  const { isTablet, scale } = useResponsive();
  // Which doctor list is open: the doctors are the last rows, so it needs room.
  const [primaryListOpen, setPrimaryListOpen] = useState(false);
  const [secondaryListOpen, setSecondaryListOpen] = useState(false);

  return (
    <View>
      <View
        style={styles.row}
        onLayout={recordOffset('admission.admissionDate', 'admission.admissionTime')}
      >
        <View style={styles.column}>
          <Controller
            control={control}
            name="admission.admissionDate"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <PregnancyDetailsDateField
                label={t('pregnancyDetails.admission.admissionDate')}
                placeholder={t('pregnancyDetails.admission.admissionDatePlaceholder')}
                value={value}
                onChange={(stored) => {
                  onChange(stored);
                  clearErrors('admission.admissionDate');
                }}
                error={error?.message}
              />
            )}
          />
        </View>
        <View style={styles.column}>
          <Controller
            control={control}
            name="admission.admissionTime"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <PregnancyDetailsTimeField
                label={t('pregnancyDetails.admission.admissionTime')}
                placeholder={t('pregnancyDetails.admission.admissionTimePlaceholder')}
                value={value}
                onChange={(stored) => {
                  onChange(stored);
                  clearErrors('admission.admissionTime');
                }}
                error={error?.message}
              />
            )}
          />
        </View>
      </View>

      <Controller
        control={control}
        name="admission.hospitalId"
        render={({ field: { value, onChange } }) => (
          <PregnancyDetailsTextField
            label={t('pregnancyDetails.admission.hospitalId')}
            optional
            placeholder={t('pregnancyDetails.common.numberPlaceholder')}
            value={value}
            onChangeText={(text) => onChange(keepAlphanumeric(text))}
            maxLength={10} // view_other_tab_common_component.xml:275
            // A plain text box, as the legacy's: no capitals, no corrections.
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      />
      <Controller
        control={control}
        name="admission.bedNumber"
        render={({ field: { value, onChange } }) => (
          <PregnancyDetailsTextField
            label={t('pregnancyDetails.admission.bedNumber')}
            optional
            placeholder={t('pregnancyDetails.common.numberPlaceholder')}
            value={value}
            onChangeText={(text) => onChange(keepAlphanumeric(text))}
            maxLength={3} // view_other_tab_common_component.xml:441
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      />

      <View onLayout={recordOffset('admission.primaryDoctorName')}>
        {/* Each list hides the doctor picked in the other (AdmissionDataActivity.kt:684, :722). */}
        <PregnancyDetailsDoctorField
          label={t('pregnancyDetails.admission.primaryDoctor')}
          doctors={doctors.filter((doctor) => doctor.useruuid !== secondaryUuid)}
          selectedUuid={primaryUuid}
          selectedName={primaryName}
          onSelect={(uuid, name) => {
            setValue('admission.primaryDoctorUuid', uuid);
            setValue('admission.primaryDoctorName', name);
            clearErrors('admission.primaryDoctorName');
          }}
          error={errors.admission?.primaryDoctorName?.message}
          onOpenChange={setPrimaryListOpen}
        />
        <PregnancyDetailsDoctorField
          label={t('pregnancyDetails.admission.secondaryDoctor')}
          optional
          doctors={doctors.filter((doctor) => doctor.useruuid !== primaryUuid)}
          selectedUuid={secondaryUuid}
          selectedName={secondaryName}
          onSelect={(uuid, name) => {
            setValue('admission.secondaryDoctorUuid', uuid);
            setValue('admission.secondaryDoctorName', name);
          }}
          showNotApplicable
          blocked={primaryUuid === ''}
          onBlockedPress={() => showToast(t('pregnancyDetails.errors.primaryDoctorFirst'))}
          onOpenChange={setSecondaryListOpen}
        />

        {(primaryListOpen || secondaryListOpen) && (
          <View
            testID="pregnancy-details-doctor-list-room"
            style={{
              height:
                (isTablet ? scale(DOCTOR_LIST_MAX_HEIGHT) : DOCTOR_LIST_MAX_HEIGHT) +
                DOCTOR_LIST_GAP,
            }}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // flex-start: an error under one column must not stretch the other.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },

  column: {
    flex: 1,
  },
});
