import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { ShiftPatientRow } from '../ShiftPatientRow';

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

/** Every text string drawn, depth first. */
const allTexts = (): string[] => {
  const out: string[] = [];
  const walk = (node: ReactTestRendererJSON | ReactTestRendererJSON[] | null) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    for (const child of node.children ?? []) {
      if (typeof child === 'string') out.push(child);
      else walk(child);
    }
  };
  walk(screen.toJSON());
  return out;
};

describe('ShiftPatientRow', () => {
  it('shows the name, the ID and the stage', () => {
    render(<ShiftPatientRow name="Priya Jadhav" openmrsId="ID-987653" stage={1} checked={false} />);

    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('ID-987653')).toBeTruthy();
    expect(screen.getByText('Stage 1')).toBeTruthy();
  });

  it('draws only the name (and the initials) when there is no ID and no stage', () => {
    render(<ShiftPatientRow name="Priya Jadhav" checked={false} />);

    expect(allTexts()).toEqual(['PJ', 'Priya Jadhav']);
  });

  it('tells a screen reader whether it is picked', () => {
    const { rerender } = render(<ShiftPatientRow name="Priya Jadhav" checked testID="row" />);
    expect(screen.getByTestId('row').props.accessibilityState).toEqual({ checked: true });

    rerender(<ShiftPatientRow name="Priya Jadhav" checked={false} testID="row" />);
    expect(screen.getByTestId('row').props.accessibilityState).toEqual({ checked: false });
  });

  it('draws the tick when checked, and no empty box', () => {
    render(<ShiftPatientRow name="Priya Jadhav" checked />);

    expect(screen.getByTestId('pick-checkbox-checked')).toBeTruthy();
    expect(screen.queryByTestId('pick-checkbox-empty')).toBeNull();
  });

  it('draws the empty box when not checked, and no tick', () => {
    render(<ShiftPatientRow name="Priya Jadhav" checked={false} />);

    expect(screen.getByTestId('pick-checkbox-empty')).toBeTruthy();
    expect(screen.queryByTestId('pick-checkbox-checked')).toBeNull();
  });

  it('calls onToggle once when pressed', () => {
    const onToggle = jest.fn();
    render(<ShiftPatientRow name="Priya Jadhav" checked={false} onToggle={onToggle} />);

    fireEvent.press(screen.getByRole('checkbox', { name: 'Priya Jadhav' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('keeps the name and the ID on one line each', () => {
    render(<ShiftPatientRow name="Priya Jadhav" openmrsId="ID-987653" checked={false} />);

    expect(screen.getByText('Priya Jadhav').props.numberOfLines).toBe(1);
    expect(screen.getByText('ID-987653').props.numberOfLines).toBe(1);
  });
});
