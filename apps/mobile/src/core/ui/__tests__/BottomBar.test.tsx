import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { BottomBar, useBottomBarSpace, type BottomBarItem } from '../BottomBar';

// A 360 dp phone, so the assertions below read the `phone` tokens.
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

function renderBar(overrides: Partial<React.ComponentProps<typeof BottomBar>> = {}) {
  const props = {
    active: 'home' as BottomBarItem,
    onHome: jest.fn(),
    onPatients: jest.fn(),
    onAddPatient: jest.fn(),
    onAlerts: jest.fn(),
    onProfile: jest.fn(),
    ...overrides,
  };
  render(<BottomBar {...props} />);
  return props;
}

/** The node carrying this testID, read off the host tree. */
const nodeWithTestId = (testID: string): ReactTestRendererJSON => {
  let found: ReactTestRendererJSON | undefined;
  const walk = (node: ReactTestRendererJSON) => {
    if (node.props?.testID === testID) found = node;
    for (const child of node.children ?? []) if (typeof child !== 'string') walk(child);
  };
  walk(screen.toJSON() as ReactTestRendererJSON);
  if (!found) throw new Error(`no node with testID ${testID}`);
  return found;
};

/** The line under an item is its last child; `transparent` means it is not drawn. */
const lineColour = (item: BottomBarItem): unknown => {
  const children = (nodeWithTestId(`bottom-bar-${item}`).children ?? []).filter(
    (child): child is ReactTestRendererJSON => typeof child !== 'string',
  );
  const line = children[children.length - 1];
  return (StyleSheet.flatten(line.props.style) as { backgroundColor?: unknown }).backgroundColor;
};

/** The `disabled` prop the TouchableOpacity itself was given. */
const isTouchableDisabled = (testID: string): boolean => {
  const found = screen
    .UNSAFE_getAllByType(TouchableOpacity)
    .filter((node) => node.props.testID === testID);
  if (found.length !== 1) throw new Error(`expected one TouchableOpacity with testID ${testID}`);
  return found[0].props.disabled === true;
};

const labelColour = (label: string): unknown =>
  (StyleSheet.flatten(screen.getByText(label).props.style) as { color?: unknown }).color;

const setWindow = (width: number, height: number, fontScale = 1) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale,
  });

/** The one AppIcon drawn inside this item. */
const itemIcon = (item: BottomBarItem) =>
  screen.getByTestId(`bottom-bar-${item}`).findByType(AppIcon);

/** The AppIcon with this name, wherever it is in the bar. */
const iconNamed = (name: string) => {
  const found = screen.UNSAFE_getAllByType(AppIcon).filter((node) => node.props.name === name);
  if (found.length !== 1) throw new Error(`expected one AppIcon named ${name}`);
  return found[0];
};

const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;

const PHONE_OVERHANG =
  (dimens.bottomBarFab.phone + 2 * dimens.bottomBarFabBorder.phone) / 2 -
  dimens.bottomBarFabRise.phone;

describe('BottomBar', () => {
  it('draws the four items in order and the (+) button', () => {
    renderBar();

    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);

    expect(labels.slice(0, 4)).toEqual(['Home', 'Patients', 'Alerts', 'Profile']);
    expect(screen.getByLabelText('Add patient')).toBeTruthy();
  });

  it('lifts the (+) button above the bar, so Android does not draw the bar over it', () => {
    renderBar();

    const barStyle = StyleSheet.flatten(screen.getByTestId('bottom-bar').props.style) as {
      elevation?: number;
    };
    const fabStyle = StyleSheet.flatten(screen.getByTestId('bottom-bar-add-row').props.style) as {
      elevation?: number;
    };

    expect(fabStyle.elevation).toBeGreaterThan(barStyle.elevation as number);
  });

  it('draws the active item dark, with the line under it', () => {
    renderBar({ active: 'patients' });

    expect(screen.getByTestId('bottom-bar-patients').props.accessibilityState.selected).toBe(true);
    expect(labelColour('Patients')).toBe(colors.bottomBarActive);
    expect(lineColour('patients')).toBe(colors.primary);
  });

  it('draws an enabled inactive item grey, with no line', () => {
    renderBar({ active: 'patients' });

    expect(screen.getByTestId('bottom-bar-alerts').props.accessibilityState.selected).toBe(false);
    expect(labelColour('Alerts')).toBe(colors.bottomBarInactive);
    expect(lineColour('alerts')).toBe('transparent');
    expect(lineColour('home')).toBe('transparent');
    expect(lineColour('profile')).toBe('transparent');
  });

  it('calls an item handler once when it is pressed', () => {
    const { onAlerts } = renderBar();

    fireEvent.press(screen.getByTestId('bottom-bar-alerts'));

    expect(onAlerts).toHaveBeenCalledTimes(1);
  });

  it('calls onAddPatient once when the (+) button is pressed', () => {
    const { onAddPatient } = renderBar();

    fireEvent.press(screen.getByTestId('bottom-bar-add'));

    expect(onAddPatient).toHaveBeenCalledTimes(1);
  });

  it('greys out an inactive item with no handler and does not press it', () => {
    renderBar({ active: 'home', onAlerts: undefined });

    fireEvent.press(screen.getByTestId('bottom-bar-alerts'));

    expect(screen.getByTestId('bottom-bar-alerts').props.accessibilityState.disabled).toBe(true);
    expect(labelColour('Alerts')).toBe(colors.textDisabled);
    expect(isTouchableDisabled('bottom-bar-alerts')).toBe(true);
  });

  it('reports the (+) button disabled, and does nothing, with no handler', () => {
    renderBar({ onAddPatient: undefined });

    const add = screen.getByTestId('bottom-bar-add');
    fireEvent.press(add);

    expect(add.props.accessibilityState.disabled).toBe(true);
    expect(isTouchableDisabled('bottom-bar-add')).toBe(true);
  });

  it('calls only the pressed item handler', () => {
    const items: { item: BottomBarItem; handler: 'onHome' | 'onPatients' | 'onProfile' }[] = [
      { item: 'home', handler: 'onHome' },
      { item: 'patients', handler: 'onPatients' },
      { item: 'profile', handler: 'onProfile' },
    ];
    const all = ['onHome', 'onPatients', 'onAddPatient', 'onAlerts', 'onProfile'] as const;

    for (const { item, handler } of items) {
      const props = renderBar({ active: 'alerts' });

      fireEvent.press(screen.getByTestId(`bottom-bar-${item}`));

      for (const name of all) {
        expect(props[name]).toHaveBeenCalledTimes(name === handler ? 1 : 0);
      }
      screen.unmount();
    }
  });

  it('keeps the active item enabled and selected when no handler is given at all', () => {
    renderBar({
      active: 'home',
      onHome: undefined,
      onPatients: undefined,
      onAddPatient: undefined,
      onAlerts: undefined,
      onProfile: undefined,
    });

    const state = screen.getByTestId('bottom-bar-home').props.accessibilityState;

    expect(state.disabled).toBe(false);
    expect(state.selected).toBe(true);
  });

  it('tints the icons: active dark, enabled grey, no handler disabled', () => {
    renderBar({ active: 'home', onAlerts: undefined });

    expect(itemIcon('home').props.color).toBe(colors.bottomBarActive);
    expect(itemIcon('patients').props.color).toBe(colors.bottomBarInactive);
    expect(itemIcon('alerts').props.color).toBe(colors.textDisabled);
  });

  it('draws each item with its own icon', () => {
    renderBar();

    expect(itemIcon('home').props.name).toBe('house');
    expect(itemIcon('patients').props.name).toBe('usersGroup');
    expect(itemIcon('alerts').props.name).toBe('bell');
    expect(itemIcon('profile').props.name).toBe('userCircle');
  });

  it('draws the (+) button in the brand colour with a handler', () => {
    renderBar();

    expect(styleOf('bottom-bar-add').backgroundColor).toBe(colors.primary);
    expect(iconNamed('plusRounded').props.color).toBe(colors.bottomBarFabIcon);
  });

  it('draws the (+) button grey with a white plus without a handler', () => {
    renderBar({ onAddPatient: undefined });

    expect(styleOf('bottom-bar-add').backgroundColor).toBe(colors.disabledBg);
    expect(iconNamed('plusRounded').props.color).toBe(colors.white);
  });

  it('pads the frame top by the (+) overhang', () => {
    renderBar();

    expect(styleOf('bottom-bar-frame').paddingTop).toBe(PHONE_OVERHANG);
  });

  it('is 82 dp tall on a phone and scales the tablet height on a wide tablet', () => {
    renderBar();
    expect(styleOf('bottom-bar').minHeight).toBe(82);
    screen.unmount();

    setWindow(800, 1280);
    renderBar();
    expect(styleOf('bottom-bar').minHeight).toBe(Math.round((82.5 * 800) / 600));
    expect(styleOf('bottom-bar').minHeight).toBe(110);
  });

  // "Patients" at the cap is wider than its 63.6 dp slot; a second line would grow the bar.
  it('caps the label at 1.3 and keeps every label on one line at font scale 2', () => {
    setWindow(360, 640, 2);
    renderBar();

    for (const label of ['Home', 'Patients', 'Alerts', 'Profile']) {
      const text = screen.getByText(label);
      expect(text.props.maxFontSizeMultiplier).toBe(1.3);
      expect(text.props.numberOfLines).toBe(1);
      expect(text.props.adjustsFontSizeToFit).toBe(true);
    }
  });

  // React Native's shrink-to-fit draws text smaller even when it fits, so it is off at normal size.
  it('keeps the labels at full size at the normal font size', () => {
    renderBar();

    for (const label of ['Home', 'Patients', 'Alerts', 'Profile']) {
      expect(screen.getByText(label).props.adjustsFontSizeToFit).toBe(false);
    }
  });

  it('keeps the active item dark even when it has no handler', () => {
    renderBar({ active: 'home', onHome: undefined });

    const home = screen.getByTestId('bottom-bar-home');

    expect(home.props.accessibilityState.selected).toBe(true);
    expect(labelColour('Home')).toBe(colors.bottomBarActive);
    expect(lineColour('home')).toBe(colors.primary);
  });

  // Clear boxes: a tap on them must reach what is under them.
  it('lets taps through the bar frame and the (+) row', () => {
    renderBar();

    expect(screen.getByTestId('bottom-bar-frame').props.pointerEvents).toBe('box-none');
    expect(screen.getByTestId('bottom-bar-add-row').props.pointerEvents).toBe('box-none');
  });

  it('gives the (+) the button role', () => {
    renderBar();

    expect(screen.getByRole('button', { name: 'Add patient' })).toBeTruthy();
  });
});

describe('the bottom safe area', () => {
  // The global mock reports a zero bottom inset, which cannot show that the
  // inset is added at all: this is a phone with a system navigation bar.
  const BOTTOM_INSET = 24;

  const barHeight = dimens.bottomBarHeight.phone;
  const overhang =
    (dimens.bottomBarFab.phone + 2 * dimens.bottomBarFabBorder.phone) / 2 -
    dimens.bottomBarFabRise.phone;

  const Space: React.FC = () => <Text testID="space">{String(useBottomBarSpace())}</Text>;

  beforeEach(() => {
    jest
      .spyOn(SafeAreaContext, 'useSafeAreaInsets')
      .mockReturnValue({ top: 0, right: 0, bottom: BOTTOM_INSET, left: 0 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps useBottomBarSpace clear of the bar, the (+) overhang and the inset', () => {
    render(<Space />);

    const space = Number(screen.getByTestId('space').props.children);

    expect(space).toBe(barHeight + overhang + BOTTOM_INSET);
    expect(space).toBeGreaterThan(barHeight);
  });

  it('lifts the bar clear of the system navigation bar', () => {
    renderBar();

    const style = StyleSheet.flatten(screen.getByTestId('bottom-bar-frame').props.style) as {
      bottom?: number;
    };

    expect(style.bottom).toBe(BOTTOM_INSET);
  });
});
