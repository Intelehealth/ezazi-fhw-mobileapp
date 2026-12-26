import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { dimens } from '@/core/config/theme';
import { StatCardRow } from '../StatCardRow';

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

type RowStyle = { gap?: number; alignItems?: string; flex?: number };

/** The row is the root View; its three children are the cells. */
const rowNode = (): ReactTestRendererJSON => screen.toJSON() as ReactTestRendererJSON;
const cellNodes = (): ReactTestRendererJSON[] =>
  (rowNode().children ?? []).filter(
    (child): child is ReactTestRendererJSON => typeof child !== 'string',
  );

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

  it('uses the phone gap between the cards on a 360 dp phone', () => {
    setWindow(360);
    render(<StatCardRow patientsInCare={18} outcomePending={20} completedVisits={10} />);

    const style = StyleSheet.flatten(rowNode().props.style) as RowStyle;
    expect(style.gap).toBe(dimens.statCardGap.phone);
  });

  it('sets no alignItems on the row, so the cells stretch to one height', () => {
    render(<StatCardRow patientsInCare={18} outcomePending={20} completedVisits={10} />);

    const style = StyleSheet.flatten(rowNode().props.style) as RowStyle;
    expect(style.alignItems).toBeUndefined();
  });

  it('gives each cell flex 1, so each takes a third of the row', () => {
    render(<StatCardRow patientsInCare={18} outcomePending={20} completedVisits={10} />);

    const cells = cellNodes();
    expect(cells).toHaveLength(3);
    for (const cell of cells) {
      expect((StyleSheet.flatten(cell.props.style) as RowStyle).flex).toBe(1);
    }
  });
});
