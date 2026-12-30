import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V, getDeliveryField } from '@ezazi/clinical-rules';
import type { DeliveryFieldId, DeliverySummary } from '@ezazi/clinical-rules';
import type { TFunction } from 'i18next';

import type { SummaryCell } from '@/core/ui/SummaryGrid';
import { formatClockTime, formatDate } from '@/core/utils/calendar';
import { parseStoredDateTime } from '@/core/utils/datetime';

/** The patient line of the success dialog (Figma 1:8339): the header's own values. */
export interface SummaryPatient {
  readonly name: string;
  /** As the patient header writes it ("28 years"). */
  readonly ageText: string;
}

/** A stored option shown with the form's own label for it (the form's wording; Android's when no translation). */
function optionLabel(t: TFunction, field: DeliveryFieldId, stored: string): string {
  const { input } = getDeliveryField(field);
  const option = 'options' in input ? input.options.find((candidate) => candidate.value === stored) : undefined;
  return option ? t(option.labelKey, { defaultValue: option.androidLabel }) : stored;
}

/** "3,100g" (Figma). */
const grams = (t: TFunction, value: number) => t('deliverySummary.weight', { grams: value.toLocaleString('en-US') });

/** "Live birth · Female · 3,100g" / "Stillbirth (Fresh) · Male · 1,800g" (decided 2026-12-29). */
export function outcomeText(t: TFunction, summary: DeliverySummary): string {
  const parts: string[] = [];
  if (summary.birthKind === V.LIVE_BIRTH) parts.push(t('deliverySummary.liveBirth'));
  else if (summary.birthKind === V.STILLBIRTH) {
    parts.push(
      summary.stillbirthKind
        ? t('deliverySummary.stillbirthOf', { kind: optionLabel(t, F.STILLBIRTH_TYPE, summary.stillbirthKind) })
        : t('deliverySummary.stillbirth'),
    );
  }
  if (summary.babySex) parts.push(optionLabel(t, F.SEX, summary.babySex));
  if (summary.birthWeightGrams !== null) parts.push(grams(t, summary.birthWeightGrams));
  return parts.length > 0 ? parts.join(t('deliverySummary.separator')) : t('deliverySummary.noValue');
}

/** "14 Ashoj 2083 · 02:45 PM" (BS for Nepal, AD otherwise, through the shared calendar helpers). */
export function deliveredText(t: TFunction, summary: DeliverySummary): string {
  const at = summary.deliveredOn && summary.deliveredAt ? parseStoredDateTime(summary.deliveredOn, summary.deliveredAt) : null;
  return at ? t('deliverySummary.dateTime', { date: formatDate(at), time: formatClockTime(at) }) : t('deliverySummary.noValue');
}

/**
 * The Stage 3 summary cells, in Figma's order: Primary doctor and Mode, then Date of delivery and Outcome. The primary
 * doctor shows "—" until its source is settled (parked 2026-12-29). With `patient`, Name and Age come first (dialog).
 */
export function deliverySummaryRows(
  t: TFunction,
  summary: DeliverySummary,
  patient?: SummaryPatient,
): (readonly [SummaryCell, SummaryCell?])[] {
  const none = t('deliverySummary.noValue');
  const rows: (readonly [SummaryCell, SummaryCell?])[] = [
    [
      { label: t('deliverySummary.primaryDoctor'), value: none, testID: 'delivery-summary-doctor' },
      { label: t('deliverySummary.mode'), value: summary.modeText ?? none, testID: 'delivery-summary-mode' },
    ],
    [
      { label: t('deliverySummary.dateOfDelivery'), value: deliveredText(t, summary), testID: 'delivery-summary-date' },
      { label: t('deliverySummary.outcome'), value: outcomeText(t, summary), testID: 'delivery-summary-outcome' },
    ],
  ];
  if (patient) {
    rows.unshift([
      { label: t('deliverySummary.name'), value: patient.name, testID: 'delivery-summary-name' },
      { label: t('deliverySummary.age'), value: patient.ageText, testID: 'delivery-summary-age' },
    ]);
  }
  return rows;
}
