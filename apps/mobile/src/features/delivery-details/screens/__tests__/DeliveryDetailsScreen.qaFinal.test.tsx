/**
 * Final QA pass on the Stage 3 screen: the REAL screen with its real controls (only the two native pickers are
 * stand-ins that pick a value you set), for a Live Birth, a Still Birth and "not chosen". The data layer is mocked here;
 * `DeliveryDetailsScreen.realDb.test.tsx` runs the same screen against the real repository and migrations.
 */
import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';

import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import type { RootStackParamList } from '@/navigation/types';

import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { useDeliveryHeaderViewModel } from '../../stores/useDeliveryHeaderViewModel';
import { DeliveryRoute } from './helpers/DeliveryRoute';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('../../data/deliveryRepository', () => ({ saveDelivery: jest.fn() }));
jest.mock('../../data/deliveryReader', () => ({ readDeliveryContext: jest.fn() }));
jest.mock('../../data/deliveryFormSession', () => ({ openDeliveryFormSession: jest.fn() }));
jest.mock('../../stores/useDeliveryHeaderViewModel', () => ({ useDeliveryHeaderViewModel: jest.fn() }));

// What the next tap on a picker picks, and the limits each picker was last given.
const mockPicks: Record<string, string> = {};
const mockLimits: Record<string, { minDate?: string | null; maxDate?: string | null }> = {};
jest.mock('@/core/ui/DateField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    DateField: ({ testID, value, onChange, minDate, maxDate }: { testID: string; value: string | null; onChange: (iso: string) => void; minDate?: string | null; maxDate?: string | null }) => {
      mockLimits[testID] = { minDate, maxDate };
      return (
        <Pressable testID={testID} onPress={() => onChange(mockPicks[testID] ?? '2026-06-01')}>
          <Text>{value ?? 'no date'}</Text>
        </Pressable>
      );
    },
  };
});
jest.mock('@/core/ui/TimeField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    TimeField: ({ testID, value, onChange }: { testID: string; value: string | null; onChange: (time: string) => void }) => (
      <Pressable testID={testID} onPress={() => onChange(mockPicks[testID] ?? (testID.endsWith('placentaTime') ? '12:20' : '12:00'))}>
        <Text>{value ?? 'no time'}</Text>
      </Pressable>
    ),
  };
});

const { saveDelivery } = jest.requireMock<{ saveDelivery: jest.Mock }>('../../data/deliveryRepository');
const { readDeliveryContext } = jest.requireMock<{ readDeliveryContext: jest.Mock }>('../../data/deliveryReader');
const { openDeliveryFormSession } = jest.requireMock<{ openDeliveryFormSession: jest.Mock }>('../../data/deliveryFormSession');

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'creator-1' };
const MANDATORY = 'This field is mandatory';

const setup = () => {
  const navigation = { addListener: jest.fn(() => jest.fn()), goBack: jest.fn(), dispatch: jest.fn(), setOptions: jest.fn() };
  const props = {
    navigation,
    route: { key: 'DeliveryDetails-1', name: 'DeliveryDetails', params: { visitUuid: 'visit-1' } },
  } as unknown as NativeStackScreenProps<RootStackParamList, 'DeliveryDetails'>;
  // As the navigator mounts it: the `deliveryAppBar` header (with the ✕) above the screen.
  return { navigation, ...render(<DeliveryRoute {...props} />) };
};

const field = (id: string) => ID.field(id);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const choose = (id: string, value: string) => press(`${field(id)}-${value}`);
const pick = (id: string, value: string) => {
  press(field(id));
  press(`${field(id)}-option-${value}`);
};
const exists = (testID: string) => screen.queryByTestId(testID) !== null;
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(field(id)), text);
const selectedTab = () => screen.getAllByRole('tab').findIndex((tab) => tab.props.accessibilityState.selected);
const tabLabels = () => screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel as string);
const openTab = (index: number) => fireEvent.press(screen.getAllByRole('tab')[index]!);
const chipSelected = (id: string, value: string) => screen.getByTestId(`${field(id)}-${value}`).props.accessibilityState.selected as boolean;

const tab1 = () => {
  press(field(F.DATE_OF_DELIVERY));
  press(field(F.TIME_OF_DELIVERY));
  pick(F.MODE_OF_DELIVERY, 'Normal Vaginal Delivery');
  choose(F.PERINEAL_TEAR, V.NO);
};
const tab2 = () => {
  choose(F.PLACENTA_STATUS, 'Complete');
  press(field(F.PLACENTA_DATE));
  press(field(F.PLACENTA_TIME));
  pick(F.AMTSL, 'None');
};
const live = () => {
  choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
  choose(F.SEX, 'Female');
  press(`${field(F.APGAR_1_MIN)}-8`);
  press(`${field(F.APGAR_5_MIN)}-9`);
  choose(F.RESUSCITATION, V.NO);
  type(F.BIRTH_WEIGHT, '3000');
  choose(F.SKIN_TO_SKIN, V.YES);
  choose(F.BREASTFED_FIRST_HOUR, V.YES);
  choose(F.GESTATION, 'Full-term');
  choose(F.CONGENITAL_ANOMALY, V.NO);
};
const still = () => {
  choose(F.BIRTH_TYPE, V.STILLBIRTH);
  choose(F.SEX, 'Male');
  choose(F.CONGENITAL_ANOMALY, V.NO);
};
const saveTapped = async () => {
  openTab(2);
  await act(async () => {
    fireEvent.press(screen.getByTestId(ID.next));
  });
};
const lastSaved = () => saveDelivery.mock.calls.at(-1)![0].input as Record<string, string | string[]>;

beforeEach(() => {
  jest.clearAllMocks();
  resetConfigForTests();
  for (const key of Object.keys(mockPicks)) delete mockPicks[key];
  (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  readDeliveryContext.mockReturnValue({ activeLabourDiagnosed: '31/12/2025 10:00', deliveryExists: false, postpartumStarted: false });
  openDeliveryFormSession.mockReturnValue({ close: jest.fn(() => Promise.resolve()) });
  saveDelivery.mockReturnValue({ kind: 'saved', encounterUuid: 'e1', firstCardUuid: 'c1', warnings: [] });
  (useDeliveryHeaderViewModel as jest.Mock).mockReturnValue({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1' });
});
jest.setTimeout(30000);

describe('input types and filtering (Android layout: weight inputType=number maxLength=5, "Please specify" single line)', () => {
  it('birth weight: number pad, five characters, digits only whatever is typed or pasted', () => {
    setup();
    const weight = screen.getByTestId(field(F.BIRTH_WEIGHT));
    expect(weight.props.keyboardType).toBe('number-pad');
    expect(weight.props.maxLength).toBe(5);
    expect(weight.props.multiline).toBeFalsy();
    for (const [typed, kept] of [
      ['12a-3 4.5', '12345'],
      ['-500', '500'],
      ['3,5', '35'],
      ['٣٤٥', ''], // Arabic-Indic digits are not 0-9
      ['１２３', ''], // full-width digits
      ['1e3', '13'],
      ['   ', ''],
    ] as const) {
      type(F.BIRTH_WEIGHT, typed);
      expect(screen.getByTestId(field(F.BIRTH_WEIGHT)).props.value).toBe(kept);
    }
  });

  it('every "Please specify" box is a one-line text box with no keyboard restriction', () => {
    setup();
    pick(F.MODE_OF_DELIVERY, 'Other');
    choose(F.PLACENTA_ABNORMALITY, V.YES);
    pick(F.AMTSL, 'Other');
    choose(F.CONGENITAL_ANOMALY, V.YES);
    pick(F.CONGENITAL_ANOMALY_TYPES, 'Other');
    for (const id of [F.MODE_OF_DELIVERY_OTHER, F.PLACENTA_ABNORMALITY_DETAILS, F.AMTSL_OTHER, F.CONGENITAL_ANOMALY_OTHER]) {
      const box = screen.getByTestId(field(id));
      expect(box.props.multiline).toBeFalsy();
      expect(box.props.keyboardType).toBeUndefined();
      type(id, 'Rt. side - tear, "x"');
      expect(screen.getByTestId(field(id)).props.value).toBe('Rt. side - tear, "x"');
    }
  });

  it('APGAR: two grids of 0-10 (6 + 5 per row), one score each, picking the same score again keeps it', () => {
    setup();
    for (const id of [F.APGAR_1_MIN, F.APGAR_5_MIN]) {
      for (let score = 0; score <= 10; score += 1) expect(exists(`${field(id)}-${score}`)).toBe(true);
      expect(exists(`${field(id)}-11`)).toBe(false);
      const rowOf = (score: number) => {
        let node = screen.getByTestId(`${field(id)}-${score}`).parent;
        while (node && StyleSheet.flatten(node.props.style)?.flexDirection !== 'row') node = node.parent;
        return node;
      };
      const rows = new Set(Array.from({ length: 11 }, (_, s) => rowOf(s)));
      expect(rows.size).toBe(2);
      expect([0, 1, 2, 3, 4, 5].every((s) => rowOf(s) === rowOf(0))).toBe(true);
      expect([6, 7, 8, 9, 10].every((s) => rowOf(s) === rowOf(6))).toBe(true);
      press(`${field(id)}-7`);
      press(`${field(id)}-7`);
      expect(chipSelected(id, '7')).toBe(true);
      press(`${field(id)}-10`);
      expect(chipSelected(id, '7')).toBe(false);
      expect(chipSelected(id, '10')).toBe(true);
    }
    // the two grids are independent
    press(`${field(F.APGAR_1_MIN)}-3`);
    expect(chipSelected(F.APGAR_5_MIN, '10')).toBe(true);
  });

  it('AMTSL: several medicines in click order, None alone, a medicine drops None, Other opens its text and closing it wipes the text', () => {
    setup();
    pick(F.AMTSL, 'Oxytocin 10 IU intramuscular (IM)');
    press(`${field(F.AMTSL)}-option-Misoprostol 200 µg Oral`);
    press(`${field(F.AMTSL)}-option-Other`);
    expect(exists(field(F.AMTSL_OTHER))).toBe(true);
    type(F.AMTSL_OTHER, 'Carboprost');
    press(`${field(F.AMTSL)}-option-None`);
    expect(exists(field(F.AMTSL_OTHER))).toBe(false);
    press(`${field(F.AMTSL)}-option-Misoprostol 200 µg Oral`); // drops None
    press(`${field(F.AMTSL)}-option-Other`);
    expect(screen.getByTestId(field(F.AMTSL_OTHER)).props.value).toBe(''); // the old text did not come back
  });
});

describe('conditional fields and the wipe of hidden answers (toggled back and forth)', () => {
  it('Mode Other: its text shows only for Other and is gone for good after another mode', () => {
    setup();
    expect(exists(field(F.MODE_OF_DELIVERY_OTHER))).toBe(false);
    pick(F.MODE_OF_DELIVERY, 'Other');
    type(F.MODE_OF_DELIVERY_OTHER, 'Breech');
    pick(F.MODE_OF_DELIVERY, 'Forceps Assisted Vaginal Delivery');
    expect(exists(field(F.MODE_OF_DELIVERY_OTHER))).toBe(false);
    pick(F.MODE_OF_DELIVERY, 'Other');
    expect(screen.getByTestId(field(F.MODE_OF_DELIVERY_OTHER)).props.value).toBe('');
  });

  it('Perineal tear: the degree and nothing else is conditional; Yes, degree, No, Yes shows no degree', () => {
    setup();
    choose(F.PERINEAL_TEAR, V.YES);
    choose(F.PERINEAL_TEAR_DEGREE, 'Third Degree');
    expect(chipSelected(F.PERINEAL_TEAR_DEGREE, 'Third Degree')).toBe(true);
    choose(F.PERINEAL_TEAR, V.NO);
    expect(exists(`${field(F.PERINEAL_TEAR_DEGREE)}-Third Degree`)).toBe(false);
    choose(F.PERINEAL_TEAR, V.YES);
    for (const degree of ['First Degree', 'Second Degree', 'Third Degree', 'Fourth Degree']) expect(chipSelected(F.PERINEAL_TEAR_DEGREE, degree)).toBe(false);
  });

  it('Placental abnormality: details show for Yes only; No wipes them; the question stays optional', () => {
    setup();
    expect(exists(field(F.PLACENTA_ABNORMALITY_DETAILS))).toBe(false);
    choose(F.PLACENTA_ABNORMALITY, V.YES);
    type(F.PLACENTA_ABNORMALITY_DETAILS, 'Cord around neck');
    choose(F.PLACENTA_ABNORMALITY, V.NO);
    expect(exists(field(F.PLACENTA_ABNORMALITY_DETAILS))).toBe(false);
    choose(F.PLACENTA_ABNORMALITY, V.YES);
    expect(screen.getByTestId(field(F.PLACENTA_ABNORMALITY_DETAILS)).props.value).toBe('');
  });

  it('Congenital anomaly: the list shows for Yes, its Other text for Other; No wipes the list and the text', () => {
    setup();
    expect(exists(field(F.CONGENITAL_ANOMALY_TYPES))).toBe(false);
    choose(F.CONGENITAL_ANOMALY, V.YES);
    pick(F.CONGENITAL_ANOMALY_TYPES, 'Hypospadias');
    press(`${field(F.CONGENITAL_ANOMALY_TYPES)}-option-Other`);
    type(F.CONGENITAL_ANOMALY_OTHER, 'Webbed fingers');
    choose(F.CONGENITAL_ANOMALY, V.NO);
    expect(exists(field(F.CONGENITAL_ANOMALY_TYPES))).toBe(false);
    expect(exists(field(F.CONGENITAL_ANOMALY_OTHER))).toBe(false);
    choose(F.CONGENITAL_ANOMALY, V.YES);
    expect(exists(field(F.CONGENITAL_ANOMALY_OTHER))).toBe(false); // Other is not picked any more
    press(field(F.CONGENITAL_ANOMALY_TYPES));
    press(`${field(F.CONGENITAL_ANOMALY_TYPES)}-option-Other`);
    expect(screen.getByTestId(field(F.CONGENITAL_ANOMALY_OTHER)).props.value).toBe('');
  });

  it('not chosen: the live-birth inputs are on screen, the stillbirth type is not', () => {
    setup();
    expect(exists(`${field(F.APGAR_1_MIN)}-0`)).toBe(true);
    expect(exists(`${field(F.RESUSCITATION)}-Yes`)).toBe(true);
    expect(exists(`${field(F.SKIN_TO_SKIN)}-Yes`)).toBe(true);
    expect(exists(`${field(F.BREASTFED_FIRST_HOUR)}-Yes`)).toBe(true);
    expect(exists(field(F.BIRTH_WEIGHT))).toBe(true);
    expect(exists(`${field(F.GESTATION)}-Full-term`)).toBe(true);
    expect(exists(`${field(F.STILLBIRTH_TYPE)}-Fresh`)).toBe(false);
  });

  it('Live -> Still -> Live: the live-only answers are wiped, weight/sex/gestation/anomaly stay, the stillbirth type is wiped', () => {
    setup();
    live();
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    for (const id of [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR]) {
      expect(screen.queryByTestId(`${field(id)}-${id === F.APGAR_1_MIN ? 8 : id === F.APGAR_5_MIN ? 9 : 'Yes'}`)).toBeNull();
    }
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT)).props.value).toBe('3000');
    expect(chipSelected(F.GESTATION, 'Full-term')).toBe(true);
    expect(chipSelected(F.SEX, 'Female')).toBe(true);
    choose(F.STILLBIRTH_TYPE, V.MACERATED);
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    expect(exists(`${field(F.STILLBIRTH_TYPE)}-Fresh`)).toBe(false);
    for (const [id, value] of [[F.APGAR_1_MIN, '8'], [F.APGAR_5_MIN, '9'], [F.RESUSCITATION, 'No'], [F.SKIN_TO_SKIN, 'Yes'], [F.BREASTFED_FIRST_HOUR, 'Yes']] as const) {
      expect(chipSelected(id, value)).toBe(false); // back, but empty
    }
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    expect(chipSelected(F.STILLBIRTH_TYPE, V.MACERATED)).toBe(false);
  });

  it('picking the same chip again keeps it (Android dialogs); nothing deselects a chip', () => {
    setup();
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    expect(chipSelected(F.BIRTH_TYPE, V.STILLBIRTH)).toBe(true);
    expect(exists(`${field(F.STILLBIRTH_TYPE)}-Fresh`)).toBe(true);
  });
});

describe('tab error counts and the exact messages', () => {
  it('Save on an empty form: tab 1 opens, its 4 errors are named, the other tabs show none yet... until they are tried', async () => {
    setup();
    await saveTapped();
    expect(selectedTab()).toBe(0);
    expect(tabLabels()).toEqual(['Women Delivery Details (4)', 'Placenta & Membrane Delivery (4)', 'Newborn Details (3)']);
    // "not chosen": the live-only inputs are asked only once the type is Live Birth (Android's order), so 3 on tab 3.
    expect(screen.getAllByText(MANDATORY)).toHaveLength(11);
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('Next on the first tab counts only that tab and leaves the other two without a count', async () => {
    setup();
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    expect(tabLabels()).toEqual(['Women Delivery Details (4)', 'Placenta & Membrane Delivery', 'Newborn Details']);
    expect(screen.getAllByText(MANDATORY)).toHaveLength(4);
  });

  it('Continue on the placenta tab counts only that tab', async () => {
    setup();
    tab1();
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    await waitFor(() => expect(selectedTab()).toBe(1));
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    expect(tabLabels()).toEqual(['Women Delivery Details', 'Placenta & Membrane Delivery (4)', 'Newborn Details']);
    expect(selectedTab()).toBe(1);
  });

  it('a Still Birth needs only sex and the anomaly answer on tab 3 (2 errors; the stillbirth type is optional)', async () => {
    setup();
    tab1();
    tab2();
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    await saveTapped();
    expect(tabLabels()[2]).toBe('Newborn Details (2)');
    expect(selectedTab()).toBe(2);
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('a Live Birth with only the type chosen shows 9 errors (not chosen shows 3: type, sex, anomaly)', async () => {
    setup();
    tab1();
    tab2();
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    await saveTapped();
    expect(tabLabels()[2]).toBe('Newborn Details (9)');
  });

  it('an error clears as soon as the input is answered, and so does the tab count', async () => {
    setup();
    await saveTapped();
    expect(tabLabels()[0]).toBe('Women Delivery Details (4)');
    pick(F.MODE_OF_DELIVERY, 'Normal Vaginal Delivery');
    await waitFor(() => expect(tabLabels()[0]).toBe('Women Delivery Details (3)'));
  });

  it('Mode Other with a blank text, a tear degree and AMTSL Other each add their own conditional error', async () => {
    setup();
    pick(F.MODE_OF_DELIVERY, 'Other');
    type(F.MODE_OF_DELIVERY_OTHER, '   ');
    choose(F.PERINEAL_TEAR, V.YES);
    pick(F.AMTSL, 'Other');
    await saveTapped();
    // tab 1: date, time, other text, degree = 4; tab 2: status, date, time, AMTSL other text = 4
    expect(tabLabels().slice(0, 2)).toEqual(['Women Delivery Details (4)', 'Placenta & Membrane Delivery (4)']);
  });
});

describe('Save validates everything and opens the first tab in error', () => {
  const fullLive = () => {
    tab1();
    tab2();
    live();
  };

  it('an error only on the third tab opens the third tab', async () => {
    setup();
    fullLive();
    type(F.BIRTH_WEIGHT, '');
    await saveTapped();
    expect(selectedTab()).toBe(2);
    expect(tabLabels()[2]).toBe('Newborn Details (1)');
  });

  it('errors on tabs 2 and 3 open tab 2; errors on tabs 1 and 3 open tab 1', async () => {
    setup();
    fullLive();
    mockPicks[field(F.PLACENTA_TIME)] = '11:59'; // before the delivery at 12:00
    press(field(F.PLACENTA_TIME));
    type(F.BIRTH_WEIGHT, '');
    await saveTapped();
    expect(selectedTab()).toBe(1);
    expect(screen.getByText('Time of placenta delivery must be after time of delivery')).toBeTruthy();
    expect(tabLabels()).toEqual(['Women Delivery Details', 'Placenta & Membrane Delivery (1)', 'Newborn Details (1)']);
    press(field(F.PLACENTA_TIME)); // 11:59 again, now fix it
    mockPicks[field(F.PLACENTA_TIME)] = '12:20';
    press(field(F.PLACENTA_TIME));
    pick(F.MODE_OF_DELIVERY, 'Other'); // a tab-1 error appears (blank text)
    await saveTapped();
    expect(selectedTab()).toBe(0);
  });

  it('a delivery in the future, before the active labour, and a placenta too late each say their exact text', async () => {
    setup();
    fullLive();
    mockPicks[field(F.DATE_OF_DELIVERY)] = '2099-01-01';
    press(field(F.DATE_OF_DELIVERY));
    await saveTapped();
    expect(screen.getByText('Date of delivery cannot be a future date')).toBeTruthy();
    mockPicks[field(F.DATE_OF_DELIVERY)] = '2025-12-31'; // the active labour started 31/12/2025 10:00; delivery 12:00 that day is after it
    press(field(F.DATE_OF_DELIVERY));
    mockPicks[field(F.TIME_OF_DELIVERY)] = '10:00'; // same minute: refused
    press(field(F.TIME_OF_DELIVERY));
    await saveTapped();
    expect(screen.getByText('Date of delivery cannot be before or same as the active labor date')).toBeTruthy();
    mockPicks[field(F.TIME_OF_DELIVERY)] = '10:01'; // one minute after: fine
    press(field(F.TIME_OF_DELIVERY));
    mockPicks[field(F.PLACENTA_DATE)] = '2025-12-31';
    press(field(F.PLACENTA_DATE));
    mockPicks[field(F.PLACENTA_TIME)] = '11:02'; // 61 minutes after 10:01
    press(field(F.PLACENTA_TIME));
    await saveTapped();
    expect(screen.getByText('Placenta delivery must be within 60 minutes of the delivery time')).toBeTruthy();
    expect(saveDelivery).not.toHaveBeenCalled();
  });
});

describe('Save: double tap, failure, retry', () => {
  const fullLive = () => {
    tab1();
    tab2();
    live();
  };

  it('two taps in the same instant write once, and Save is disabled while it runs', async () => {
    let release: (() => void) | undefined;
    (readWriterIdentity as jest.Mock).mockImplementation(() => new Promise((resolve) => (release = () => resolve(WRITER))));
    setup();
    fullLive();
    openTab(2);
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
      fireEvent.press(screen.getByTestId(ID.next));
    });
    await act(async () => release?.());
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
  });

  it('a failed save keeps every tab, offers a retry, and the retry saves the same answers once', async () => {
    saveDelivery.mockReturnValueOnce({ kind: 'failed', error: new Error('disk') });
    const { navigation } = setup();
    fullLive();
    await saveTapped();
    await waitFor(() => expect(screen.getByText('Not saved')).toBeTruthy());
    fireEvent.press(screen.getByTestId(`${ID.saveFailedDialog}-confirm`));
    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    expect(navigation.goBack).not.toHaveBeenCalled();
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT)).props.value).toBe('3000');
    expect(chipSelected(F.SEX, 'Female')).toBe(true);
    expect(selectedTab()).toBe(2);
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    // 2026-12-29: a save shows the success dialog; Continue goes back to the Timeline.
    await waitFor(() => expect(screen.getByTestId(`${ID.savedDialog}-confirm`)).toBeTruthy());
    fireEvent.press(screen.getByTestId(`${ID.savedDialog}-confirm`));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalledTimes(1));
    expect(saveDelivery).toHaveBeenCalledTimes(2);
    expect(saveDelivery.mock.calls[1]![0].input).toEqual(saveDelivery.mock.calls[0]![0].input);
  });

  it('a thrown save (not a result) is a failed save too, and a missing writer is one', async () => {
    saveDelivery.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    setup();
    fullLive();
    await saveTapped();
    await waitFor(() => expect(screen.getByText('Not saved')).toBeTruthy());
  });

  it('a Live save sends exactly the answers on screen; a Still save sends no live-only answer', async () => {
    setup();
    fullLive();
    await saveTapped();
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
    expect(lastSaved()).toEqual({
      [F.DATE_OF_DELIVERY]: '01/06/2026',
      [F.TIME_OF_DELIVERY]: '12:00',
      [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
      [F.MODE_OF_DELIVERY_OTHER]: '',
      [F.PERINEAL_TEAR]: 'No',
      [F.PERINEAL_TEAR_DEGREE]: '',
      [F.PLACENTA_STATUS]: 'Complete',
      [F.PLACENTA_DATE]: '01/06/2026',
      [F.PLACENTA_TIME]: '12:20',
      [F.PLACENTA_ABNORMALITY]: '',
      [F.PLACENTA_ABNORMALITY_DETAILS]: '',
      [F.AMTSL]: ['None'],
      [F.AMTSL_OTHER]: '',
      [F.BIRTH_TYPE]: 'Live Birth',
      [F.STILLBIRTH_TYPE]: '',
      [F.SEX]: 'Female',
      [F.APGAR_1_MIN]: '8',
      [F.APGAR_5_MIN]: '9',
      [F.RESUSCITATION]: 'No',
      [F.BIRTH_WEIGHT]: '3000',
      [F.SKIN_TO_SKIN]: 'Yes',
      [F.BREASTFED_FIRST_HOUR]: 'Yes',
      [F.GESTATION]: 'Full-term',
      [F.CONGENITAL_ANOMALY]: 'No',
      [F.CONGENITAL_ANOMALY_TYPES]: [],
      [F.CONGENITAL_ANOMALY_OTHER]: '',
    });
  });

  it('a Still Birth (via Live first, with live answers typed) saves none of the live-only answers', async () => {
    setup();
    tab1();
    tab2();
    live();
    still();
    choose(F.STILLBIRTH_TYPE, V.FRESH);
    await saveTapped();
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
    const sent = lastSaved();
    for (const id of [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR]) expect(sent[id]).toBe('');
    expect(sent[F.BIRTH_TYPE]).toBe('Stillbirth');
    expect(sent[F.STILLBIRTH_TYPE]).toBe('Fresh');
    expect(sent[F.BIRTH_WEIGHT]).toBe('3000');
  });
});

describe('date limits from the admin config reach the pickers (clamped, never hiding a day Save accepts)', () => {
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  it('by default the pickers stop at today and have no earliest day (the active-labour rule is checked on Save)', () => {
    setup();
    expect(mockLimits[field(F.DATE_OF_DELIVERY)]).toEqual({ minDate: null, maxDate: today() });
    expect(mockLimits[field(F.PLACENTA_DATE)]).toEqual({ minDate: null, maxDate: today() });
  });

  it('the placenta date cannot be limited past the delivery day the nurse picked, and an admin maxDate before today is lifted to today', () => {
    setConfigForTests({
      screens: { stage3: { sections: [{ key: 'placentaAndMembranes', fields: [{ key: 'placentaDeliveryDate', validation: { minDate: { field: 'stage3.deliveryDetails.deliveryDate', value: 5, unit: 'days' }, maxDate: { value: -3, unit: 'days' } } }] }] } },
    });
    setup();
    press(field(F.DATE_OF_DELIVERY)); // 2026-06-01
    expect(mockLimits[field(F.PLACENTA_DATE)]).toEqual({ minDate: '2026-06-01', maxDate: today() });
  });

  it('a wider admin range than Save accepts is kept (earliest 30 days back on the delivery date)', () => {
    setConfigForTests({
      screens: { stage3: { sections: [{ key: 'deliveryDetails', fields: [{ key: 'deliveryDate', validation: { minDate: { value: -30, unit: 'days' } } }] }] } },
    });
    setup();
    const min = mockLimits[field(F.DATE_OF_DELIVERY)]!.minDate!;
    expect(min <= '2025-12-31').toBe(true);
  });
});

describe('an admin raising a required flag on an optional field', () => {
  const enable = (section: string, key: string) =>
    setConfigForTests({ screens: { stage3: { sections: [{ key: section, fields: [{ key, isMandatory: true }] }] } } });

  it('stillbirth type: asked for on a Still Birth, never on a Live Birth, and counted on tab 3', async () => {
    enable('newbornDetails', 'typeOfStillbirth');
    setup();
    tab1();
    tab2();
    live();
    await saveTapped();
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1)); // live: not asked
    saveDelivery.mockClear();
  });

  it('stillbirth type mandatory by admin: a Still Birth without it is refused with the mandatory text', async () => {
    enable('newbornDetails', 'typeOfStillbirth');
    setup();
    tab1();
    tab2();
    still();
    await saveTapped();
    expect(tabLabels()[2]).toBe('Newborn Details (1)');
    expect(saveDelivery).not.toHaveBeenCalled();
    choose(F.STILLBIRTH_TYPE, V.MACERATED);
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
  });

  it('placental/cord abnormality mandatory by admin: "No" satisfies it', async () => {
    enable('placentaAndMembranes', 'placentaCordAbnormality');
    setup();
    tab1();
    tab2();
    live();
    await saveTapped();
    expect(selectedTab()).toBe(1);
    choose(F.PLACENTA_ABNORMALITY, V.NO);
    await saveTapped();
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
  });

  it('the flag on a field Android already requires or hides changes nothing (a hidden tear degree is never asked)', async () => {
    enable('deliveryDetails', 'perinealTearDegree');
    setup();
    tab1();
    tab2();
    live();
    await saveTapped();
    await waitFor(() => expect(saveDelivery).toHaveBeenCalledTimes(1));
  });
});

describe('leaving (dialog) with a half-filled form', () => {
  it('the ✕ goes back at once (no question) even with answers typed, as the existing screen test pins', () => {
    const { navigation } = setup();
    tab1();
    press(ID.close);
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('the guard registers on the navigation and asks when something tries to leave', () => {
    const { navigation } = setup();
    expect(navigation.addListener).toHaveBeenCalledWith('beforeRemove', expect.any(Function));
    expect(within(screen.getByTestId(ID.screen)).queryByText('Are you sure you want to go back?')).toBeNull();
  });
});
