import '@/core/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { ConfirmHandoverDialog } from '../ConfirmHandoverDialog';
import { AppIcon } from '@/core/ui/icons';

// A 360 × 640 dp phone, so the list height below is a fifth of 640.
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

const setup = (props: Partial<React.ComponentProps<typeof ConfirmHandoverDialog>> = {}) => {
  const handlers = { onGoBack: jest.fn(), onConfirm: jest.fn() };
  render(<ConfirmHandoverDialog visible nurse={NURSE} patients={PATIENTS} {...handlers} {...props} />);
  return handlers;
};

/** The nearest drawn element above `node`: the View that wraps a card. */
const hostParent = (node: ReactTestInstance): ReactTestInstance => {
  let current = node.parent;
  while (current && typeof current.type !== 'string') current = current.parent;
  return current!;
};

const marginTopOf = (node: ReactTestInstance) => StyleSheet.flatten(node.props.style)?.marginTop;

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

  // Measured at 1.3× text on a 360 × 640 phone: the rest of the dialog leaves the list 153 dp.
  it('caps the patient list at a fifth of the screen height', () => {
    setup();

    const style = StyleSheet.flatten(screen.getByTestId('handover-patients').props.style);
    expect(style.maxHeight).toBe(128);
  });

  it('greys out Confirm Handover when no confirm handler is given', () => {
    const { onGoBack } = setup({ onConfirm: undefined });

    const confirm = screen.getByRole('button', { name: 'Confirm Handover' });
    expect(confirm.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    fireEvent.press(screen.getByRole('button', { name: 'Go Back' }));
    expect(onGoBack).toHaveBeenCalledTimes(1);
  });

  it('renders no dialog content while hidden', () => {
    setup({ visible: false });

    expect(screen.queryByText('Confirm Patient Handover')).toBeNull();
    expect(screen.queryByTestId('handover-nurse')).toBeNull();
    expect(screen.queryByTestId('handover-patients')).toBeNull();
  });

  it('shows only the name for a patient with no stage and no ID', () => {
    setup({ patients: [{ id: '3', name: 'Rita Shah' }] });

    const card = within(screen.getByTestId('handover-patient-3'));
    const texts = card.UNSAFE_getAllByType(Text).map((node) => node.props.children);
    // The initials and the name, nothing else.
    expect(texts).toEqual(['RS', 'Rita Shah']);
  });

  it('spaces the patient cards: none above the first, the row gap above the next', () => {
    setup();

    expect(marginTopOf(hostParent(screen.getByTestId('handover-patient-1')))).toBeUndefined();
    expect(marginTopOf(hostParent(screen.getByTestId('handover-patient-2')))).toBe(
      dimens.shiftRowGap.phone,
    );
  });

  it('spaces the nurse card under its heading, and the patients heading and list by the section gap', () => {
    setup();

    expect(marginTopOf(hostParent(screen.getByTestId('handover-nurse')))).toBe(
      dimens.handoverHeadingGap.phone,
    );
    expect(marginTopOf(screen.getByText('Patients to be Transferred'))).toBe(
      dimens.handoverSectionGap.phone,
    );
    expect(marginTopOf(screen.getByTestId('handover-patients'))).toBe(dimens.handoverSectionGap.phone);
  });

  it('asks in the info tone: the purple refresh icon', () => {
    setup();

    const icon = screen.UNSAFE_getAllByType(AppIcon).find((node) => node.props.name === 'refresh');
    expect(icon?.props.color).toBe(colors.dialogInfoIcon);
  });
});
