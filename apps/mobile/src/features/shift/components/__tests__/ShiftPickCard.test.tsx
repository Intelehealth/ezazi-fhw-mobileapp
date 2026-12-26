import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { colors, dimens } from '@/core/config/theme';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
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

  // Two people with the same name must not sound the same to a screen reader.
  it('reads out the name, the detail and the tag, joined by commas', () => {
    render(
      <ShiftPickCard
        name="Priya Jadhav"
        detail="ID-987653"
        tag="Stage 1"
        checked={false}
        accessibilityRole="checkbox"
        testID="card"
      />,
    );

    expect(screen.getByTestId('card').props.accessibilityLabel).toBe('Priya Jadhav, ID-987653, Stage 1');
  });

  it('reads out only the name when there is no detail and no tag', () => {
    render(<ShiftPickCard name="Priya Jadhav" checked={false} accessibilityRole="checkbox" testID="card" />);

    expect(screen.getByTestId('card').props.accessibilityLabel).toBe('Priya Jadhav');
  });

  // A type test: tsc fails here if a pickable card can leave out its role again.
  it('needs a role when it can be picked', () => {
    // @ts-expect-error a card with `checked` must say whether it is a checkbox or a radio.
    const element = <ShiftPickCard name="A" checked />;
    expect(element).toBeTruthy();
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

  it('with no checked it is a picture: no checkbox and no role', () => {
    const onToggle = jest.fn();
    render(
      // @ts-expect-error a picture card takes no onToggle; the test checks it still ignores one.
      <ShiftPickCard name="Asha Thapa" detail="Staff Nurse" onToggle={onToggle} testID="card" />,
    );

    expect(screen.queryByTestId('pick-checkbox-checked')).toBeNull();
    expect(screen.queryByTestId('pick-checkbox-empty')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);

    // Not a touchable at all: no press handler, no checked state, not one focusable element.
    const card = screen.getByTestId('card');
    expect(card.props.onPress).toBeUndefined();
    expect(card.props.accessibilityState).toBeUndefined();
    expect(card.props.accessible).not.toBe(true);
    fireEvent.press(card);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('plain: white with the outline, and the phone avatar and padding at 360 wide', () => {
    render(<ShiftPickCard name="Asha Thapa" checked={false} accessibilityRole="radio" testID="card" />);

    const style = StyleSheet.flatten(screen.getByTestId('card').props.style);
    expect(style.backgroundColor).toBe(colors.white);
    expect(style.borderColor).toBe(colors.shiftCardBorder);
    expect(style.borderWidth).toBe(dimens.shiftCardBorder.phone);
    expect(style.paddingHorizontal).toBe(dimens.shiftCardPadX.phone);
    expect(screen.UNSAFE_getByType(InitialsAvatar).props.size).toBe(dimens.shiftAvatar.phone);
  });

  it('filled: the chip fill and no outline', () => {
    render(<ShiftPickCard name="Asha Thapa" filled testID="card" />);

    const style = StyleSheet.flatten(screen.getByTestId('card').props.style);
    expect(style.backgroundColor).toBe(colors.shiftChipBg);
    expect(style.borderWidth).toBe(0);
  });

  // Figma draws the Confirm Handover nurse card's corners 16, not the list card's 20.
  it('filled: the nurse card corners at 360 wide', () => {
    render(<ShiftPickCard name="Asha Thapa" filled testID="card" />);

    expect(StyleSheet.flatten(screen.getByTestId('card').props.style).borderRadius).toBe(
      dimens.handoverNurseRadius.phone,
    );
  });
});
