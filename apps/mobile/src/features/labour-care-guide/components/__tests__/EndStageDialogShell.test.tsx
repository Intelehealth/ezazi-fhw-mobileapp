import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Modal, StyleSheet } from 'react-native';
import * as RN from 'react-native';
import { STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';

import { colors } from '@/core/config/theme';

import {
  EndStage1ChoiceDialog,
  EndStage2Dialog,
  MotherDeathDialog,
  ReferHospitalDialog,
} from '../EndStageDialogs';
import { LABOUR_TEST_IDS } from '../../testIds';

const IDS = LABOUR_TEST_IDS.endStage;

/** Every End Stage dialog closes on its ✕ and on the device Back button, as Cancel does (UI_CONVENTIONS §6). */
describe('End Stage dialogs: ✕ and Back', () => {
  it.each([
    [
      'End Stage 1',
      IDS.stage1Dialog,
      (onCancel: () => void) => (
        <EndStage1ChoiceDialog visible onCancel={onCancel} onChoose={jest.fn()} />
      ),
    ],
    [
      'Refer',
      IDS.referDialog,
      (onCancel: () => void) => (
        <ReferHospitalDialog visible onCancel={onCancel} onDone={jest.fn()} />
      ),
    ],
    [
      'Mother Death',
      IDS.motherDeathDialog,
      (onCancel: () => void) => (
        <MotherDeathDialog visible onCancel={onCancel} onDone={jest.fn()} />
      ),
    ],
  ])('%s closes on ✕ and on Back', (_name, id, dialog) => {
    const onCancel = jest.fn();
    render(dialog(onCancel));

    fireEvent.press(screen.getByTestId(`${id}-close`));
    screen.UNSAFE_getByType(Modal).props.onRequestClose();

    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('carries the QA locators of its parts', () => {
    render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);

    expect(screen.getByTestId(IDS.stage1Dialog)).toBeTruthy();
    expect(screen.getByTestId(`${IDS.stage1Dialog}-cancel`)).toBeTruthy();
    expect(screen.getByTestId(`${IDS.stage1Dialog}-confirm`)).toBeTruthy();
    expect(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2))).toBeTruthy();
  });
});

/** Turned sideways a tall dialog must not run past the screen: the card is capped at the window height, and its body scrolls. */
describe('End Stage dialogs: a short window', () => {
  afterEach(() => jest.restoreAllMocks());

  it('caps the card at the window height and keeps No / Yes outside the scrolling body', () => {
    jest
      .spyOn(RN.Dimensions, 'get')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    jest
      .spyOn(RN, 'useWindowDimensions')
      .mockReturnValue({ width: 1340, height: 800, scale: 2, fontScale: 1 });
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);

    const card = screen.getByTestId(IDS.stage2Dialog);
    const { maxHeight } = StyleSheet.flatten(card.props.style);
    expect(typeof maxHeight).toBe('number');
    expect(maxHeight as number).toBeLessThanOrEqual(800);
    expect(screen.UNSAFE_getAllByType(RN.ScrollView).length).toBeGreaterThan(0);
    expect(screen.getByTestId(`${IDS.stage2Dialog}-confirm`)).toBeTruthy();
    expect(screen.getByTestId(`${IDS.stage2Dialog}-cancel`)).toBeTruthy();
  });
});

/** Figma 1:13619 / 1:11811, in dp on the 8.7" (600 wide, 0.75 dp per Figma unit) and the 11" (800 wide, 1 dp per unit) tablets. */
describe('End Stage dialogs: the tablet look', () => {
  afterEach(() => jest.restoreAllMocks());

  const at = (width: number) => {
    const dims = { width, height: 1000, scale: 2, fontScale: 1 };
    jest.spyOn(RN.Dimensions, 'get').mockReturnValue(dims);
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue(dims);
  };

  it.each([
    [600, 1],
    [800, 4 / 3],
  ])('draws the card, options and buttons at %i wide', (width, k) => {
    at(width);
    const u = 0.75 * k; // dp per Figma unit
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);

    const card = StyleSheet.flatten(screen.getByTestId(IDS.stage2Dialog).props.style);
    expect(card.maxWidth).toBeUndefined(); // a full-width bottom sheet (Figma 1:13856)
    expect(card.width).toBe('100%');
    expect(card.borderTopLeftRadius).toBe(Math.round(16 * u));
    expect(card.borderBottomLeftRadius).toBe(0);
    expect(StyleSheet.flatten(screen.UNSAFE_getByType(RN.Modal).props.children.props.style).justifyContent).toBe('flex-end');
    expect(card.paddingHorizontal).toBe(Math.round(24 * u));
    expect(card.gap).toBe(Math.round(24 * u));

    const death = StyleSheet.flatten(
      screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.MOTHER_DEATH)).props.style,
    );
    expect(death.minHeight).toBe(Math.round(80 * u));
    expect(death.borderRadius).toBe(Math.round(16 * u));
    expect(death.borderColor).toBe(colors.alertFigma);
    expect(death.flexBasis).toBe('100%');

    // Figma 1:11811 pairs the endings: Refer 286 + Self discharge 442, then C-Section 258 + HDU/ICU 470, in a 752 row.
    const widths = [STAGE2_OUTCOME.REFER_OTHER_HOSPITAL, STAGE2_OUTCOME.SELF_DISCHARGE, STAGE2_OUTCOME.SHIFT_TO_C_SECTION, STAGE2_OUTCOME.REFER_TO_ICU].map(
      (id) => StyleSheet.flatten(screen.getByTestId(IDS.stage2Option(id)).props.style).width,
    );
    expect(widths).toEqual([286, 442, 258, 470].map((w) => `${(w / 752) * 100}%`));

    const confirm = StyleSheet.flatten(screen.getByTestId(`${IDS.stage2Dialog}-confirm`).props.style);
    expect(confirm.height).toBe(Math.round(80 * u));
    expect(confirm.borderRadius).toBe(Math.round(16 * u));
  });

  it.each([
    [600, 1],
    [800, 4 / 3],
  ])('draws End Stage 1 (move card, caption, banner, red confirm) at %i wide', (width, k) => {
    at(width);
    const u = 0.75 * k;
    render(<EndStage1ChoiceDialog visible patientName="Shravani" onCancel={jest.fn()} onChoose={jest.fn()} />);
    // Nothing is picked on opening (Android, 2026-12-14); the picked look is drawn once the card is tapped.
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));

    const move = StyleSheet.flatten(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)).props.style);
    expect(move.minHeight).toBe(Math.round(105 * u));
    expect(move.borderRadius).toBe(Math.round(16 * u));
    expect(move.borderColor).toBe(colors.primary);
    expect(move.backgroundColor).toBe(colors.dialogOptionSelectedBg);

    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    const banner = StyleSheet.flatten(screen.getByTestId(IDS.stage1Banner).props.style);
    expect(banner.backgroundColor).toBe(colors.dialogMortalityBg);
    expect(banner.padding).toBe(Math.round(16 * u));
    expect(banner.borderRadius).toBe(Math.round(16 * u));
    const death = StyleSheet.flatten(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)).props.style);
    expect(death.backgroundColor).toBe(colors.dialogMortalityBg);
    expect(death.borderColor).toBe(colors.alertFigma);
    const confirm = StyleSheet.flatten(screen.getByTestId(`${IDS.stage1Dialog}-confirm`).props.style);
    expect(confirm.height).toBe(Math.round(80 * u));
  });
});
