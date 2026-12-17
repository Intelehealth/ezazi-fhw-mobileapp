import React, { useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import {
  computeGravida,
  formatBedNumber,
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_UNKNOWN,
  NOT_APPLICABLE,
  ONSET_INDUCED,
  ONSET_SPONTANEOUS,
} from '../domain/admissionValues';
import type {
  PregnancyDetailsFormValues,
  PregnancyDetailsSection,
} from '../domain/pregnancyDetailsForm.schema';
import { reviewDate, reviewTime } from '../domain/reviewValues';
import { joinRiskFactors } from '../domain/riskFactors';
import { PregnancyDetailsSummaryField } from './PregnancyDetailsSummaryField';
import { PregnancyDetailsSummarySection } from './PregnancyDetailsSummarySection';

interface ReviewCardProps {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  /** Placement only (margins). */
  containerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** One card: the strings the summary section takes, around a two-column grid. */
const ReviewCard: React.FC<ReviewCardProps> = ({
  title,
  expanded,
  onToggle,
  onEdit,
  containerStyle,
  children,
}) => {
  const { t } = useTranslation();
  const toggleKey = expanded
    ? 'pregnancyDetails.review.a11y.collapseSection'
    : 'pregnancyDetails.review.a11y.expandSection';

  return (
    <PregnancyDetailsSummarySection
      title={title}
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
      editLabel={t('pregnancyDetails.review.edit')}
      a11yToggleLabel={t(toggleKey, { section: title })}
      a11yEditLabel={t('pregnancyDetails.review.a11y.editSection', { section: title })}
      containerStyle={containerStyle}
    >
      <View style={styles.grid}>{children}</View>
    </PregnancyDetailsSummarySection>
  );
};

/** One cell of a card's grid. A row holds two. */
function cell(label: string, value: string) {
  return (
    <View style={styles.column}>
      <PregnancyDetailsSummaryField label={label} value={value} />
    </View>
  );
}

interface PregnancyDetailsReviewStepProps {
  /** The whole form, as the screen holds it when this step opens. */
  values: PregnancyDetailsFormValues;
  /** Edit on a card: the screen opens that card's step. */
  onEdit: (section: PregnancyDetailsSection) => void;
}

/**
 * Step 4, Review: three read-only cards. The legacy had no review step, so the
 * cells are the Figma review frame's, plus Hospital ID.
 */
export const PregnancyDetailsReviewStep: React.FC<PregnancyDetailsReviewStepProps> = ({
  values,
  onEdit,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const { admission, obstetric, labour } = values;

  // Which cards are open. Screen state, not form data (tripwire 9).
  const [expanded, setExpanded] = useState<Record<PregnancyDetailsSection, boolean>>({
    admission: true,
    obstetric: true,
    labour: true,
  });

  const toggle = (section: PregnancyDetailsSection) =>
    setExpanded((open) => ({ ...open, [section]: !open[section] }));

  const cardGap = isTablet
    ? scale(dimens.successSectionGap.tablet)
    : dimens.successSectionGap.phone;

  const dateTime = (date: string, time: string) =>
    t('pregnancyDetails.review.dateTime', { date: reviewDate(date), time: reviewTime(time) });

  const secondaryDoctor =
    admission.secondaryDoctorUuid === '' || admission.secondaryDoctorUuid === NOT_APPLICABLE
      ? t('pregnancyDetails.common.notApplicable')
      : admission.secondaryDoctorName;

  // Stored values are the legacy's English; the reader sees the translation.
  const onset =
    labour.labourOnset === ONSET_SPONTANEOUS
      ? t('pregnancyDetails.labour.spontaneous')
      : labour.labourOnset === ONSET_INDUCED
        ? t('pregnancyDetails.labour.induced')
        : labour.labourOnset;

  const membrane =
    labour.membraneChoice === MEMBRANE_OPTION_UNKNOWN
      ? t('pregnancyDetails.labour.unknown')
      : labour.membraneChoice === MEMBRANE_OPTION_INTACT
        ? t('pregnancyDetails.labour.intact')
        : dateTime(labour.membraneDate, labour.membraneTime); // Known

  return (
    <View>
      <ReviewCard
        title={t('pregnancyDetails.review.sections.admission')}
        expanded={expanded.admission}
        onToggle={() => toggle('admission')}
        onEdit={() => onEdit('admission')}
      >
        <View style={styles.row}>
          {cell(
            t('pregnancyDetails.review.admissionDateTime'),
            dateTime(admission.admissionDate, admission.admissionTime),
          )}
          {cell(t('pregnancyDetails.review.primaryDoctor'), admission.primaryDoctorName)}
        </View>
        <View style={styles.row}>
          {cell(t('pregnancyDetails.review.bedNumber'), formatBedNumber(admission.bedNumber))}
          {cell(t('pregnancyDetails.review.secondaryDoctor'), secondaryDoctor)}
        </View>
        <View style={styles.row}>
          {cell(t('pregnancyDetails.review.hospitalId'), admission.hospitalId)}
          <View style={styles.column} />
        </View>
      </ReviewCard>

      <ReviewCard
        title={t('pregnancyDetails.review.sections.obstetric')}
        expanded={expanded.obstetric}
        onToggle={() => toggle('obstetric')}
        onEdit={() => onEdit('obstetric')}
        containerStyle={{ marginTop: cardGap }}
      >
        <View style={styles.row}>
          {cell(t('pregnancyDetails.review.lmp'), reviewDate(obstetric.lmp))}
          {cell(t('pregnancyDetails.review.edd'), reviewDate(obstetric.edd))}
        </View>
        <View style={styles.row}>
          {cell(
            t('pregnancyDetails.review.parityAbortions'),
            t('pregnancyDetails.review.parityAbortionsValue', {
              parity: obstetric.births,
              abortions: obstetric.abortions,
            }),
          )}
          {cell(
            t('pregnancyDetails.review.gravida'),
            t('pregnancyDetails.review.gravidaValue', {
              gravida: computeGravida(obstetric.births, obstetric.abortions),
            }),
          )}
        </View>
        <View style={styles.row}>
          {cell(
            t('pregnancyDetails.review.riskFactors'),
            joinRiskFactors(obstetric.riskFactors, obstetric.otherRiskFactors),
          )}
        </View>
      </ReviewCard>

      <ReviewCard
        title={t('pregnancyDetails.review.sections.labour')}
        expanded={expanded.labour}
        onToggle={() => toggle('labour')}
        onEdit={() => onEdit('labour')}
        containerStyle={{ marginTop: cardGap }}
      >
        <View style={styles.row}>
          {cell(t('pregnancyDetails.review.labourOnset'), onset)}
          {cell(
            t('pregnancyDetails.review.activeLabour'),
            dateTime(labour.activeLabourDate, labour.activeLabourTime),
          )}
        </View>
        <View style={styles.row}>
          {cell(t('pregnancyDetails.review.rupturedMembrane'), membrane)}
          <View style={styles.column} />
        </View>
      </ReviewCard>
    </View>
  );
};

// The grid of PersonalDetailsSection.tsx:107-126: Figma 16 and 18 ÷ 1.3333.
const styles = StyleSheet.create({
  grid: {
    gap: 12,
  },
  // flex-start: a value that wraps does not stretch the cell beside it.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
  },
  column: {
    flex: 1,
  },
});
