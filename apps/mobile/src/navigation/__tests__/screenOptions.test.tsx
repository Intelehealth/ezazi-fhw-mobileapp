import '@/core/i18n';
import type { NativeStackHeaderProps, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { useDeliveryHeaderViewModel } from '@/features/delivery-details/stores/useDeliveryHeaderViewModel';
import { usePatientHeaderViewModel } from '@/features/labour-care-guide/stores/usePatientHeaderViewModel';

import { deliveryAppBar, patientAppBar, patientCaptureAppBar } from '../screenOptions';

jest.mock('@/features/labour-care-guide/stores/usePatientHeaderViewModel', () => ({
  usePatientHeaderViewModel: jest.fn(),
}));
jest.mock('@/features/delivery-details/stores/useDeliveryHeaderViewModel', () => ({
  useDeliveryHeaderViewModel: jest.fn(),
}));

const PATIENT = { id: 'p1', name: 'Live Test Patient', ezId: 'EZ-DEV-0002', ageYears: 29, gravidaLabel: 'G-' };

const renderPreset = (preset: NativeStackNavigationOptions) => {
  const goBack = jest.fn();
  const props = {
    navigation: { goBack },
    route: { key: 'r1', name: 'CardCapture', params: { visitUuid: 'visit-1', encounterUuid: 'card-1' } },
  } as unknown as NativeStackHeaderProps;
  render(<>{preset.header?.(props)}</>);
  return goBack;
};

/** The labour presets mount the patient app bar for the route's visit (MOBILE_STACK §3.1). */
describe('patient app bar presets', () => {
  beforeEach(() => (usePatientHeaderViewModel as jest.Mock).mockReturnValue(PATIENT));

  it('shows the route visit\'s patient, with close on the Timeline preset', () => {
    const goBack = renderPreset(patientAppBar);

    expect(usePatientHeaderViewModel).toHaveBeenCalledWith('visit-1');
    expect(screen.getByText('Live Test Patient')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Close timeline' }));
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('puts back first on the capture preset', () => {
    const goBack = renderPreset(patientCaptureAppBar);

    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(goBack).toHaveBeenCalledTimes(1);
  });
});

/** Stage 3 Delivery Details: the same factory, its own look (Figma 1:10966), dark status-bar icons (MOBILE_STACK §3.1). */
describe('delivery app bar preset', () => {
  beforeEach(() =>
    (useDeliveryHeaderViewModel as jest.Mock).mockReturnValue({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1' }),
  );

  it('is a shown header with dark status-bar icons (the bar is white)', () => {
    expect(deliveryAppBar).toMatchObject({ headerShown: true, statusBarStyle: 'dark' });
  });

  it('shows the route visit\'s patient, the shortcuts and the strip; its ✕ is the navigator\'s back', () => {
    const goBack = renderPreset(deliveryAppBar);

    expect(useDeliveryHeaderViewModel).toHaveBeenCalledWith('visit-1');
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('EZ-10517 · 28 years · G1')).toBeTruthy();
    expect(screen.getByText('View LCG')).toBeTruthy();
    expect(screen.getByText('Postpartum Report')).toBeTruthy();
    expect(screen.getByText('3. Delivery Outcome')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Close delivery details' }));
    expect(goBack).toHaveBeenCalledTimes(1);
  });
});
