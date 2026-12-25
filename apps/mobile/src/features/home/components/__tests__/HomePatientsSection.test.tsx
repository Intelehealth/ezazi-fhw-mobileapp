import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { HomePatientsSection, type HomePatient } from '../HomePatientsSection';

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
});
