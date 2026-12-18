import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { colors, dimens, spacing } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import {
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  ONSET_INDUCED,
  ONSET_SPONTANEOUS,
} from '../domain/admissionValues';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';
import { BoltIcon } from './icons/BoltIcon';
import { ShieldCheckIcon } from './icons/ShieldCheckIcon';
import { StethoscopeIcon } from './icons/StethoscopeIcon';
import { SyringeIcon } from './icons/SyringeIcon';
import { WaterdropIcon } from './icons/WaterdropIcon';
import { PregnancyDetailsChoiceButton } from './PregnancyDetailsChoiceButton';
import { PregnancyDetailsDateField } from './PregnancyDetailsDateField';
import { PregnancyDetailsFieldLabel } from './PregnancyDetailsFieldLabel';
import { PregnancyDetailsSectionHeading } from './PregnancyDetailsSectionHeading';
import { PregnancyDetailsTimeField } from './PregnancyDetailsTimeField';
import { usePregnancyDetailsFieldOffset } from './pregnancyDetailsFieldOffsets';

/** Heading to buttons: Figma 26 (frame 1:22751), as a tablet base (26 ÷ 1.3333). */
const HEADING_GAP = 19.5;

type LabourPath = `labour.${keyof PregnancyDetailsFormValues['labour']}`;

/**
 * Step 3, Labour details (AdmissionDataActivity.kt:535-610). Reads and writes the
 * `labour` part of the screen's form. A pick clears that field's error.
 */
export const PregnancyDetailsLabourStep: React.FC = () => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const { control, setValue, clearErrors } = useFormContext<PregnancyDetailsFormValues>();
  const labour = useWatch({ control, name: 'labour' });
  const { errors } = useFormState({ control, name: 'labour' });
  const recordOffset = usePregnancyDetailsFieldOffset();

  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

  const pick = (path: LabourPath, value: string) => {
    setValue(path, value);
    clearErrors(path);
  };

  const pickMembrane = (choice: string) => {
    pick('labour.membraneChoice', choice);
    if (choice === MEMBRANE_OPTION_KNOWN) return;
    // Leaving Known clears its date and time (AdmissionDataActivity.kt:600-608).
    pick('labour.membraneDate', '');
    pick('labour.membraneTime', '');
  };

  const choiceLabel = (group: string, choice: string) =>
    t('pregnancyDetails.labour.a11y.choice', { group, choice });

  const onsetTitle = t('pregnancyDetails.labour.labourOnset');
  const spontaneous = t('pregnancyDetails.labour.spontaneous');
  const induced = t('pregnancyDetails.labour.induced');
  const onsetError = errors.labour?.labourOnset?.message;
  const membraneTitle = t('pregnancyDetails.labour.rupturedMembrane');
  const known = t('pregnancyDetails.labour.known');
  const unknown = t('pregnancyDetails.labour.unknown');
  const intact = t('pregnancyDetails.labour.intact');
  const membraneError = errors.labour?.membraneChoice?.message;

  return (
    <View>
      <View onLayout={recordOffset('labour.labourOnset')}>
        <PregnancyDetailsSectionHeading
          icon={<StethoscopeIcon size={iconSize} color={colors.primary} />}
          title={onsetTitle}
        />
        <View style={[styles.choiceRow, { marginTop: scale(HEADING_GAP) }]}>
          <View style={styles.choice}>
            <PregnancyDetailsChoiceButton
              label={spontaneous}
              selected={labour.labourOnset === ONSET_SPONTANEOUS}
              error={onsetError !== undefined}
              onPress={() => pick('labour.labourOnset', ONSET_SPONTANEOUS)}
              renderIcon={(color, size) => <BoltIcon size={size} color={color} />}
              accessibilityLabel={choiceLabel(onsetTitle, spontaneous)}
            />
          </View>
          <View style={styles.choice}>
            <PregnancyDetailsChoiceButton
              label={induced}
              selected={labour.labourOnset === ONSET_INDUCED}
              error={onsetError !== undefined}
              onPress={() => pick('labour.labourOnset', ONSET_INDUCED)}
              renderIcon={(color, size) => <SyringeIcon size={size} color={color} />}
              accessibilityLabel={choiceLabel(onsetTitle, induced)}
            />
          </View>
        </View>
        {onsetError !== undefined && (
          <Text style={[styles.error, { fontSize: fs('error') }]}>{onsetError}</Text>
        )}
      </View>
      <View
        style={styles.row}
        onLayout={recordOffset('labour.activeLabourDate', 'labour.activeLabourTime')}
      >
        <View style={styles.column}>
          <PregnancyDetailsDateField
            label={t('pregnancyDetails.labour.activeLabourDate')}
            placeholder={t('pregnancyDetails.common.datePlaceholder')}
            value={labour.activeLabourDate}
            onChange={(date) => pick('labour.activeLabourDate', date)}
            error={errors.labour?.activeLabourDate?.message}
          />
        </View>
        <View style={styles.column}>
          <PregnancyDetailsTimeField
            label={t('pregnancyDetails.labour.activeLabourTime')}
            placeholder={t('pregnancyDetails.common.timePlaceholder')}
            value={labour.activeLabourTime}
            onChange={(time) => pick('labour.activeLabourTime', time)}
            error={errors.labour?.activeLabourTime?.message}
          />
        </View>
      </View>
      <View onLayout={recordOffset('labour.membraneChoice')}>
        <PregnancyDetailsFieldLabel label={membraneTitle} />
        <View style={styles.choiceRow}>
          <View style={styles.choice}>
            <PregnancyDetailsChoiceButton
              label={known}
              selected={labour.membraneChoice === MEMBRANE_OPTION_KNOWN}
              error={membraneError !== undefined}
              onPress={() => pickMembrane(MEMBRANE_OPTION_KNOWN)}
              renderIcon={(color, size) => <ShieldCheckIcon size={size} color={color} />}
              accessibilityLabel={choiceLabel(membraneTitle, known)}
            />
          </View>
          <View style={styles.choice}>
            <PregnancyDetailsChoiceButton
              label={unknown}
              selected={labour.membraneChoice === MEMBRANE_OPTION_UNKNOWN}
              error={membraneError !== undefined}
              onPress={() => pickMembrane(MEMBRANE_OPTION_UNKNOWN)}
              glyph={t('pregnancyDetails.labour.unknownGlyph')}
              accessibilityLabel={choiceLabel(membraneTitle, unknown)}
            />
          </View>
          <View style={styles.choice}>
            <PregnancyDetailsChoiceButton
              label={intact}
              selected={labour.membraneChoice === MEMBRANE_OPTION_INTACT}
              error={membraneError !== undefined}
              onPress={() => pickMembrane(MEMBRANE_OPTION_INTACT)}
              renderIcon={(color, size) => <WaterdropIcon size={size} color={color} />}
              accessibilityLabel={choiceLabel(membraneTitle, intact)}
            />
          </View>
        </View>
        {membraneError !== undefined && (
          <Text style={[styles.error, { fontSize: fs('error') }]}>{membraneError}</Text>
        )}
      </View>
      {labour.membraneChoice === MEMBRANE_OPTION_KNOWN && (
        <View
          style={styles.row}
          onLayout={recordOffset('labour.membraneDate', 'labour.membraneTime')}
        >
          <View style={styles.column}>
            <PregnancyDetailsDateField
              label={t('pregnancyDetails.labour.rupturedDate')}
              placeholder={t('pregnancyDetails.common.datePlaceholder')}
              value={labour.membraneDate}
              onChange={(date) => pick('labour.membraneDate', date)}
              error={errors.labour?.membraneDate?.message}
            />
          </View>
          <View style={styles.column}>
            <PregnancyDetailsTimeField
              label={t('pregnancyDetails.labour.rupturedTime')}
              placeholder={t('pregnancyDetails.common.timePlaceholder')}
              value={labour.membraneTime}
              onChange={(time) => pick('labour.membraneTime', time)}
              error={errors.labour?.membraneTime?.message}
            />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // Equal buttons, 16 apart on both tiers (Figma gap 16).
  choiceRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  choice: {
    flex: 1,
  },
  // Two fields side by side, 16 apart. flex-start: an error under one keeps the other's height.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  column: {
    flex: 1,
  },
  // The text fields' error line (RegistrationTextField.tsx:150-154).
  error: {
    color: colors.error,
    marginTop: 4,
  },
});
