import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Controller, useFormContext, useFormState, useWatch } from 'react-hook-form';
import { colors, dimens, spacing } from '@/core/config/theme';
import { DangerTriangleIcon } from '@/core/ui/icons/DangerTriangleIcon';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { formatFieldDate } from '@/core/utils/calendar';
import { eddFromLmp } from '@/core/utils/datetime';
import { computeGravida } from '../domain/admissionValues';
import { keepDigits, keepOtherRiskCharacters } from '../domain/inputFilters';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';
import { addOtherRiskFactor, filterRiskFactors, toggleRiskFactor } from '../domain/riskFactors';
import { CalendarIcon } from './icons/CalendarIcon';
import { PregnancyDetailsAddButton } from './PregnancyDetailsAddButton';
import { PregnancyDetailsDateField } from './PregnancyDetailsDateField';
import { PregnancyDetailsGravidaCard } from './PregnancyDetailsGravidaCard';
import { PregnancyDetailsRiskChip } from './PregnancyDetailsRiskChip';
import { PregnancyDetailsSearchField } from './PregnancyDetailsSearchField';
import { PregnancyDetailsSectionHeading } from './PregnancyDetailsSectionHeading';
import { PregnancyDetailsTextField } from './PregnancyDetailsTextField';
import { usePregnancyDetailsFieldOffset } from './pregnancyDetailsFieldOffsets';

/**
 * Step 2, Obstetric history. It reads and writes the screen's one form. An LMP
 * pick also sets the EDD, which is shown and never typed (AdmissionDataActivity.kt:858-868).
 */
export const PregnancyDetailsObstetricStep: React.FC = () => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const { control, clearErrors, setValue } = useFormContext<PregnancyDetailsFormValues>();
  const { errors } = useFormState({ control });
  const [edd, births, abortions, riskFactors, otherRiskFactors, otherRiskDraft] = useWatch({
    control,
    name: [
      'obstetric.edd',
      'obstetric.births',
      'obstetric.abortions',
      'obstetric.riskFactors',
      'obstetric.otherRiskFactors',
      'obstetric.otherRiskDraft',
    ],
  });
  // Not saved: it only narrows the chips.
  const [query, setQuery] = useState('');
  const recordOffset = usePregnancyDetailsFieldOffset();

  const fieldIcon = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24
  const rowGap = isTablet ? scale(18) : 18; // Figma 24, as the field rows
  const blockGap = isTablet ? scale(30) : 30; // Figma 40, between the two blocks
  const chipGap = isTablet ? scale(7.5) : 7.5; // Figma 10, rows and chips
  const triangle = isTablet ? scale(21.5 / 1.3333) : 21.5 / 1.3333; // Figma 21.5

  /** The typed text becomes a selected chip; a blank or a repeat adds nothing. */
  const addOther = () => {
    setValue('obstetric.otherRiskFactors', addOtherRiskFactor(otherRiskFactors, otherRiskDraft));
    setValue('obstetric.otherRiskDraft', '');
  };

  return (
    <View>
      <View style={styles.row} onLayout={recordOffset('obstetric.lmp')}>
        <View style={styles.column}>
          <Controller
            control={control}
            name="obstetric.lmp"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <PregnancyDetailsDateField
                label={t('pregnancyDetails.obstetric.lmp')}
                placeholder={t('pregnancyDetails.common.datePlaceholder')}
                value={value}
                onChange={(stored) => {
                  onChange(stored);
                  setValue('obstetric.edd', eddFromLmp(stored));
                  clearErrors('obstetric.lmp');
                }}
                error={error?.message}
              />
            )}
          />
        </View>
        <View style={styles.column}>
          <PregnancyDetailsTextField
            label={t('pregnancyDetails.obstetric.edd')}
            placeholder={t('pregnancyDetails.common.datePlaceholder')}
            value={formatFieldDate(edd)}
            readOnly
            leftSlot={<CalendarIcon size={fieldIcon} />}
          />
        </View>
      </View>

      <View style={styles.row} onLayout={recordOffset('obstetric.births', 'obstetric.abortions')}>
        <View style={styles.column}>
          <Controller
            control={control}
            name="obstetric.births"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <PregnancyDetailsTextField
                label={t('pregnancyDetails.obstetric.parity')}
                placeholder={t('pregnancyDetails.common.numberPlaceholder')}
                value={value}
                onChangeText={(text) => {
                  onChange(keepDigits(text));
                  clearErrors('obstetric.births');
                  clearErrors('root.gravida'); // gravida moves with it (AdmissionDataActivity.kt:773)
                }}
                keyboardType="number-pad"
                maxLength={2} // view_obstetric_form.xml:192
                error={error?.message}
              />
            )}
          />
        </View>
        <View style={styles.column}>
          <Controller
            control={control}
            name="obstetric.abortions"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <PregnancyDetailsTextField
                label={t('pregnancyDetails.obstetric.totalAbortions')}
                placeholder={t('pregnancyDetails.common.numberPlaceholder')}
                value={value}
                onChangeText={(text) => {
                  onChange(keepDigits(text));
                  clearErrors('obstetric.abortions');
                  clearErrors('root.gravida'); // gravida moves with it (AdmissionDataActivity.kt:773)
                }}
                keyboardType="number-pad"
                maxLength={1} // view_obstetric_form.xml:238
                error={error?.message}
              />
            )}
          />
        </View>
      </View>

      {/* Gravida's error sits at root.gravida: it is worked out, not a field. */}
      <PregnancyDetailsGravidaCard
        value={computeGravida(births, abortions)}
        error={errors.root?.gravida?.message}
        containerStyle={{ marginTop: rowGap }}
      />

      <View style={{ marginTop: blockGap, gap: rowGap }}>
        <PregnancyDetailsSectionHeading
          icon={<DangerTriangleIcon size={triangle} color={colors.primary} />}
          title={t('pregnancyDetails.obstetric.riskFactors')}
        />
        <PregnancyDetailsSearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t('pregnancyDetails.obstetric.riskSearchPlaceholder')}
        />
        <View style={[styles.chips, { gap: chipGap }]}>
          {filterRiskFactors(query).map((label) => (
            <PregnancyDetailsRiskChip
              key={label}
              label={label}
              selected={riskFactors.includes(label)}
              onPress={() =>
                setValue('obstetric.riskFactors', toggleRiskFactor(riskFactors, label))
              }
            />
          ))}
          {otherRiskFactors.map((text) => (
            <PregnancyDetailsRiskChip
              key={`other-${text}`}
              label={text}
              selected
              onPress={() =>
                setValue(
                  'obstetric.otherRiskFactors',
                  otherRiskFactors.filter((item) => item !== text),
                )
              }
            />
          ))}
        </View>
      </View>

      {/* In the form, not local state: text left here is added on Continue. */}
      <View style={styles.otherRow}>
        <Controller
          control={control}
          name="obstetric.otherRiskDraft"
          render={({ field: { value, onChange } }) => (
            <PregnancyDetailsTextField
              label={t('pregnancyDetails.obstetric.otherRiskFactors')}
              placeholder={t('pregnancyDetails.obstetric.otherRiskPlaceholder')}
              value={value}
              onChangeText={(text) => onChange(keepOtherRiskCharacters(text))}
              maxLength={300} // view_other_tab_common_component.xml:93
              containerStyle={styles.flex1}
            />
          )}
        />
        <PregnancyDetailsAddButton onPress={addOther} />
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

  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  // flex-end: the button lines up with the box, under the box's label.
  otherRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },

  flex1: {
    flex: 1,
  },
});
