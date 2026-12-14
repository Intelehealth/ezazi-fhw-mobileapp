import '@/core/i18n';
import { render, screen, within } from '@testing-library/react-native';
import { Modal, ScrollView, StyleSheet, TextInput } from 'react-native';
import * as RN from 'react-native';

import { colors, dimens } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { ControlTextInput } from '@/core/ui/ControlTextInput';
import { AppIcon } from '@/core/ui/icons';

/**
 * 2026-12-11 QA fixes of the End Stage dialogs reach shared components only through opt-ins: the figmaModal variant of
 * ConfirmDialog, AppButton `figmaDialog`, ControlTextInput's explicit height / `paddingY`. Every other caller keeps its look.
 */

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown> as Record<string, never>;
const at = (width: number, height = 1280, fontScale = 1) => {
  const dims = { width, height, scale: 2, fontScale };
  jest.spyOn(RN.Dimensions, 'get').mockReturnValue(dims);
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue(dims);
};

afterEach(() => jest.restoreAllMocks());

const dialog = (variant: 'default' | 'figmaModal') => (
  <ConfirmDialog
    variant={variant}
    visible
    tone="warning"
    title="T"
    message="M"
    cancelLabel="Cancel"
    confirmLabel="Yes"
    onCancel={jest.fn()}
    onConfirm={jest.fn()}
    testID="d"
  />
);

describe('ConfirmDialog', () => {
  it('figmaModal (U-7): the card is capped at the window and the text scrolls, the buttons stay outside the scroll', () => {
    at(600, 1000, 2);
    render(dialog('figmaModal'));
    const card = flat(screen.getByTestId('d'));
    expect(card.maxHeight).toBeGreaterThan(0);
    expect(card.maxHeight).toBeLessThanOrEqual(1000);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(flat(scroll).flexShrink).toBe(1);
    expect(within(scroll).getByText('M')).toBeTruthy();
    expect(within(scroll).queryByTestId('d-confirm')).toBeNull();
  });

  it('figmaModal on the tablet: overlay 0.5, Figma warning colours, close X token', () => {
    at(800);
    render(dialog('figmaModal'));
    expect(flat(screen.UNSAFE_getByType(Modal).props.children).backgroundColor).toBe(colors.dialogOverlayFigma);
    const glyph = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(glyph.props.color).toBe(colors.dialogWarningIconFigma);
    expect(flat(glyph.parent!).backgroundColor).toBe(colors.dialogWarningBgFigma);
    expect(within(screen.getByTestId('d-close')).UNSAFE_getByType(AppIcon).props.color).toBe(colors.dialogCloseIconFigma);
  });

  it('figmaModal on the phone: the ✕ and the buttons are at least 48 dp', () => {
    at(400, 800);
    render(dialog('figmaModal'));
    const close = screen.getByTestId('d-close');
    expect(dimens.dialogCloseIcon + 2 * (close.props.hitSlop as number)).toBeGreaterThanOrEqual(48);
    expect(flat(screen.getByTestId('d-confirm')).height).toBeGreaterThanOrEqual(48);
    expect(flat(screen.getByTestId('d-cancel')).height).toBeGreaterThanOrEqual(48);
  });

  it.each([[400], [800]])('default variant at %i dp is unchanged: no scroll, no cap, the old overlay and colours', (width) => {
    at(width);
    render(dialog('default'));
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    expect(flat(screen.getByTestId('d')).maxHeight).toBeUndefined();
    expect(flat(screen.UNSAFE_getByType(Modal).props.children).backgroundColor).toBe(colors.dialogOverlay);
    const glyph = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(glyph.props.color).toBe(colors.dialogWarningIcon);
    expect(flat(glyph.parent!).backgroundColor).toBe(colors.dialogWarningBg);
    const close = screen.getByTestId('d-close');
    expect(close.props.hitSlop).toBe(12);
    expect(flat(close).position).toBeUndefined();
    expect(within(close).UNSAFE_getByType(AppIcon).props.color).toBe(colors.dialogCloseIcon);
  });
});

describe('AppButton figmaDialog', () => {
  it('large destructive on the tablet: the Figma red with the 2px inner border; without the opt-in: the old red, no border', () => {
    at(800);
    const { unmount } = render(<AppButton label="Go" onPress={jest.fn()} variant="destructive" size="large" figmaDialog testID="b" />);
    expect(flat(screen.getByTestId('b')).backgroundColor).toBe(colors.dialogDestructiveFigma);
    expect(flat(screen.getByTestId('b')).borderColor).toBe(colors.dialogDestructiveBorderFigma);
    expect(flat(screen.getByTestId('b')).borderWidth).toBeGreaterThan(0);
    unmount();
    render(<AppButton label="Go" onPress={jest.fn()} variant="destructive" size="large" testID="b" />);
    expect(flat(screen.getByTestId('b')).backgroundColor).toBe(colors.error);
    expect(flat(screen.getByTestId('b')).borderWidth).toBe(0);
  });

  it('large secondary: the Cancel label in Secondary text only with the opt-in', () => {
    at(800);
    const { unmount } = render(<AppButton label="Cancel" onPress={jest.fn()} variant="secondary" size="large" figmaDialog />);
    expect(flat(screen.getByText('Cancel')).color).toBe(colors.dialogCancelTextFigma);
    unmount();
    render(<AppButton label="Cancel" onPress={jest.fn()} variant="secondary" size="large" />);
    expect(flat(screen.getByText('Cancel')).color).toBe(colors.buttonSecondaryTextFigma);
  });

  it('compact on the phone: 48 dp with the opt-in, the old 40 without', () => {
    at(400, 800);
    const { unmount } = render(<AppButton label="Go" onPress={jest.fn()} size="compact" figmaDialog testID="b" />);
    expect(flat(screen.getByTestId('b')).height).toBe(dimens.minTouchTarget);
    unmount();
    render(<AppButton label="Go" onPress={jest.fn()} size="compact" testID="b" />);
    expect(flat(screen.getByTestId('b')).height).toBe(dimens.compactButtonHeight);
  });
});

describe('ControlTextInput multiline height', () => {
  it('without an explicit height: the 5-line minimum as before', () => {
    render(<ControlTextInput label="R" value="" onChangeText={jest.fn()} multiline />);
    const input = flat(screen.UNSAFE_getByType(TextInput));
    expect(input.minHeight).toBe(dimens.multilineInputMinHeight);
    expect(input.textAlignVertical).toBe('top');
  });

  it('with an explicit height and paddingY: the box takes the height, the text fills it from the top', () => {
    render(<ControlTextInput label="R" value="" onChangeText={jest.fn()} multiline minHeight={92} paddingY={9} />);
    const input = flat(screen.UNSAFE_getByType(TextInput));
    expect(input.minHeight).toBeUndefined();
    expect(input.alignSelf).toBe('stretch');
    expect(input.paddingVertical).toBe(9);
    expect(input.textAlignVertical).toBe('top');
  });
});
