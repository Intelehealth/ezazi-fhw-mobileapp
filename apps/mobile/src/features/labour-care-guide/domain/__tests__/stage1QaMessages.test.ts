import { getCardErrors } from '@ezazi/clinical-rules';
import type { CardInput } from '@ezazi/clinical-rules';
import i18next from 'i18next';

import en from '@/core/i18n/locales/en.json';

import { errorMessage } from '../captureForm.schema';

/**
 * The text a nurse sees for a blocked Save, against Android `strings.xml` (baseline_fhr_err ... temp_error_new).
 * Android's toast line breaks become spaces on the inline line (`errorMessage`), so each expected text is the
 * Android string with its `\n` turned into one space.
 */
const i18n = i18next.createInstance();
const ready = i18n.init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } });
const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options) as string;

const messageFor = (values: CardInput['values']) => {
  const [error] = getCardErrors({ values }, 'default');
  return errorMessage(error, t);
};

describe('Stage 1 QA: Save messages equal Android strings.xml', () => {
  beforeAll(async () => {
    await ready;
  });

  it('Baseline FHR: "Please enter Baseline FHR in between 90 and 220"', () => {
    expect(messageFor({ baselineFhr: '5' })).toBe('Please enter Baseline FHR in between 90 and 220');
  });
  it('Pulse', () => expect(messageFor({ pulse: '5' })).toBe('Please enter Pulse in between 30 and 250'));
  it('Systolic', () => expect(messageFor({ systolicBp: '5' })).toBe('Please enter Systolic BP in between 30 and 300'));
  it('Diastolic keeps the second sentence', () => {
    expect(messageFor({ systolicBp: '100', diastolicBp: '5' })).toBe(
      'Please enter Diastolic BP in between 20 and 180. Diastolic BP should be less than Systolic BP',
    );
  });
  it('Duration', () => expect(messageFor({ contractionDuration: '500' })).toBe('Please enter Duration of contraction in between 0 and 100'));

  // Android: temp_error_new = "Please enter Temperature between %1$.1f and %2$.1f °F"  ->  "89.6 and 109.0"
  it('Temperature prints the range with one decimal, "109.0" (Android %.1f)', () => {
    expect(messageFor({ temperature: '50' })).toBe('Please enter Temperature between 89.6 and 109.0 °F');
  });

  it('Oxytocin, IV Fluids and Medicine messages (strings_ezazi.xml, strings.xml)', () => {
    const only = (card: CardInput) => errorMessage(getCardErrors(card, 'default')[0], t);
    expect(only({ values: {}, oxytocin: { answer: 'yes', entry: {} } })).toBe('Please enter all Oxytocin required field OR Select "No" to continue.');
    expect(only({ values: {}, ivFluids: { answer: 'yes', entry: {} } })).toBe('Please enter all IV Fluids required field OR Select "No" to continue.');
    expect(only({ values: {}, medicine: { answer: 'yes', medicines: [] } })).toBe('Please add at least 1 medicine OR Select "No" to continue.');
  });

  it('typing toasts: Android\'s two diastolic texts and the strength/rate messages', () => {
    expect(t('partogram.validation.diastolicBp.notBelowSystolic')).toBe('Diastolic BP must be less than Systolic BP');
    expect(t('partogram.validation.diastolicBp.enterSystolicFirst')).toBe('Enter Systolic BP before Diastolic BP');
  });
});
