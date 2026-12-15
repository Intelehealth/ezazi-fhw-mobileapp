import '@/core/i18n';
import { Keyboard, StyleSheet, useWindowDimensions } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/core/config/theme';

import { useDeliveryHeaderViewModel } from '../../stores/useDeliveryHeaderViewModel';
import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryAppBar } from '../DeliveryAppBar';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../stores/useDeliveryHeaderViewModel', () => ({ useDeliveryHeaderViewModel: jest.fn() }));

const STRIP = ['1. Stage 1', '2. Stage 2', '3. Delivery Outcome', '4. Very Early PP'];

const keyboard = () => {
  const handlers: Record<string, () => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: () => void) => {
    handlers[name] = handler;
    return { remove: jest.fn() };
  }) as never);
  return handlers;
};

/** The app bar the `deliveryAppBar` preset mounts (MOBILE_STACK §3.1): the patient, the shortcuts, the ✕ and the strip. */
describe('DeliveryAppBar', () => {
  beforeEach(() => {
    (useWindowDimensions as jest.Mock).mockReturnValue({ width: 800, height: 1280, scale: 2, fontScale: 1 });
    (useDeliveryHeaderViewModel as jest.Mock).mockReturnValue({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1' });
  });
  afterEach(() => jest.restoreAllMocks());

  it('reads the patient of its visit and closes through what the navigator gives it', () => {
    const onClose = jest.fn();
    render(<DeliveryAppBar visitUuid="visit-1" onClose={onClose} />);
    expect(useDeliveryHeaderViewModel).toHaveBeenCalledWith('visit-1');
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    fireEvent.press(screen.getByTestId(ID.close));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws the four-step strip inside its white block, Delivery Outcome active, when upright with the keyboard closed', () => {
    render(<DeliveryAppBar visitUuid="visit-1" onClose={jest.fn()} />);
    for (const label of STRIP) expect(screen.getByText(label)).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('3. Delivery Outcome').props.style)).toMatchObject({ color: colors.primaryTextFigma });
  });

  it('lets the strip give way while the keyboard is up, and brings it back after; the patient stays', () => {
    const handlers = keyboard();
    render(<DeliveryAppBar visitUuid="visit-1" onClose={jest.fn()} />);
    act(() => handlers.keyboardDidShow!());
    expect(screen.queryByText('1. Stage 1')).toBeNull();
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    act(() => handlers.keyboardDidHide!());
    expect(screen.getByText('1. Stage 1')).toBeTruthy();
  });

  it('lets the strip give way sideways', () => {
    (useWindowDimensions as jest.Mock).mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    render(<DeliveryAppBar visitUuid="visit-1" onClose={jest.fn()} />);
    expect(screen.queryByText('1. Stage 1')).toBeNull();
    expect(screen.getByText('View LCG')).toBeTruthy();
  });
});
