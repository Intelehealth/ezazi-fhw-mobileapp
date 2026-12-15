import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';

import { KeyboardSafeView } from '../KeyboardSafeView';

type Listener = (event: { endCoordinates: { screenY: number; height: number } }) => void;

const listeners: Record<string, Listener[]> = {};
let bottomInWindow = 1200;

beforeEach(() => {
  Object.keys(listeners).forEach((key) => delete listeners[key]);
  bottomInWindow = 1200;
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
  jest.spyOn(Keyboard, 'metrics').mockReturnValue(undefined);
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: Listener) => {
    (listeners[name] ??= []).push(listener);
    return { remove: jest.fn() };
  }) as unknown as typeof Keyboard.addListener);
  jest
    .spyOn(View.prototype as unknown as { measureInWindow: (cb: (...a: number[]) => void) => void }, 'measureInWindow')
    .mockImplementation(function (this: unknown, callback: (...a: number[]) => void) {
      callback(0, 200, 800, bottomInWindow - 200);
    });
});

afterEach(() => jest.restoreAllMocks());

/** The padding on the body wrapper: the nearest ancestor of the content whose style sets paddingBottom. */
const padding = () => {
  for (let node = screen.getByTestId('content').parent; node; node = node.parent) {
    const style = StyleSheet.flatten(node.props?.style) as { paddingBottom?: number } | undefined;
    if (style && style.paddingBottom !== undefined) return style.paddingBottom;
  }
  throw new Error('no padded wrapper');
};

const show = (screenY: number) =>
  act(() => listeners.keyboardDidShow?.forEach((listener) => listener({ endCoordinates: { screenY, height: 400 } })));

function setup() {
  render(
    <KeyboardSafeView>
      <Text testID="content">form</Text>
    </KeyboardSafeView>,
  );
}

describe('KeyboardSafeView', () => {
  it('adds no padding while the keyboard is hidden', () => {
    setup();
    expect(padding()).toBe(0);
  });

  it('pads by how far the body bottom sits below the keyboard top', () => {
    setup();
    show(900);
    expect(padding()).toBe(300);
  });

  it('keeps the padding when the app bar above shrinks (the body bottom does not move)', () => {
    setup();
    show(900);
    // The app bar loses its strip: the body starts higher and is taller, but its bottom edge is unchanged.
    bottomInWindow = 1200;
    act(() => listeners.keyboardDidShow?.forEach((listener) => listener({ endCoordinates: { screenY: 900, height: 400 } })));
    expect(padding()).toBe(300);
  });

  it('drops the padding when the keyboard hides', () => {
    setup();
    show(900);
    act(() => listeners.keyboardDidHide?.forEach((listener) => listener({ endCoordinates: { screenY: 1280, height: 0 } })));
    expect(padding()).toBe(0);
  });

  it('starts padded when it mounts with the keyboard already open', () => {
    (Keyboard.isVisible as jest.Mock).mockReturnValue(true);
    (Keyboard.metrics as jest.Mock).mockReturnValue({ screenX: 0, screenY: 1000, width: 800, height: 280 });
    setup();
    show(1000);
    expect(padding()).toBe(200);
  });
});
