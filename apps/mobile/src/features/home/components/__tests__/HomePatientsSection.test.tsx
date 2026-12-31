import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { dimens } from '@/core/config/theme';
import { HomePatientsSection, type HomePatient } from '../HomePatientsSection';

// The real window by default, so the tests that set no size see the jest window as before.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

const setWindow = (width: number, fontScale = 1) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale });

const PATIENTS: HomePatient[] = [
  { id: '1', name: 'Priya Jadhav' },
  { id: '2', name: 'Asha Patil' },
  { id: '3', name: 'Meena Rao' },
  { id: '4', name: 'Sita Devi' },
];

describe('HomePatientsSection', () => {
  it('draws nothing at all with no patients', () => {
    render(<HomePatientsSection patients={[]} />);

    expect(screen.toJSON()).toBeNull();
  });

  it('draws only the first three cards, in the order given', () => {
    render(<HomePatientsSection patients={PATIENTS} />);

    const cards = screen.getAllByTestId(/^home-patient-/);
    expect(cards.map((card) => card.props.testID)).toEqual([
      'home-patient-1',
      'home-patient-2',
      'home-patient-3',
    ]);
    expect(screen.queryByTestId('home-patient-4')).toBeNull();
  });

  it('calls onPatientPress with the pressed card id', () => {
    const onPatientPress = jest.fn();
    render(<HomePatientsSection patients={PATIENTS} onPatientPress={onPatientPress} />);

    fireEvent.press(screen.getByTestId('home-patient-2'));

    expect(onPatientPress).toHaveBeenCalledTimes(1);
    expect(onPatientPress).toHaveBeenCalledWith('2');
  });

  it('calls onViewAll when "View all" is pressed', () => {
    const onViewAll = jest.fn();
    render(<HomePatientsSection patients={PATIENTS} onViewAll={onViewAll} />);

    fireEvent.press(screen.getByTestId('home-view-all'));

    expect(onViewAll).toHaveBeenCalledTimes(1);
  });

  it('passes every field of a patient through to its card', () => {
    const full: HomePatient = {
      id: '1',
      name: 'Priya Jadhav',
      openmrsId: 'ID-987653',
      age: 28,
      bedNumber: '52',
      stage: 1,
      observation: { kind: 'dueNow' },
      ring: { value: 5, tone: 'due' },
    };
    render(<HomePatientsSection patients={[full]} />);

    const card = within(screen.getByTestId('home-patient-1'));
    expect(card.getByText('Priya Jadhav')).toBeTruthy();
    expect(card.getByText('ID-987653 · Age : 28')).toBeTruthy();
    expect(card.getByText('Bed No : 52')).toBeTruthy();
    expect(card.getByText('Stage 1')).toBeTruthy();
    expect(card.getByText('Observation due')).toBeTruthy();
    expect(card.getByText('DUE NOW')).toBeTruthy();
    expect(card.getByTestId('patient-card-ring')).toBeTruthy();
    expect(card.getByText('5')).toBeTruthy();
  });

  it('puts the phone section gap above each card on a 360 dp phone', () => {
    setWindow(360);
    render(<HomePatientsSection patients={PATIENTS} />);

    // The section's children are the header row, then one wrapper per card.
    const children = ((screen.toJSON() as ReactTestRendererJSON).children ?? []).filter(
      (child): child is ReactTestRendererJSON => typeof child !== 'string',
    );
    const wrappers = children.slice(1);
    expect(wrappers).toHaveLength(3);
    for (const wrapper of wrappers) {
      const style = StyleSheet.flatten(wrapper.props.style) as { marginTop?: number };
      expect(style.marginTop).toBe(dimens.homeSectionGap.phone);
    }
  });
});
