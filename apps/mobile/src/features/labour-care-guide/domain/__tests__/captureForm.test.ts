import { FIELD_ID, SECTION_ID, getCardErrors, getCardLayout, type CardLayout } from '@ezazi/clinical-rules';

import { errorsByTab, initialCaptureValues, savedNotesFrom, toCardInput, withMedicationShown } from '../captureForm';

const halfHour = getCardLayout('Stage1_Hour1_2') as CardLayout;
const exam = getCardLayout('Stage1_Hour1_1') as CardLayout;

describe('initialCaptureValues', () => {
  it('starts a new card empty, its Medication answers unanswered until the tab is shown', () => {
    const form = initialCaptureValues(halfHour);

    expect(form.values[FIELD_ID.BASELINE_FHR]).toBe('');
    expect(form.values).not.toHaveProperty(FIELD_ID.PULSE); // not on a half-hour card
    expect(form[FIELD_ID.OXYTOCIN].answer).toBeNull();
    expect(form[FIELD_ID.MEDICINE]).toEqual({ answer: null, medicines: [] });
    expect(form.notes).toEqual({ [FIELD_ID.ASSESSMENT]: [], [FIELD_ID.PLAN]: [] });
  });

  it('loads an edited card from its newest stored values', () => {
    const form = initialCaptureValues(halfHour, [
      { uuid: 'b', fieldId: FIELD_ID.BASELINE_FHR, value: '150', createdAt: '2026-10-23 10:05:00' },
      { uuid: 'a', fieldId: FIELD_ID.BASELINE_FHR, value: '165', createdAt: '2026-10-23 10:00:00' },
      { uuid: 'c', fieldId: FIELD_ID.OXYTOCIN, value: '{"infusionRate":"20","strength":"5"}', createdAt: '2026-10-23 10:00:00' },
      { uuid: 'd', fieldId: FIELD_ID.MEDICINE, value: 'Tablet | Paracetamol | 500 mg | 1::Tab |  | Oral | ::', createdAt: '2026-10-23 10:00:00' },
    ]);

    expect(form.values[FIELD_ID.BASELINE_FHR]).toBe('150');
    expect(form[FIELD_ID.OXYTOCIN]).toEqual({ answer: 'yes', entry: { infusionRate: '20', strength: '5' } });
    expect(form[FIELD_ID.MEDICINE].answer).toBe('yes');
    expect(form[FIELD_ID.MEDICINE].medicines[0].name).toBe('Paracetamol');
  });

  it('shows an older Android row\'s strength "5 (U/L)" as "5" (Android setOxytocinDataNew), so the stepper parses it', () => {
    const form = initialCaptureValues(halfHour, [
      { uuid: 'c', fieldId: FIELD_ID.OXYTOCIN, value: '{"infusionRate":"20","infusionStatus":"Started","strength":"5 (U/L)"}', createdAt: '2026-10-23 10:00:00' },
      { uuid: 'e', fieldId: FIELD_ID.IV_FLUIDS, value: '{"infusionRate":"30","infusionStatus":"Continued","type":"Normal Saline"}', createdAt: '2026-10-23 10:00:00' },
    ]);

    expect(form[FIELD_ID.OXYTOCIN].entry).toEqual({ infusionRate: '20', infusionStatus: 'Started', strength: '5' });
    expect(form[FIELD_ID.IV_FLUIDS].entry).toEqual({ infusionRate: '30', infusionStatus: 'Continued', type: 'Normal Saline' });
    expect(getCardErrors(toCardInput(form, halfHour), 'default')).toEqual([]);
  });
});

describe('toCardInput', () => {
  it('passes only the fields the card shows', () => {
    const form = initialCaptureValues(halfHour);
    form.values[FIELD_ID.PULSE] = '80'; // not on this card

    const input = toCardInput(form, halfHour);
    expect(input.values).not.toHaveProperty(FIELD_ID.PULSE);
    expect(input[FIELD_ID.MEDICINE]).toEqual({ answer: null, medicines: [] });
  });

  it('saves a strength still being typed ("1.") as the value before the point, as Android', () => {
    const form = initialCaptureValues(halfHour);
    form[FIELD_ID.OXYTOCIN] = { answer: 'yes', entry: { strength: '1.', infusionRate: '20' } };
    expect(toCardInput(form, halfHour)[FIELD_ID.OXYTOCIN]?.entry.strength).toBe('1');
  });
});

describe('withMedicationShown', () => {
  it('turns unanswered Medication answers into "No" and keeps given answers', () => {
    const form = initialCaptureValues(halfHour);
    form[FIELD_ID.IV_FLUIDS] = { answer: 'yes', entry: { type: 'Normal Saline' } };
    const shown = withMedicationShown(form);

    expect(shown[FIELD_ID.OXYTOCIN].answer).toBe('no');
    expect(shown[FIELD_ID.IV_FLUIDS].answer).toBe('yes');
    expect(shown[FIELD_ID.MEDICINE]).toEqual({ answer: 'no', medicines: [] });
  });
});

describe('errorsByTab', () => {
  it('counts errors per tab and points at the first tab with one, in tab order', () => {
    const form = initialCaptureValues(exam);
    form.values[FIELD_ID.BASELINE_FHR] = '300';
    form.values[FIELD_ID.PULSE] = '10';
    form[FIELD_ID.OXYTOCIN] = { answer: 'yes', entry: {} };

    const { counts, firstTab } = errorsByTab(getCardErrors(toCardInput(form, exam), 'default'), exam);
    expect(counts).toEqual({ [SECTION_ID.BABY]: 1, [SECTION_ID.WOMAN]: 1, [SECTION_ID.MEDICATION]: 1 });
    expect(firstTab).toBe(SECTION_ID.BABY);
  });

  it('reports no tab when the card is valid', () => {
    expect(errorsByTab(getCardErrors(toCardInput(initialCaptureValues(exam), exam), 'default'), exam)).toEqual({
      counts: {},
      firstTab: null,
    });
  });
});

describe('savedNotesFrom', () => {
  it('lists a card\'s saved notes oldest first', () => {
    expect(
      savedNotesFrom([
        { uuid: 'b', fieldId: FIELD_ID.PLAN, value: 'Recheck', createdAt: '2026-10-29 08:05:00' },
        { uuid: 'a', fieldId: FIELD_ID.PLAN, value: 'Review', createdAt: '2026-10-29 08:00:00' },
      ]),
    ).toEqual({ [FIELD_ID.ASSESSMENT]: [], [FIELD_ID.PLAN]: ['Review', 'Recheck'] });
  });
});
