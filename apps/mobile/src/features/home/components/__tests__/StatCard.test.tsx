import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { StatCard, type StatCardVariant } from '../StatCard';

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

const LABEL = 'Patients in care';

function renderCard(overrides: Partial<React.ComponentProps<typeof StatCard>> = {}) {
  const props = {
    variant: 'care' as StatCardVariant,
    label: LABEL,
    value: 18,
    onPress: jest.fn(),
    testID: 'stat-card',
    ...overrides,
  };
  render(<StatCard {...props} />);
  return props;
}

/** Left margin of the nearest element above the chevron that sets one: its gap from the label. */
function chevronGap(): number | undefined {
  const chevron = screen
    .UNSAFE_getAllByType(AppIcon)
    .find((node) => node.props.name === 'chevronRightLine');
  let current = chevron?.parent ?? null;
  while (current) {
    const style = StyleSheet.flatten(current.props.style) as { marginLeft?: number } | undefined;
    if (style?.marginLeft !== undefined) return style.marginLeft;
    current = current.parent;
  }
  return undefined;
}

describe('StatCard', () => {
  it('draws the label and the number', () => {
    renderCard();

    expect(screen.getByText(LABEL)).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });

  it('calls onPress once when the card is tapped', () => {
    const { onPress } = renderCard();

    fireEvent.press(screen.getByTestId('stat-card'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports disabled when it has no handler', () => {
    renderCard({ onPress: undefined });

    expect(screen.getByTestId('stat-card').props.accessibilityState.disabled).toBe(true);
  });

  it.each([
    ['care' as StatCardVariant, colors.statCareBg],
    ['pending' as StatCardVariant, colors.statPendingBg],
    ['completed' as StatCardVariant, colors.statCompletedBg],
  ])('paints the %s card in its own tint', (variant, background) => {
    renderCard({ variant });

    const style = StyleSheet.flatten(screen.getByTestId('stat-card').props.style) as {
      backgroundColor?: string;
    };
    expect(style.backgroundColor).toBe(background);
  });

  it('draws the label in DM Sans Regular', () => {
    renderCard();

    const style = StyleSheet.flatten(screen.getByText(LABEL).props.style) as {
      fontFamily?: string;
    };
    expect(style.fontFamily).toBe('DMSans_400Regular');
  });

  it('keeps the label at 12 dp on a phone, even at the largest font setting', () => {
    setWindow(360, 2);
    renderCard();

    const label = screen.getByText(LABEL);
    const style = StyleSheet.flatten(label.props.style) as { fontSize?: number };
    expect(style.fontSize).toBe(12);
    expect(label.props.allowFontScaling).toBe(false);
    expect(label.props.maxFontSizeMultiplier).toBeUndefined();
  });

  it('lets the label grow with the font setting on a tablet, up to the 1.3× cap', () => {
    setWindow(800, 2);
    renderCard();

    const label = screen.getByText(LABEL);
    const style = StyleSheet.flatten(label.props.style) as { fontSize?: number };
    expect(style.fontSize).toBe(Math.round((15 * 800) / 600));
    expect(label.props.allowFontScaling).not.toBe(false);
    expect(label.props.maxFontSizeMultiplier).toBe(1.3);
  });

  it.each([
    ['care' as StatCardVariant, 'userHeart'],
    ['pending' as StatCardVariant, 'usersGroup'],
    ['completed' as StatCardVariant, 'userCheck'],
  ])('draws the %s card with its own icon', (variant, icon) => {
    renderCard({ variant });

    const icons = screen.UNSAFE_getAllByType(AppIcon).map((node) => node.props.name);
    expect(icons).toEqual([icon, 'chevronRightLine']);
  });

  it('draws the number in Lato Bold', () => {
    renderCard();

    const style = StyleSheet.flatten(screen.getByText('18').props.style) as {
      fontFamily?: string;
    };
    expect(style.fontFamily).toBe('Lato_700Bold');
  });

  it('uses the phone padding on a 360 dp phone', () => {
    setWindow(360);
    renderCard();

    const style = StyleSheet.flatten(screen.getByTestId('stat-card').props.style) as {
      padding?: number;
    };
    expect(style.padding).toBe(dimens.statCardPadding.phone);
  });

  it('keeps the tight phone gap before the chevron on a 360 dp phone', () => {
    setWindow(360);
    renderCard({ variant: 'completed', label: 'Completed Visit' });

    expect(chevronGap()).toBe(dimens.statCardChevronGap.phone);
  });
});
