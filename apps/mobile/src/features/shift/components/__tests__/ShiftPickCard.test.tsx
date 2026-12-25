import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { Text } from '@/core/ui/Text';
import { ShiftPickCard } from '../ShiftPickCard';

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

describe('ShiftPickCard', () => {
  it('takes its accessibility role from the prop', () => {
    const { rerender } = render(
      <ShiftPickCard name="Asha Thapa" checked={false} accessibilityRole="checkbox" testID="card" />,
    );
    expect(screen.getByTestId('card').props.accessibilityRole).toBe('checkbox');

    rerender(
      <ShiftPickCard name="Asha Thapa" checked={false} accessibilityRole="radio" testID="card" />,
    );
    expect(screen.getByTestId('card').props.accessibilityRole).toBe('radio');
  });

  it('draws only the name (and the initials) when there is no detail and no tag', () => {
    render(<ShiftPickCard name="Asha Thapa" checked={false} accessibilityRole="radio" />);

    expect(allTexts()).toEqual(['AT', 'Asha Thapa']);
    // An empty line still adds its gap and height, so count the Text elements too.
    expect(screen.UNSAFE_getAllByType(Text)).toHaveLength(2);
  });

  it('keeps the name, the detail and the tag on one line each', () => {
    render(
      <ShiftPickCard
        name="Asha Thapa"
        detail="Staff Nurse"
        tag="Maternity Unit"
        checked={false}
        accessibilityRole="radio"
      />,
    );

    expect(screen.getByText('Asha Thapa').props.numberOfLines).toBe(1);
    expect(screen.getByText('Staff Nurse').props.numberOfLines).toBe(1);
    expect(screen.getByText('Maternity Unit').props.numberOfLines).toBe(1);
  });

  it('draws the tick when checked, and no empty box', () => {
    render(<ShiftPickCard name="Asha Thapa" checked accessibilityRole="radio" />);

    expect(screen.getByTestId('pick-checkbox-checked')).toBeTruthy();
    expect(screen.queryByTestId('pick-checkbox-empty')).toBeNull();
  });

  it('draws the empty box when not checked, and no tick', () => {
    render(<ShiftPickCard name="Asha Thapa" checked={false} accessibilityRole="radio" />);

    expect(screen.getByTestId('pick-checkbox-empty')).toBeTruthy();
    expect(screen.queryByTestId('pick-checkbox-checked')).toBeNull();
  });
});
