import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { ShiftNurseRow } from '../ShiftNurseRow';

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

describe('ShiftNurseRow', () => {
  it('shows the name, the role and the unit', () => {
    render(
      <ShiftNurseRow name="Asha Thapa" role="Staff Nurse" unit="Maternity Unit" checked={false} />,
    );

    expect(screen.getByText('Asha Thapa')).toBeTruthy();
    expect(screen.getByText('Staff Nurse')).toBeTruthy();
    expect(screen.getByText('Maternity Unit')).toBeTruthy();
  });

  it('draws the role in the line under the name and the unit in the line under that', () => {
    render(
      <ShiftNurseRow name="Asha Thapa" role="Staff Nurse" unit="Maternity Unit" checked={false} />,
    );

    expect(allTexts()).toEqual(['AT', 'Asha Thapa', 'Staff Nurse', 'Maternity Unit']);
  });

  it('is a radio for a screen reader, and tells it whether it is picked', () => {
    const { rerender } = render(<ShiftNurseRow name="Asha Thapa" checked testID="row" />);
    expect(screen.getByTestId('row').props.accessibilityRole).toBe('radio');
    expect(screen.getByTestId('row').props.accessibilityState).toEqual({ checked: true });

    rerender(<ShiftNurseRow name="Asha Thapa" checked={false} testID="row" />);
    expect(screen.getByTestId('row').props.accessibilityState).toEqual({ checked: false });
  });

  it('calls onToggle once when pressed', () => {
    const onToggle = jest.fn();
    render(<ShiftNurseRow name="Asha Thapa" checked={false} onToggle={onToggle} />);

    fireEvent.press(screen.getByRole('radio', { name: 'Asha Thapa' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
