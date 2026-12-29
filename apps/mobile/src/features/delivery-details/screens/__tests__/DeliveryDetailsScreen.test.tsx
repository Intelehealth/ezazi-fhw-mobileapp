import '@/core/i18n';
import * as RN from 'react-native';
import { Dimensions, Keyboard, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';

import { colors } from '@/core/config/theme';
import { resetConfigForTests } from '@/core/config/published/testing';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { showToast } from '@/core/utils/toast';
import type { RootStackParamList } from '@/navigation/types';

import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { useDeliveryHeaderViewModel } from '../../stores/useDeliveryHeaderViewModel';
import { DeliveryRoute } from './helpers/DeliveryRoute';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({
  logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('../../data/deliveryRepository', () => ({ saveDelivery: jest.fn() }));
jest.mock('../../data/deliveryReader', () => ({ readDeliveryContext: jest.fn() }));
jest.mock('../../data/deliveryFormSession', () => ({ openDeliveryFormSession: jest.fn() }));
jest.mock('../../stores/useDeliveryHeaderViewModel', () => ({
  useDeliveryHeaderViewModel: jest.fn(),
}));

// The pickers are tested in core/ui; here a tap on one picks a fixed day or time.
jest.mock('@/core/ui/DateField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    DateField: ({
      testID,
      label,
      value,
      onChange,
    }: {
      testID: string;
      label: string;
      value: string | null;
      onChange: (iso: string) => void;
    }) => (
      <Pressable testID={testID} accessibilityLabel={label} onPress={() => onChange('2026-06-01')}>
        <Text>{value ?? 'no date'}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/core/ui/TimeField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    TimeField: ({
      testID,
      label,
      value,
      onChange,
    }: {
      testID: string;
      label: string;
      value: string | null;
      onChange: (time: string) => void;
    }) => (
      <Pressable
        testID={testID}
        accessibilityLabel={label}
        onPress={() => onChange(testID.endsWith('placentaTime') ? '12:20' : '12:00')}
      >
        <Text>{value ?? 'no time'}</Text>
      </Pressable>
    ),
  };
});

// Read through the mock: a screen file may not import the data layer, its test included.
const { saveDelivery } = jest.requireMock<{ saveDelivery: jest.Mock }>(
  '../../data/deliveryRepository',
);
const { readDeliveryContext } = jest.requireMock<{ readDeliveryContext: jest.Mock }>(
  '../../data/deliveryReader',
);
const { openDeliveryFormSession } = jest.requireMock<{ openDeliveryFormSession: jest.Mock }>(
  '../../data/deliveryFormSession',
);

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'creator-1' };
const close = jest.fn(() => Promise.resolve());

type BeforeRemove = (event: { preventDefault: () => void; data: { action: unknown } }) => void;

const setup = () => {
  let beforeRemove: BeforeRemove = () => undefined;
  const navigation = {
    addListener: jest.fn((_name: string, listener: BeforeRemove) => {
      beforeRemove = listener;
      return jest.fn();
    }),
    goBack: jest.fn(),
    popTo: jest.fn(),
    dispatch: jest.fn(),
    setOptions: jest.fn(),
  };
  const props = {
    navigation,
    route: { key: 'DeliveryDetails-1', name: 'DeliveryDetails', params: { visitUuid: 'visit-1' } },
  } as unknown as NativeStackScreenProps<RootStackParamList, 'DeliveryDetails'>;
  // As the navigator mounts it: the `deliveryAppBar` header above the screen.
  const view = render(<DeliveryRoute {...props} />);
  const leave = () => {
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    act(() => beforeRemove(event));
    return event;
  };
  return { navigation, leave, ...view };
};

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const field = (id: string) => ID.field(id);
const choose = (id: string, value: string) => press(`${field(id)}-${value}`);
const pick = (id: string, value: string) => {
  press(field(id));
  press(`${field(id)}-option-${value}`);
};

/** A complete Live Birth through the real controls: every tab's inputs, none of the Next buttons yet. */
const fillEverything = () => {
  press(field(F.DATE_OF_DELIVERY));
  press(field(F.TIME_OF_DELIVERY));
  pick(F.MODE_OF_DELIVERY, 'Normal Vaginal Delivery');
  choose(F.PERINEAL_TEAR, V.NO);
  choose(F.PLACENTA_STATUS, 'Complete');
  press(field(F.PLACENTA_DATE));
  press(field(F.PLACENTA_TIME));
  pick(F.AMTSL, 'None');
  choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
  choose(F.SEX, 'Female');
  press(`${field(F.APGAR_1_MIN)}-8`);
  press(`${field(F.APGAR_5_MIN)}-9`);
  choose(F.RESUSCITATION, V.NO);
  fireEvent.changeText(screen.getByTestId(field(F.BIRTH_WEIGHT)), '3000');
  choose(F.SKIN_TO_SKIN, V.YES);
  choose(F.BREASTFED_FIRST_HOUR, V.YES);
  choose(F.GESTATION, 'Full-term');
  choose(F.CONGENITAL_ANOMALY, V.NO);
};

const goThroughTabs = async () => {
  fireEvent.press(screen.getByTestId(ID.next)); // Next
  await waitFor(() =>
    expect(
      screen.getByRole('tab', { name: 'Placenta & Membrane Delivery' }).props.accessibilityState
        .selected,
    ).toBe(true),
  );
  fireEvent.press(screen.getByTestId(ID.next)); // Continue
  await waitFor(() =>
    expect(
      screen.getByRole('tab', { name: 'Newborn Details' }).props.accessibilityState.selected,
    ).toBe(true),
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  resetConfigForTests();
  (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  readDeliveryContext.mockReturnValue({
    activeLabourDiagnosed: '31/12/2025 10:00',
    deliveryExists: false,
    postpartumStarted: false,
  });
  openDeliveryFormSession.mockReturnValue({ close });
  saveDelivery.mockReturnValue({
    kind: 'saved',
    encounterUuid: 'e1',
    firstCardUuid: 'c1',
    warnings: [],
  });
  (useDeliveryHeaderViewModel as jest.Mock).mockReturnValue({
    name: 'Priya Jadhav',
    identityLine: 'EZ-10517 · 28 years · G1',
  });
});

// Each test renders the three-tab form and walks it: under a full parallel run the default 5 s is too short.
jest.setTimeout(30000);

describe('DeliveryDetailsScreen: what it shows (Figma "Delivery Details")', () => {
  it('draws the patient, the four-step strip with Delivery Outcome active, the title and the three tabs', () => {
    setup();
    expect(useDeliveryHeaderViewModel).toHaveBeenCalledWith('visit-1');
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('EZ-10517 · 28 years · G1')).toBeTruthy();
    for (const label of ['1. Stage 1', '2. Stage 2', '3. Delivery Outcome', '4. Very Early PP'])
      expect(screen.getByText(label)).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('3. Delivery Outcome').props.style)).toMatchObject({
      color: colors.primaryTextFigma,
      fontFamily: 'Lato_700Bold',
    });
    expect(screen.getByText('Delivery Details')).toBeTruthy();
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Women Delivery Details',
      'Placenta & Membrane Delivery',
      'Newborn Details',
    ]);
  });

  it('fills the first three strip bars and leaves the last one for after the save', () => {
    const { toJSON } = setup();
    // The strip is the row of four segments, each a bar above its label.
    const bars: string[] = [];
    const walk = (node: ReactTestRendererJSON | string | null) => {
      if (!node || typeof node === 'string') return;
      const kids = (node.children ?? []) as (ReactTestRendererJSON | string)[];
      if (
        kids.length === 4 &&
        kids.every((k) => typeof k !== 'string' && (k.children?.length ?? 0) === 2)
      ) {
        for (const segment of kids as ReactTestRendererJSON[])
          bars.push(
            StyleSheet.flatten((segment.children![0] as ReactTestRendererJSON).props.style)
              .backgroundColor as string,
          );
        return;
      }
      kids.forEach(walk);
    };
    const tree = toJSON();
    (Array.isArray(tree) ? tree : [tree]).forEach(walk);
    expect(bars).toEqual([colors.primary, colors.primary, colors.primary, colors.borderFigma]);
  });

  it('starts on the first tab with Next alone, no Back; the live-birth inputs show, the stillbirth type does not', () => {
    setup();
    expect(screen.getByTestId(ID.next)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.queryByTestId(ID.back)).toBeNull();
    expect(screen.queryByTestId(field(F.STILLBIRTH_TYPE))).toBeNull();
    expect(screen.queryByTestId(field(F.PERINEAL_TEAR_DEGREE))).toBeNull();
  });

  it('shows a date and its time side by side, for the delivery and for the placenta', () => {
    setup();
    for (const id of [F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.PLACENTA_DATE, F.PLACENTA_TIME])
      expect(screen.getByTestId(field(id))).toBeTruthy();
  });
});

describe("DeliveryDetailsScreen: the form's own rules", () => {
  it('shows the tear degree only after Yes, and clears it again after No', () => {
    setup();
    choose(F.PERINEAL_TEAR, V.YES);
    expect(screen.getByTestId(`${field(F.PERINEAL_TEAR_DEGREE)}-Second Degree`)).toBeTruthy();
    choose(F.PERINEAL_TEAR_DEGREE, 'Second Degree');
    choose(F.PERINEAL_TEAR, V.NO);
    expect(screen.queryByTestId(field(F.PERINEAL_TEAR_DEGREE))).toBeNull();
  });

  it('the live-birth inputs show from the start; a Still Birth hides them and shows the stillbirth type', () => {
    setup();
    expect(screen.getByTestId(`${field(F.APGAR_1_MIN)}-8`)).toBeTruthy(); // Android shows them from the start
    expect(screen.getByTestId(`${field(F.RESUSCITATION)}-Yes`)).toBeTruthy();
    expect(screen.getByTestId(`${field(F.SKIN_TO_SKIN)}-Yes`)).toBeTruthy();
    expect(screen.getByTestId(`${field(F.BREASTFED_FIRST_HOUR)}-Yes`)).toBeTruthy();
    expect(screen.queryByTestId(field(F.STILLBIRTH_TYPE))).toBeNull();
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    expect(screen.getByTestId(`${field(F.APGAR_1_MIN)}-8`)).toBeTruthy();
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    expect(screen.queryByTestId(`${field(F.APGAR_1_MIN)}-8`)).toBeNull();
    expect(screen.queryByTestId(`${field(F.RESUSCITATION)}-Yes`)).toBeNull();
    expect(screen.getByTestId(`${field(F.STILLBIRTH_TYPE)}-Fresh`)).toBeTruthy();
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT))).toBeTruthy();
  });

  it('the AMTSL list takes several medicines, None alone, and Other opens its text', () => {
    setup();
    press(field(F.AMTSL));
    press(`${field(F.AMTSL)}-option-Oxytocin 10 IU intramuscular (IM)`);
    press(`${field(F.AMTSL)}-option-Other`);
    expect(screen.getByTestId(field(F.AMTSL_OTHER))).toBeTruthy();
    press(`${field(F.AMTSL)}-option-None`); // None replaces the rest
    expect(screen.queryByTestId(field(F.AMTSL_OTHER))).toBeNull();
  });

  it('keeps digits only in the birth weight', () => {
    setup();
    fireEvent.changeText(screen.getByTestId(field(F.BIRTH_WEIGHT)), '29a0.5');
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT)).props.value).toBe('2905');
  });
});

describe('DeliveryDetailsScreen: room for the form (keyboard, sideways)', () => {
  const keyboard = () => {
    const handlers: Record<string, () => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: () => void) => {
      handlers[name] = handler;
      return { remove: jest.fn() };
    }) as never);
    return handlers;
  };
  afterEach(() => jest.restoreAllMocks());

  it('hides the bottom bar while the soft keyboard is open and brings it back after', () => {
    const handlers = keyboard();
    setup();
    expect(screen.getByTestId(ID.next)).toBeTruthy();
    act(() => handlers.keyboardDidShow!());
    expect(screen.queryByTestId(ID.next)).toBeNull();
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT))).toBeTruthy(); // the form stays
    act(() => handlers.keyboardDidHide!());
    expect(screen.getByTestId(ID.next)).toBeTruthy();
  });

  it('gives the form the viewport when turned sideways: the strip and title step aside, the bar stays', () => {
    const spy = jest
      .spyOn(Dimensions, 'get')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    jest
      .spyOn(RN, 'useWindowDimensions')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    setup();
    expect(screen.queryByText('1. Stage 1')).toBeNull();
    expect(screen.queryByText('Delivery Details')).toBeNull();
    expect(screen.getByTestId(ID.next)).toBeTruthy();
    spy.mockRestore();
  });

  it('sideways with the keyboard up the patient header steps aside too, and returns when the keyboard closes', () => {
    const handlers = keyboard();
    jest
      .spyOn(Dimensions, 'get')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    jest
      .spyOn(RN, 'useWindowDimensions')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    const { navigation } = setup();
    expect(screen.getByText('View LCG')).toBeTruthy(); // sideways, keyboard closed: the header stays
    act(() => handlers.keyboardDidShow!());
    // The app bar is the navigator's: the screen hides it through the route's options.
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ headerShown: false });
    expect(screen.queryByText('View LCG')).toBeNull();
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT))).toBeTruthy();
    act(() => handlers.keyboardDidHide!());
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ headerShown: true });
    expect(screen.getByText('View LCG')).toBeTruthy();
  });

  it('keeps the patient header when only the keyboard is up (upright)', () => {
    const handlers = keyboard();
    const { navigation } = setup();
    act(() => handlers.keyboardDidShow!());
    expect(screen.getByText('View LCG')).toBeTruthy();
    expect(navigation.setOptions).not.toHaveBeenCalledWith({ headerShown: false });
  });

  it('shows the strip and title when upright and the keyboard is closed', () => {
    setup();
    expect(screen.getByText('1. Stage 1')).toBeTruthy();
    expect(screen.getByText('Delivery Details')).toBeTruthy();
  });
});

describe('DeliveryDetailsScreen: tabs and Next', () => {
  it('an empty first tab will not move on: its inputs say "This field is mandatory" and the tab shows the count', async () => {
    setup();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Women Delivery Details (4)' })).toBeTruthy(),
    );
    expect(screen.getAllByText('This field is mandatory').length).toBeGreaterThanOrEqual(4);
    expect(
      screen.getByRole('tab', { name: 'Women Delivery Details (4)' }).props.accessibilityState
        .selected,
    ).toBe(true);
    expect(screen.queryByTestId(ID.back)).toBeNull();
  });

  it('moves Next, then Continue, then Save; Back appears from the second tab', async () => {
    setup();
    fillEverything();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() =>
      expect(
        screen.getByRole('tab', { name: 'Placenta & Membrane Delivery' }).props.accessibilityState
          .selected,
      ).toBe(true),
    );
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(screen.getByTestId(ID.back)).toBeTruthy();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy());
    fireEvent.press(screen.getByTestId(ID.back));
    expect(
      screen.getByRole('tab', { name: 'Placenta & Membrane Delivery' }).props.accessibilityState
        .selected,
    ).toBe(true);
  });
});

describe('DeliveryDetailsScreen: Save', () => {
  it("saves once with Android's stored values, then shows the success dialog (no toast, 2026-12-29); Continue goes back to the Timeline", async () => {
    const { navigation } = setup();
    fillEverything();
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByText('Delivery recorded successfully')).toBeTruthy());
    expect(screen.getByText('Patient details have been saved successfully.')).toBeTruthy();
    expect(saveDelivery).toHaveBeenCalledTimes(1);
    const [call] = saveDelivery.mock.calls[0]!;
    expect(call.input).toMatchObject({
      [F.DATE_OF_DELIVERY]: '01/06/2026',
      [F.TIME_OF_DELIVERY]: '12:00',
      [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
      [F.PLACENTA_STATUS]: 'Complete',
      [F.AMTSL]: ['None'],
      [F.BIRTH_TYPE]: V.LIVE_BIRTH,
      [F.BIRTH_WEIGHT]: '3000',
      [F.GESTATION]: 'Full-term',
    });
    expect(showToast).not.toHaveBeenCalled();
    expect(navigation.goBack).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Continue to Early Postpartum'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('Back to Dashboard goes Home', async () => {
    const first = setup();
    fillEverything();
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByText('Back to Dashboard')).toBeTruthy());
    fireEvent.press(screen.getByText('Back to Dashboard'));
    expect(first.navigation.popTo).toHaveBeenCalledWith('Home');
    expect(first.navigation.goBack).not.toHaveBeenCalled();
  });

  it('the dialog ✕ continues to the Timeline, like Continue', async () => {
    const { navigation } = setup();
    fillEverything();
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByTestId(`${ID.savedDialog}-close`)).toBeTruthy());
    fireEvent.press(screen.getByTestId(`${ID.savedDialog}-close`));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(navigation.popTo).not.toHaveBeenCalled();
  });

  it('leaving after the save does not ask again', async () => {
    const { navigation, leave } = setup();
    fillEverything();
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByText('Continue to Early Postpartum')).toBeTruthy());
    fireEvent.press(screen.getByText('Continue to Early Postpartum'));
    expect(navigation.goBack).toHaveBeenCalled();
    const event = leave();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('a last-tab error opens the tab it is on and writes nothing', async () => {
    setup();
    fillEverything();
    fireEvent.press(screen.getByTestId(`${field(F.SEX)}-Female`)); // already Female: choosing again keeps it
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    fireEvent.changeText(screen.getByTestId(field(F.BIRTH_WEIGHT)), '');
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Newborn Details (1)' })).toBeTruthy(),
    );
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('a failed save says "Not saved" and keeps what was typed', async () => {
    saveDelivery.mockReturnValueOnce({ kind: 'failed', error: new Error('disk') });
    const { navigation } = setup();
    fillEverything();
    await goThroughTabs();
    fireEvent.press(screen.getByTestId(ID.next));
    await waitFor(() => expect(screen.getByText('Not saved')).toBeTruthy());
    expect(navigation.goBack).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId(`${ID.saveFailedDialog}-confirm`));
    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    expect(screen.getByTestId(field(F.BIRTH_WEIGHT)).props.value).toBe('3000');
  });

  it('a visit that already has a delivery says so and leaves without writing', async () => {
    readDeliveryContext.mockReturnValue({
      activeLabourDiagnosed: null,
      deliveryExists: true,
      postpartumStarted: false,
    });
    const { navigation } = setup();
    await waitFor(() => expect(screen.getByText('Delivery already recorded')).toBeTruthy());
    fireEvent.press(screen.getByTestId(`${ID.alreadyRecordedDialog}-confirm`));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(saveDelivery).not.toHaveBeenCalled();
  });
});

describe('DeliveryDetailsScreen: leaving without saving (Android: "Are you sure you want to go back?")', () => {
  it('asks first, and stays if the nurse says Cancel', () => {
    const { navigation, leave } = setup();
    const event = leave();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(screen.getByText('Are you sure you want to go back?')).toBeTruthy();
    fireEvent.press(screen.getByTestId(`${ID.leaveDialog}-cancel`));
    expect(screen.queryByText('Are you sure you want to go back?')).toBeNull();
    expect(navigation.dispatch).not.toHaveBeenCalled();
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('Yes discards the form and carries on with the navigation that was stopped', () => {
    const { navigation, leave } = setup();
    leave();
    fireEvent.press(screen.getByTestId(`${ID.leaveDialog}-confirm`));
    expect(navigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
    expect(saveDelivery).not.toHaveBeenCalled();
  });

  it('the ✕ in the header leaves like Back does', () => {
    const { navigation } = setup();
    fireEvent.press(screen.getByTestId(ID.close));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('the ✕ is the navigator\'s back, so the leave guard asks first; Yes then leaves (native stack: goBack runs beforeRemove)', () => {
    const { navigation, leave } = setup();
    navigation.goBack.mockImplementation(() => leave());
    fireEvent.press(screen.getByTestId(ID.close));
    expect(screen.getByText('Are you sure you want to go back?')).toBeTruthy();
    expect(navigation.dispatch).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId(`${ID.leaveDialog}-confirm`));
    expect(navigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
    expect(saveDelivery).not.toHaveBeenCalled();
  });
});

describe("DeliveryDetailsScreen: the visit's cards", () => {
  it('holds them while the screen is open and lets them go when it closes', () => {
    const { unmount } = setup();
    expect(openDeliveryFormSession).toHaveBeenCalledWith('visit-1');
    expect(close).not.toHaveBeenCalled();
    unmount();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
