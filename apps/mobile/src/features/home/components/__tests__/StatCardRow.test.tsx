import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { StatCardRow } from '../StatCardRow';

describe('StatCardRow', () => {
  it('draws the three cards in order, each with its own number', () => {
    render(<StatCardRow patientsInCare={18} outcomePending={20} completedVisits={10} />);

    // The label reads "<label>, <value>", so one list proves the order and
    // which number sits in which card.
    const cards = screen.getAllByRole('button').map((card) => card.props.accessibilityLabel);

    expect(cards).toEqual([
      'Patients in care, 18',
      'Outcome Pending, 20',
      'Completed Visit, 10',
    ]);
  });

  it('lets every card grow to the height of the tallest', () => {
    render(<StatCardRow patientsInCare={18} outcomePending={20} completedVisits={10} />);

    for (const testID of ['stat-card-care', 'stat-card-pending', 'stat-card-completed']) {
      const style = StyleSheet.flatten(screen.getByTestId(testID).props.style) as {
        flexGrow?: number;
      };
      expect(style.flexGrow).toBe(1);
    }
  });

  it('gives each card its own handler', () => {
    const onPatientsInCare = jest.fn();
    const onOutcomePending = jest.fn();
    const onCompletedVisits = jest.fn();

    render(
      <StatCardRow
        patientsInCare={18}
        outcomePending={20}
        completedVisits={10}
        onPatientsInCare={onPatientsInCare}
        onOutcomePending={onOutcomePending}
        onCompletedVisits={onCompletedVisits}
      />,
    );

    fireEvent.press(screen.getByTestId('stat-card-care'));
    expect(onPatientsInCare).toHaveBeenCalledTimes(1);
    expect(onOutcomePending).not.toHaveBeenCalled();
    expect(onCompletedVisits).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('stat-card-pending'));
    expect(onOutcomePending).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByTestId('stat-card-completed'));
    expect(onCompletedVisits).toHaveBeenCalledTimes(1);
  });
});
