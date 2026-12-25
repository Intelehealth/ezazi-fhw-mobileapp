import '@/core/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { colors } from '@/core/config/theme';
import { ConfirmHandoverDialog } from '../ConfirmHandoverDialog';

// A 360 × 640 dp phone, so the list height below is a quarter of 640.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

beforeEach(() => {
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width: 360,
    height: 640,
    scale: 2,
    fontScale: 1,
  });
});

const NURSE = { name: 'Asha Thapa', role: 'Staff Nurse', unit: 'Maternity Unit' };
const PATIENTS = [
  { id: '1', name: 'Priya Jadhav', openmrsId: 'ID-987653', stage: 1 },
  { id: '2', name: 'Maya Gurung', openmrsId: 'ID-987654', stage: 2 },
];

const setup = () => {
  const handlers = { onGoBack: jest.fn(), onConfirm: jest.fn() };
  render(<ConfirmHandoverDialog visible nurse={NURSE} patients={PATIENTS} {...handlers} />);
  return handlers;
};

describe('ConfirmHandoverDialog', () => {
  it('shows the title, both headings, the nurse and the patients', () => {
    setup();

    expect(screen.getByText('Confirm Patient Handover')).toBeTruthy();
    expect(
      screen.getByText(
        'Please review the selected patients and receiving Health Worker before confirming the handover.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Receiving Health Worker')).toBeTruthy();
    expect(screen.getByText('Patients to be Transferred')).toBeTruthy();
    expect(screen.getByText('Asha Thapa')).toBeTruthy();
    expect(screen.getByText('Staff Nurse')).toBeTruthy();
    expect(screen.getByText('Maternity Unit')).toBeTruthy();
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('Maya Gurung')).toBeTruthy();
    expect(screen.getByText('ID-987653')).toBeTruthy();
    expect(screen.getByText('Stage 2')).toBeTruthy();
  });

  it('draws the nurse card with no checkbox', () => {
    setup();

    const nurse = within(screen.getByTestId('handover-nurse'));
    expect(nurse.queryByTestId('pick-checkbox-checked')).toBeNull();
    expect(nurse.queryByTestId('pick-checkbox-empty')).toBeNull();
  });

  it('draws the patient cards with no checkbox too', () => {
    setup();

    const patient = within(screen.getByTestId('handover-patient-1'));
    expect(patient.queryByTestId('pick-checkbox-empty')).toBeNull();
    expect(patient.queryByTestId('pick-checkbox-checked')).toBeNull();
  });

  it('draws the nurse card filled: the chip fill and no outline', () => {
    setup();

    const style = StyleSheet.flatten(screen.getByTestId('handover-nurse').props.style);
    expect(style.backgroundColor).toBe(colors.shiftChipBg);
    expect(style.borderWidth).toBe(0);
  });

  it('Go Back and the ✕ go back, Confirm Handover confirms', () => {
    const { onGoBack, onConfirm } = setup();

    fireEvent.press(screen.getByRole('button', { name: 'Go Back' }));
    expect(onGoBack).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole('button', { name: 'Confirm Handover' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onGoBack).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onGoBack).toHaveBeenCalledTimes(2);
  });

  it('caps the patient list at a quarter of the screen height', () => {
    setup();

    const style = StyleSheet.flatten(screen.getByTestId('handover-patients').props.style);
    expect(style.maxHeight).toBe(160);
  });
});
