import '@/core/i18n';
import { act, render, screen, within } from '@testing-library/react-native';
import { Keyboard, Modal, ScrollView, StyleSheet, TextInput } from 'react-native';
import * as RN from 'react-native';

import { EndStage2Dialog, MotherDeathDialog, ReferHospitalDialog } from '../EndStageDialogs';
import { LABOUR_TEST_IDS } from '../../testIds';

/**
 * DEV-1 (device test 2026-12-11, 8.7" tablet portrait): the End Stage sheets did not rise above the soft keyboard (a Modal's
 * window does not resize for it), so Doctor Name, Note and No / Yes sat behind the keys. The sheet now lifts itself by the
 * keyboard's height, its cap shrinks by it, the body scrolls and the buttons stay outside the scroll, above the keys.
 */

const IDS = LABOUR_TEST_IDS.endStage;
const KEYBOARD = 420;

type Handler = (event?: unknown) => void;
let handlers: Record<string, Handler[]>;

const at = (width: number, height: number, insets = { top: 24, bottom: 48, left: 0, right: 0 }) => {
  const dims = { width, height, scale: 2, fontScale: 1 };
  jest.spyOn(RN.Dimensions, 'get').mockReturnValue(dims);
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue(dims);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sac = require('react-native-safe-area-context');
  jest.spyOn(sac, 'useSafeAreaInsets').mockReturnValue(insets);
};

const show = (height = KEYBOARD) => act(() => handlers.keyboardDidShow?.forEach((h) => h({ endCoordinates: { height } })));
const hide = () => act(() => handlers.keyboardDidHide?.forEach((h) => h()));
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown> as Record<string, never>;
const backdrop = () => flat(screen.UNSAFE_getByType(Modal).props.children);

beforeEach(() => {
  handlers = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: Handler) => {
    (handlers[name] ??= []).push(handler);
    return { remove: () => (handlers[name] = (handlers[name] ?? []).filter((h) => h !== handler)) };
  }) as never);
});

afterEach(() => jest.restoreAllMocks());

describe.each([
  ['8.7" tablet portrait', 600, 1000],
  ['11" tablet portrait', 800, 1280],
])('End Stage sheets above the keyboard, %s', (_name, width, height) => {
  it.each([
    ['End Stage 2 (Other comment)', IDS.stage2Dialog, () => <EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />],
    ['Refer Section', IDS.referDialog, () => <ReferHospitalDialog visible onCancel={jest.fn()} onDone={jest.fn()} />],
    ['Maternal Mortality reason', IDS.motherDeathDialog, () => <MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />],
  ])('%s: keyboardDidShow lifts the sheet by the keyboard, shrinks its cap, keeps the buttons outside the scroll', (_n, id, dialog) => {
    at(width, height);
    render(dialog());
    const before = flat(screen.getByTestId(id));
    expect(backdrop().paddingBottom ?? 0).toBe(0);
    expect(before.paddingBottom).toBe(Math.round(24 * 0.75 * (width / 600)) + 48); // the taskbar inset under the buttons

    show();
    const card = flat(screen.getByTestId(id));
    expect(backdrop().paddingBottom).toBe(KEYBOARD); // the sheet sits on the keyboard
    expect(backdrop().justifyContent).toBe('flex-end');
    expect(card.maxHeight).toBe(before.maxHeight - KEYBOARD); // and fits between the status bar and the keys
    expect(card.paddingBottom).toBe(Math.round(24 * 0.75 * (width / 600))); // the keyboard covers the taskbar
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(flat(scroll).flexShrink).toBe(1); // the body scrolls in what is left
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(within(scroll).queryByTestId(`${id}-confirm`)).toBeNull();
    expect(within(scroll).queryByTestId(`${id}-cancel`)).toBeNull();
    expect(screen.getByTestId(`${id}-confirm`)).toBeTruthy();

    hide();
    expect(flat(screen.getByTestId(id)).maxHeight).toBe(before.maxHeight);
    expect(backdrop().paddingBottom ?? 0).toBe(0);
  });
});

describe('the focused box and the phone', () => {
  it('scrolls the focused box into view once the keyboard is up (Refer Section: Note)', () => {
    at(600, 1000);
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined);
    const focused = { measureLayout: jest.fn((_rel: unknown, ok: (x: number, y: number) => void) => ok(0, 300)) };
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(focused as never);
    render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);

    show();
    expect(focused.measureLayout).toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledWith({ y: 300 - 24, animated: true });
  });

  it('phone: the centred card rises by the keyboard too', () => {
    at(400, 800, { top: 24, bottom: 0, left: 0, right: 0 });
    render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
    const before = flat(screen.getByTestId(IDS.motherDeathDialog)).maxHeight;
    show(300);
    expect(backdrop().paddingBottom).toBe(300);
    expect(flat(screen.getByTestId(IDS.motherDeathDialog)).maxHeight).toBe(before - 300);
  });

  it('a closed dialog does not listen to the keyboard', () => {
    at(600, 1000);
    render(<ReferHospitalDialog visible={false} onCancel={jest.fn()} onDone={jest.fn()} />);
    expect(handlers.keyboardDidShow ?? []).toHaveLength(0);
  });
});
