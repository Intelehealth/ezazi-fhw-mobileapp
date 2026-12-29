import i18next from 'i18next';

import '@/core/i18n';
import type { DeliverySummary } from '@ezazi/clinical-rules';

import { deliveredText, deliverySummaryRows, outcomeText } from '../summaryCells';

jest.mock('@/core/utils/calendar', () => ({
  ...jest.requireActual('@/core/utils/calendar'),
  isBsDefault: () => false,
}));

const t = i18next.t.bind(i18next);

const LIVE: DeliverySummary = {
  modeText: 'Normal Vaginal Delivery',
  deliveredOn: '14/12/2026',
  deliveredAt: '14:45',
  birthKind: 'Live Birth',
  stillbirthKind: null,
  babySex: 'Female',
  birthWeightGrams: 3100,
};

describe('delivery summary cells', () => {
  it('writes the Live Birth outcome as Figma: "Live birth · Female · 3,100g"', () => {
    expect(outcomeText(t, LIVE)).toBe('Live birth · Female · 3,100g');
  });

  it('writes a Stillbirth with its type and weight: "Stillbirth (Fresh) · Male · 1,800g"', () => {
    expect(outcomeText(t, { ...LIVE, birthKind: 'Stillbirth', stillbirthKind: 'Fresh', babySex: 'Male', birthWeightGrams: 1800 })).toBe(
      'Stillbirth (Fresh) · Male · 1,800g',
    );
  });

  it('leaves out a weight that was not entered', () => {
    expect(outcomeText(t, { ...LIVE, birthWeightGrams: null })).toBe('Live birth · Female');
  });

  it('writes the delivery date and a two-digit 12-hour time', () => {
    expect(deliveredText(t, LIVE)).toMatch(/^14 Dec 2026 · 02:45\s?PM$/);
  });

  it('puts Primary doctor (a dash until settled), Mode, Date and Outcome in Figma order; Name and Age first in the dialog', () => {
    const rows = deliverySummaryRows(t, LIVE, { name: 'Priya Jadhav', ageText: '28 years' });
    expect(rows.map((row) => row.map((cell) => cell?.label))).toEqual([
      ['Name', 'Age'],
      ['Primary doctor', 'Mode'],
      ['Date of delivery', 'Outcome'],
    ]);
    expect(rows[1]![0]!.value).toBe('—');
    expect(rows[1]![1]!.value).toBe('Normal Vaginal Delivery');
    expect(deliverySummaryRows(t, LIVE)).toHaveLength(2);
  });

  it('shows a dash for anything not saved', () => {
    const empty: DeliverySummary = {
      modeText: null, deliveredOn: null, deliveredAt: null, birthKind: null, stillbirthKind: null, babySex: null, birthWeightGrams: null,
    };
    const values = deliverySummaryRows(t, empty).flatMap((row) => row.map((cell) => cell?.value));
    expect(values).toEqual(['—', '—', '—', '—']);
  });
});
