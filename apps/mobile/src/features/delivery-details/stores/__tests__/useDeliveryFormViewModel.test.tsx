import '@/core/i18n';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { DELIVERY_FIELD_ID as F, DELIVERY_SECTION_ID as S, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryFieldId } from '@ezazi/clinical-rules';

import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';
import { readWriterIdentity } from '@/core/session/writerIdentity';

import { readDeliveryContext } from '../../data/deliveryReader';
import { openDeliveryFormSession } from '../../data/deliveryFormSession';
import { saveDelivery } from '../../data/deliveryRepository';
import { useDeliveryFormViewModel } from '../useDeliveryFormViewModel';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));
jest.mock('../../data/deliveryRepository', () => ({ saveDelivery: jest.fn() }));
jest.mock('../../data/deliveryReader', () => ({ readDeliveryContext: jest.fn() }));
jest.mock('../../data/deliveryFormSession', () => ({ openDeliveryFormSession: jest.fn() }));

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'creator-1' };
const close = jest.fn(() => Promise.resolve());

// All in the past, after the visit's active-labour time (31/12/2025 10:00).
const ANSWERS: Partial<Record<DeliveryFieldId, string | string[]>> = {
  [F.DATE_OF_DELIVERY]: '2026-06-01',
  [F.TIME_OF_DELIVERY]: '12:00',
  [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: '2026-06-01',
  [F.PLACENTA_TIME]: '12:20',
  [F.AMTSL]: ['None'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3000',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
};

type ViewModel = ReturnType<typeof useDeliveryFormViewModel>;

const setup = () => {
  const onSaved = jest.fn();
  const onAlreadyRecorded = jest.fn();
  const view = renderHook(() => useDeliveryFormViewModel({ visitUuid: 'visit-1', onSaved, onAlreadyRecorded }));
  const fill = (answers: Partial<Record<DeliveryFieldId, string | string[]>> = ANSWERS) => {
    for (const [id, value] of Object.entries(answers)) act(() => view.result.current.setValue(id as DeliveryFieldId, value as string | string[]));
  };
  return { onSaved, onAlreadyRecorded, fill, ...view };
};

const goNext = async (result: { current: ViewModel }) => {
  await act(async () => {
    result.current.goNext();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  resetConfigForTests();
  (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  (readDeliveryContext as jest.Mock).mockReturnValue({ activeLabourDiagnosed: '31/12/2025 10:00', deliveryExists: false, postpartumStarted: false });
  (openDeliveryFormSession as jest.Mock).mockReturnValue({ close });
  (saveDelivery as jest.Mock).mockReturnValue({ kind: 'saved', encounterUuid: 'e1', firstCardUuid: 'c1', warnings: [] });
});

describe('useDeliveryFormViewModel: the visit\'s cards while the form is open', () => {
  it('holds the visit\'s Stage 1/2 cards on open and lets them go when the form goes away', () => {
    const { unmount } = setup();
    expect(openDeliveryFormSession).toHaveBeenCalledTimes(1);
    expect(openDeliveryFormSession).toHaveBeenCalledWith('visit-1');
    expect(close).not.toHaveBeenCalled();
    unmount();
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('useDeliveryFormViewModel: tabs', () => {
  it('opens on the first of the three tabs, Next there and Continue then Save', () => {
    const { result } = setup();
    expect(result.current.tabs.map((tab) => tab.id)).toEqual([S.WOMEN_DELIVERY, S.PLACENTA_AND_MEMBRANES, S.NEWBORN_DETAILS]);
    expect(result.current.tabIndex).toBe(0);
    expect(result.current.isFirstTab).toBe(true);
    expect(result.current.nextLabelKey).toBe('delivery.next');
    act(() => result.current.setTabIndex(1));
    expect(result.current.nextLabelKey).toBe('delivery.continue');
    act(() => result.current.setTabIndex(2));
    expect(result.current.nextLabelKey).toBe('delivery.save');
    expect(result.current.isLastTab).toBe(true);
  });

  it('Back moves one tab and never past the first', () => {
    const { result } = setup();
    act(() => result.current.goBack());
    expect(result.current.tabIndex).toBe(0);
    act(() => result.current.setTabIndex(2));
    act(() => result.current.goBack());
    expect(result.current.tabIndex).toBe(1);
  });

  it('shows only the inputs the answers so far need, in Android\'s order', () => {
    const { result, fill } = setup();
    expect(result.current.visibleFieldsOf(S.WOMEN_DELIVERY)).toEqual([F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.MODE_OF_DELIVERY, F.PERINEAL_TEAR]);
    fill({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.PERINEAL_TEAR]: V.YES });
    expect(result.current.visibleFieldsOf(S.WOMEN_DELIVERY)).toEqual([
      F.DATE_OF_DELIVERY,
      F.TIME_OF_DELIVERY,
      F.MODE_OF_DELIVERY,
      F.MODE_OF_DELIVERY_OTHER,
      F.PERINEAL_TEAR,
      F.PERINEAL_TEAR_DEGREE,
    ]);
  });

  it('a Stillbirth shows its type and hides the live-birth inputs; weight and gestation stay', () => {
    const { result, fill } = setup();
    fill({ [F.BIRTH_TYPE]: V.STILLBIRTH });
    const shown = result.current.visibleFieldsOf(S.NEWBORN_DETAILS);
    expect(shown).toContain(F.STILLBIRTH_TYPE);
    expect(shown).toContain(F.BIRTH_WEIGHT);
    expect(shown).toContain(F.GESTATION);
    for (const id of [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR]) expect(shown).not.toContain(id);
  });
});

describe('useDeliveryFormViewModel: answers', () => {
  it('clears an answer whose input is no longer shown (the stale tear degree Android could save)', () => {
    const { result, fill } = setup();
    fill({ [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'Second Degree' });
    expect(result.current.value(F.PERINEAL_TEAR_DEGREE)).toBe('Second Degree');
    fill({ [F.PERINEAL_TEAR]: V.NO });
    expect(result.current.value(F.PERINEAL_TEAR_DEGREE)).toBe('');
  });

  it('keeps only digits in the birth weight', () => {
    const { result, fill } = setup();
    fill({ [F.BIRTH_WEIGHT]: 'a2b9-0.0' });
    expect(result.current.value(F.BIRTH_WEIGHT)).toBe('2900');
  });

  it('keeps a multi-select in the order it was picked', () => {
    const { result, fill } = setup();
    fill({ [F.AMTSL]: ['Misoprostol 600 µg Oral', 'Oxytocin 10 IU intramuscular (IM)'] });
    expect(result.current.value(F.AMTSL)).toEqual(['Misoprostol 600 µg Oral', 'Oxytocin 10 IU intramuscular (IM)']);
  });
});

describe('useDeliveryFormViewModel: Next checks its own tab only', () => {
  it('stays put on an empty first tab, counts its errors, and leaves the other tabs alone', async () => {
    const { result } = setup();
    await goNext(result);
    await waitFor(() => expect(result.current.tabs[0]!.errorCount).toBe(4));
    expect(result.current.tabIndex).toBe(0);
    expect(result.current.tabs[1]!.errorCount).toBe(0);
    expect(result.current.tabs[2]!.errorCount).toBe(0);
    expect(result.current.error(F.DATE_OF_DELIVERY)).toBe('This field is mandatory');
    expect(result.current.error(F.PLACENTA_DATE)).toBeUndefined();
    expect(result.current.focusRequest).toMatchObject({ id: F.DATE_OF_DELIVERY });
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('moves on when the tab is complete', async () => {
    const { result, fill } = setup();
    fill({
      [F.DATE_OF_DELIVERY]: ANSWERS[F.DATE_OF_DELIVERY],
      [F.TIME_OF_DELIVERY]: ANSWERS[F.TIME_OF_DELIVERY],
      [F.MODE_OF_DELIVERY]: ANSWERS[F.MODE_OF_DELIVERY],
      [F.PERINEAL_TEAR]: V.NO,
    });
    await goNext(result);
    await waitFor(() => expect(result.current.tabIndex).toBe(1));
  });

  it('a fixed input\'s error goes away at once once its tab was tried', async () => {
    const { result, fill } = setup();
    await goNext(result);
    await waitFor(() => expect(result.current.error(F.TIME_OF_DELIVERY)).toBeDefined());
    fill({ [F.TIME_OF_DELIVERY]: '12:00' });
    await waitFor(() => expect(result.current.error(F.TIME_OF_DELIVERY)).toBeUndefined());
    expect(result.current.error(F.DATE_OF_DELIVERY)).toBeDefined();
  });

  it('asks for the later tabs\' inputs only when they are reached: a Continue on tab 2 checks the placenta', async () => {
    const { result, fill } = setup();
    fill(ANSWERS);
    act(() => result.current.setTabIndex(1));
    fill({ [F.PLACENTA_TIME]: '' });
    await goNext(result);
    await waitFor(() => expect(result.current.error(F.PLACENTA_TIME)).toBe('This field is mandatory'));
    expect(result.current.tabIndex).toBe(1);
  });
});

describe('useDeliveryFormViewModel: Save', () => {
  it('saves once, on the last tab, with Android\'s stored formats, the open time and the writer', async () => {
    const opened = new Date(2026, 11, 9, 9, 15).getTime();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(opened);
    const { result, fill, onSaved } = setup();
    spy.mockRestore();
    fill();
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(saveDelivery).toHaveBeenCalledTimes(1);
    const [call, db] = (saveDelivery as jest.Mock).mock.calls[0]!;
    expect(db).toBe('db-handle');
    expect(call).toMatchObject({ visitUuid: 'visit-1', openedAtMs: opened, writer: WRITER, birthWeightBounds: {} });
    expect(call.input[F.DATE_OF_DELIVERY]).toBe('01/06/2026');
    expect(call.input[F.PLACENTA_DATE]).toBe('01/06/2026');
    expect(call.input[F.TIME_OF_DELIVERY]).toBe('12:00');
    expect(call.input[F.AMTSL]).toEqual(['None']);
    expect(typeof call.now).toBe('number');
  });

  it('a second tap while the first is saving writes nothing more', async () => {
    let release: (writer: typeof WRITER) => void = () => undefined;
    (readWriterIdentity as jest.Mock).mockReturnValue(new Promise((resolve) => (release = resolve)));
    const { result, fill, onSaved } = setup();
    fill();
    act(() => result.current.setTabIndex(2));
    await act(async () => {
      result.current.goNext();
      result.current.goNext();
    });
    await waitFor(() => expect(result.current.saveState).toBe('saving'));
    expect(result.current.nextDisabled).toBe(true);
    await act(async () => release(WRITER));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(saveDelivery).toHaveBeenCalledTimes(1);
  });

  it('with errors on the way, saves nothing, opens the first tab in error and asks to scroll to it', async () => {
    const { result, fill } = setup();
    fill({ ...ANSWERS, [F.SEX]: '' });
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.saveState).toBe('idle'));
    expect(saveDelivery).not.toHaveBeenCalled();
    expect(result.current.tabIndex).toBe(2);
    expect(result.current.tabs[2]!.errorCount).toBe(1);
    expect(result.current.focusRequest).toMatchObject({ id: F.SEX });
  });

  it('jumps back to the first tab in error when the last tab is fine', async () => {
    const { result, fill } = setup();
    fill({ ...ANSWERS, [F.MODE_OF_DELIVERY]: '' });
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.tabIndex).toBe(0));
    expect(result.current.focusRequest).toMatchObject({ id: F.MODE_OF_DELIVERY });
  });

  it('a failed save says so, keeps every answer, and can be tried again', async () => {
    (saveDelivery as jest.Mock).mockReturnValueOnce({ kind: 'failed', error: new Error('disk') });
    const { result, fill, onSaved } = setup();
    fill();
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.saveState).toBe('failed'));
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.value(F.BIRTH_WEIGHT)).toBe('3000');
    act(() => result.current.dismissSaveError());
    expect(result.current.saveState).toBe('idle');
    await goNext(result);
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(saveDelivery).toHaveBeenCalledTimes(2);
  });

  it('no logged-in writer is a failed save, not a crash', async () => {
    (readWriterIdentity as jest.Mock).mockResolvedValue(null);
    const { result, fill } = setup();
    fill();
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.saveState).toBe('failed'));
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('a visit that already has a delivery: nothing is written and the form leaves', async () => {
    (saveDelivery as jest.Mock).mockReturnValue({ kind: 'alreadySaved' });
    const { result, fill, onSaved, onAlreadyRecorded } = setup();
    fill();
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(onAlreadyRecorded).toHaveBeenCalledTimes(1));
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.alreadyRecorded).toBe(true);
  });

  it('answers the package refuses after the form accepted them: shown on the input, nothing written, can retry', async () => {
    (saveDelivery as jest.Mock).mockReturnValueOnce({
      kind: 'invalid',
      errors: [{ id: F.SEX, reason: 'mandatory', messageKey: 'delivery.validation.sex.mandatory' }],
    });
    const { result, fill, onSaved } = setup();
    fill();
    act(() => result.current.setTabIndex(1));
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.error(F.SEX)).toBe('This field is mandatory'));
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.saveState).toBe('idle');
  });
});

describe('useDeliveryFormViewModel: when the form opens', () => {
  it('knows the visit already has a delivery (opened twice)', async () => {
    (readDeliveryContext as jest.Mock).mockReturnValue({ activeLabourDiagnosed: null, deliveryExists: true, postpartumStarted: false });
    const { result } = setup();
    await waitFor(() => expect(result.current.alreadyRecorded).toBe(true));
  });

  it('also when only the first postpartum card exists', async () => {
    (readDeliveryContext as jest.Mock).mockReturnValue({ activeLabourDiagnosed: null, deliveryExists: false, postpartumStarted: true });
    const { result } = setup();
    await waitFor(() => expect(result.current.alreadyRecorded).toBe(true));
  });

  it('is a normal, empty form for a visit without one', () => {
    const { result } = setup();
    expect(result.current.alreadyRecorded).toBe(false);
    expect(result.current.saveState).toBe('idle');
    expect(result.current.value(F.DATE_OF_DELIVERY)).toBe('');
    expect(result.current.value(F.AMTSL)).toEqual([]);
  });
});

describe('useDeliveryFormViewModel: config', () => {
  it('stops the pickers only at today by default (the active-labour and delivery-date rules are checked on Save)', async () => {
    const { result, fill } = setup();
    await waitFor(() => expect(result.current.value(F.DATE_OF_DELIVERY)).toBe(''));
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect(result.current.dateLimits(F.DATE_OF_DELIVERY)).toEqual({ minDate: null, maxDate: iso });
    expect(result.current.dateLimits(F.PLACENTA_DATE)).toEqual({ minDate: null, maxDate: iso });
    fill({ [F.DATE_OF_DELIVERY]: '2026-06-01' });
    expect(result.current.dateLimits(F.PLACENTA_DATE).minDate).toBeNull();
  });

  it('never lets an admin range hide a day Save accepts (maxDate -1 days, minDate after the active-labour day)', async () => {
    setConfigForTests({
      screens: {
        stage3: {
          sections: [
            {
              key: 'deliveryDetails',
              fields: [{ key: 'deliveryDate', validation: { minDate: { value: 0, unit: 'days' }, maxDate: { value: -1, unit: 'days' } } }],
            },
          ],
        },
      },
    });
    const { result } = setup();
    await waitFor(() => expect(result.current.dateLimits(F.DATE_OF_DELIVERY).minDate).toBe('2025-12-31'));
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect(result.current.dateLimits(F.DATE_OF_DELIVERY).maxDate).toBe(iso);
  });

  it('applies an admin\'s birth weight limits on Save (Live Birth) and hands them to the save', async () => {
    setConfigForTests({ screens: { stage3: { sections: [{ key: 'newbornDetails', fields: [{ key: 'birthWeight', validation: { min: 3500 } }] }] } } });
    const { result, fill } = setup();
    fill();
    act(() => result.current.setTabIndex(2));
    await goNext(result);
    await waitFor(() => expect(result.current.error(F.BIRTH_WEIGHT)).toBe('Birth weight must be at least 3500 g'));
    expect(saveDelivery).not.toHaveBeenCalled();
    fill({ [F.BIRTH_WEIGHT]: '3600' });
    await goNext(result);
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
    expect((saveDelivery as jest.Mock).mock.calls[0]![0].birthWeightBounds).toEqual({ min: 3500 });
  });

  it('uses an admin\'s label for an input', () => {
    setConfigForTests({ screens: { stage3: { sections: [{ key: 'newbornDetails', fields: [{ key: 'sex', label: { en: 'Baby sex' } }] }] } } });
    const { result } = setup();
    expect(result.current.field(F.SEX).labelOverride).toBe('Baby sex');
  });

  it('asks for an optional input an admin made mandatory, and counts it on its tab', async () => {
    setConfigForTests({ screens: { stage3: { sections: [{ key: 'placentaAndMembranes', fields: [{ key: 'placentaCordAbnormality', isMandatory: true }] }] } } });
    const { result, fill } = setup();
    fill(ANSWERS);
    act(() => result.current.setTabIndex(1));
    await goNext(result);
    await waitFor(() => expect(result.current.error(F.PLACENTA_ABNORMALITY)).toBe('This field is mandatory'));
    expect(result.current.tabIndex).toBe(1);
  });
});

describe('useDeliveryFormViewModel: the third-stage caution', () => {
  it('shows under the placenta time when it is more than 30 minutes after the birth, and only then', () => {
    const { result, fill } = setup();
    fill({ ...ANSWERS, [F.PLACENTA_TIME]: '12:45' });
    expect(result.current.warning(F.PLACENTA_TIME)).toBe('Prolonged third stage: placenta delivered more than 30 min after birth. Monitor for PPH');
    expect(result.current.warning(F.TIME_OF_DELIVERY)).toBeUndefined();
    fill({ [F.PLACENTA_TIME]: '12:20' });
    expect(result.current.warning(F.PLACENTA_TIME)).toBeUndefined();
  });
});
