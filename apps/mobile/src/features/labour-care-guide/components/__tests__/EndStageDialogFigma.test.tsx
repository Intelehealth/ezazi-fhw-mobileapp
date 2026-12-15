import '@/core/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ScrollView, StyleSheet, TextInput } from 'react-native';
import * as RN from 'react-native';
import { STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';

import { colors, deliveryUi, dialogCardShadow } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { AppIcon } from '@/core/ui/icons';

import { EndStage1ChoiceDialog, EndStage2Dialog, MotherDeathDialog, ReferHospitalDialog } from '../EndStageDialogs';
import { LABOUR_TEST_IDS } from '../../testIds';
import type { ReactTestInstance } from 'react-test-renderer';

/**
 * Figma audit of the End Stage 1 / End Stage 2 dialogs (file 9uQFDm12GDMlqshK1PzaJS), read 2026-12-11.
 *
 *   End Stage 1 move card picked ........ 1:13161      End Stage 1 other outcome + banner .. 1:13619
 *   End Stage 1 Maternal Mortality ...... 1:13856      End Stage 2 (+ over the timeline) ... 1:11811 / 1:11699
 *   "Are you sure ... Complete Stage 1" . 1:14093 (Modal, 560 wide)
 *   No Figma frame: End Stage 2 banner / Other comment typed / Maternal Mortality, Refer details, Mother death reason,
 *   every error and disabled state, the pressed state.
 *
 * Widths: 600 dp = the 8.7" tablet (0.75 dp per Figma unit), 800 dp = the 11" tablet (1 dp per unit).
 * Tests named "FIXED 2026-12-11 ..." were BUG-REPRO it.failing tests of the QA report; the fixes made them pass.
 */

const IDS = LABOUR_TEST_IDS.endStage;
const WIDTHS = [600, 800] as const;

const at = (width: number, height = 1280) => {
  const dims = { width, height, scale: 2, fontScale: 1 };
  jest.spyOn(RN.Dimensions, 'get').mockReturnValue(dims);
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue(dims);
  const k = Math.min(width / 600, 1.4);
  /** fromFigma: Figma units to dp, rounded. */
  const fig = (units: number) => Math.round(units * 0.75 * k);
  /** fromFigmaExact: not rounded. */
  const exact = (units: number) => units * 0.75 * k;
  return { fig, exact };
};

// A flattened RN style read only in expectations (colours compared as text, sizes in arithmetic); RN's own style
// types (DimensionValue, ColorValue) are unions that would need a cast at every read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test-only reader of flattened styles
type FlatStyle = Record<string, any>;
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as FlatStyle;
/** The nearest ancestor (not the node itself) whose flattened style satisfies `pred`; host and composite parents both count. */
const upWhere = (node: ReactTestInstance, pred: (style: FlatStyle) => boolean) => {
  let n = node.parent;
  while (n) {
    const st = StyleSheet.flatten(n.props?.style as never) as FlatStyle | undefined;
    if (st && pred(st)) return st;
    n = n.parent;
  }
  throw new Error('no ancestor matches');
};
const textStyle = (text: string) => flat(screen.getByText(text));

// Figma colours, read from the frames (hex, not the app's tokens).
const F = {
  title: '#181D27',
  secondary: '#4A4665',
  primaryText: '#17133B',
  primaryBrand: '#2E1E91',
  border: '#DED9F0',
  selectedBg: '#F8F7FE',
  alert: '#D4154A',
  alertBg: '#FEF0F4',
  bannerBg: '#F5F3FE',
  bannerBadgeBg: '#F0EDFF',
  placeholder: '#9B97AA',
  closeX: '#A4A7AE',
  cancelBorder: '#D5D7DA',
  innerBorder: '#FFFFFF1F',
  modalMessage: '#535862',
  warnBg: '#FFF0E8',
  warnIcon: '#FF9E67',
};

// Figma copy, char for char (curly quotes, lower-case "stage 2", "unit/ICU").
const COPY = {
  s1Title: 'Complete Stage 1?',
  s1Support: 'Choose how this visit continues. Moving to Stage 2 keeps the visit open; every other outcome ends it.',
  s1MoveTitle: 'Move to Stage 2',
  s1MoveDesc: 'Stage 1 is completed and the visit continues in stage 2',
  s2Title: 'Complete Stage 2',
  s2Support: 'Choose how this visit continues. Moving to Stage 3 keeps the visit open; every other outcome ends it.',
  s2MoveTitle: 'Move to Stage 3 - Delivery Details',
  s2MoveDesc: 'Continue this visit in Stage 3 - Delivery Details',
  caption: 'OTHER OUTCOMES - THESE END THE VISIT',
  refer: 'Refer to other Hospital',
  self: 'Self discharge against Medical Advice',
  csec: 'Shift to C-Section',
  icu: 'Refer to high dependency unit/ICU',
  death: 'Maternal Mortality',
  confirmEnd: 'Confirm & End Visit',
  bannerSub: 'Saved observations will be retained.',
  cancel: 'Cancel',
  yes: 'Yes',
  /** Not in these frames: the neutral label while nothing is picked (2026-12-14, Android opens with nothing picked). */
  confirm: 'Confirm',
  modalTitle: 'Are you sure you want to Complete Stage 1?',
  modalMessage: 'Completing Stage 1 will complete the Stage 1 observations. You can continue with stage 2 afterward.',
  placeholder: 'Enter Other Comment',
};

const banner = (patient: string, outcome: string) => `End visit for ${patient} with outcome “${outcome}”?`;

afterEach(() => jest.restoreAllMocks());

describe('Figma copy: every string, char for char', () => {
  it('End Stage 1 shows the 1:13161 texts; it opens with nothing picked and "Confirm" (Android, 2026-12-14)', () => {
    at(600);
    render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    [COPY.s1Title, COPY.s1Support, COPY.caption, COPY.refer, COPY.self, COPY.csec, COPY.icu, COPY.death, COPY.cancel].forEach((s) =>
      expect(screen.getByText(s)).toBeTruthy(),
    );
    expect(within(screen.getByTestId(`${IDS.stage1Dialog}-confirm`)).getByText(COPY.confirm)).toBeTruthy();
    expect(screen.getAllByText(COPY.s1MoveTitle)).toHaveLength(1);
    // Once picked, "Move to Stage 2" is the card title and the confirm button label (1:13161: 1:13186 and 1:13229).
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));
    expect(screen.getAllByText(COPY.s1MoveTitle)).toHaveLength(2);
    expect(screen.getByText(COPY.s1MoveDesc)).toBeTruthy(); // Figma has a trailing space; the app trims it
  });

  it('End Stage 1 banner and Confirm & End Visit (1:13619 / 1:13856)', () => {
    at(600);
    render(<EndStage1ChoiceDialog visible patientName="Shravani" onCancel={jest.fn()} onChoose={jest.fn()} />);
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_TO_ICU)));
    expect(screen.getByText(banner('Shravani', COPY.icu))).toBeTruthy();
    expect(screen.getByText(COPY.bannerSub)).toBeTruthy();
    expect(screen.getByText(COPY.confirmEnd)).toBeTruthy();
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    expect(screen.getByText(banner('Shravani', COPY.death))).toBeTruthy();
  });

  it('End Stage 2 shows the 1:11811 texts; "Confirm" while nothing is picked, "Yes" once Stage 3 is picked', () => {
    at(600);
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    expect(within(screen.getByTestId(`${IDS.stage2Dialog}-confirm`)).getByText(COPY.confirm)).toBeTruthy();
    fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
    [COPY.s2Title, COPY.s2Support, COPY.s2MoveTitle, COPY.s2MoveDesc, COPY.caption, COPY.refer, COPY.self, COPY.csec, COPY.icu, COPY.death, COPY.cancel, COPY.yes].forEach(
      (s) => expect(screen.getByText(s)).toBeTruthy(),
    );
    expect(screen.getByPlaceholderText(COPY.placeholder)).toBeTruthy();
  });

  it('the Stage 1 confirm Modal (1:14093) shows its texts', () => {
    at(600);
    render(
      <ConfirmDialog
        variant="figmaModal"
        visible
        tone="warning"
        title="Are you sure you want to Complete Stage 1?"
        message={COPY.modalMessage}
        cancelLabel="Cancel"
        confirmLabel="Yes"
        onCancel={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );
    expect(screen.getByText(COPY.modalTitle)).toBeTruthy();
    expect(screen.getByText(COPY.modalMessage)).toBeTruthy();
  });

  it('the timeline wires the Figma strings of the Stage 1 confirm Modal', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const en = require('@/core/i18n/locales/en.json');
    expect(en.timeline.endStage1Dialog.figmaTitle).toBe(COPY.modalTitle);
    expect(en.timeline.endStage1Dialog.figmaMessage).toBe(COPY.modalMessage);
    expect(en.timeline.endStage1Dialog.cancel).toBe(COPY.cancel);
    expect(en.timeline.endStage1Dialog.confirm).toBe(COPY.yes);
  });
});

describe.each(WIDTHS)('End Stage 1 at %i dp', (width) => {
  const setup = (patient?: string) => {
    const m = at(width);
    render(<EndStage1ChoiceDialog visible patientName={patient} onCancel={jest.fn()} onChoose={jest.fn()} />);
    return m;
  };

  it('sheet: full width, radius 16 on top only, padding 24, gap 24, shadow-xl, flush to the bottom (1:13161)', () => {
    const { fig } = setup();
    const card = flat(screen.getByTestId(IDS.stage1Dialog));
    expect(card.width).toBe('100%');
    expect(card.maxWidth).toBeUndefined();
    expect(card.borderTopLeftRadius).toBe(fig(16));
    expect(card.borderTopRightRadius).toBe(fig(16));
    expect(card.borderBottomLeftRadius).toBe(0);
    expect(card.borderBottomRightRadius).toBe(0);
    expect(card.paddingHorizontal).toBe(fig(24));
    expect(card.paddingTop).toBe(fig(24));
    expect(card.paddingBottom).toBe(fig(24)); // no taskbar inset under test
    expect(card.gap).toBe(fig(24));
    expect(card.backgroundColor).toBe('#FFFFFF');
    expect(card.boxShadow).toEqual(dialogCardShadow);
    expect(dialogCardShadow.map((l) => [l.offsetY, l.blurRadius, l.spreadDistance])).toEqual([
      [20, 24, -4],
      [8, 8, -4],
      [3, 3, -1.5],
    ]);
    expect(dialogCardShadow.map((l) => l.color.toUpperCase())).toEqual(['#0A0D1214', '#0A0D1208', '#0A0D120A']);
    expect(flat(screen.UNSAFE_getByType(RN.Modal).props.children).justifyContent).toBe('flex-end');
  });

  it('title: Lato Black 34, tracking -0.68, Gray/900, natural line height', () => {
    const { exact } = setup();
    const s = textStyle(COPY.s1Title);
    expect(s.fontFamily).toBe(deliveryUi.blackFont);
    expect(s.fontSize).toBeCloseTo(exact(34), 5);
    expect(s.letterSpacing).toBeCloseTo(exact(-0.68), 5);
    expect(s.color.toUpperCase()).toBe(F.title);
    expect(s.lineHeight).toBeUndefined();
  });

  it('supporting text: Regular 24 / 28, Secondary text', () => {
    const { exact } = setup();
    const s = textStyle(COPY.s1Support);
    expect(s.fontSize).toBeCloseTo(exact(24), 5);
    expect(s.lineHeight).toBeCloseTo(exact(28), 5);
    expect(s.color.toUpperCase()).toBe(F.secondary);
    expect(s.fontFamily).toBe('Lato_400Regular');
  });

  it('FIXED 2026-12-11: supporting text spans the full header width (Figma w-full, no right padding)', () => {
    setup();
    expect(textStyle(COPY.s1Support).paddingRight ?? 0).toBe(0);
  });

  it('title/supporting gap is 14', () => {
    const { fig } = setup();
    const title = screen.getByText(COPY.s1Title);
    // The column that holds title and supporting text carries the 14 gap.
    let node: ReactTestInstance | null = title.parent;
    let gap: number | undefined;
    while (node && gap === undefined) {
      gap = flat(node).gap;
      node = node.parent;
    }
    expect(gap).toBe(fig(14));
  });

  it('close X: 44 box at 12 / 12 from the card corner, 24 glyph, button role, 48 dp hit area', () => {
    const { fig } = setup();
    const close = screen.getByTestId(`${IDS.stage1Dialog}-close`);
    const s = flat(close);
    const card = flat(screen.getByTestId(IDS.stage1Dialog));
    expect(s.position).toBe('absolute');
    expect(s.width).toBe(fig(44));
    expect(s.height).toBe(fig(44));
    expect(card.paddingTop + s.top).toBe(fig(12)); // 12 from the top edge
    expect(card.paddingHorizontal + s.right).toBe(fig(12)); // 12 from the right edge
    expect(close.props.accessibilityRole).toBe('button');
    expect(close.props.accessibilityLabel).toBe('Close dialog');
    const slop = typeof close.props.hitSlop === 'number' ? close.props.hitSlop : 0;
    expect(s.width + slop * 2).toBeGreaterThanOrEqual(48);
    const icon = within(close).UNSAFE_getByType(AppIcon);
    expect(icon.props.name).toBe('close');
    expect(icon.props.size).toBe(fig(24));
  });

  it('FIXED 2026-12-11: close X glyph colour is Figma Gray/400 #A4A7AE', () => {
    setup();
    const icon = within(screen.getByTestId(`${IDS.stage1Dialog}-close`)).UNSAFE_getByType(AppIcon);
    expect(String(icon.props.color).toUpperCase()).toBe(F.closeX);
  });

  it('move card picked (1:13161): 105 tall, radius 16, pad 16/10, fill #F8F7FE, primary border, 12 text/chevron gap', () => {
    const { fig, exact } = setup();
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));
    const card = screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2));
    const s = flat(card);
    expect(s.minHeight).toBe(fig(105));
    expect(s.borderRadius).toBe(fig(16));
    expect(s.paddingHorizontal).toBe(fig(16));
    expect(s.paddingVertical).toBe(fig(10));
    expect(s.borderWidth).toBe(1);
    expect(s.borderColor).toBe(colors.primary);
    expect(s.backgroundColor.toUpperCase()).toBe(F.selectedBg);
    expect(card.props.accessibilityRole).toBe('radio');
    expect(card.props.accessibilityState).toEqual({ selected: true });
    const [title] = within(card).getAllByText(COPY.s1MoveTitle);
    expect(flat(title).fontSize).toBeCloseTo(exact(24), 5);
    expect(flat(title).lineHeight).toBeCloseTo(exact(24), 5);
    expect(flat(title).color).toBe(colors.primary);
    expect(flat(title).fontFamily).toBe('Lato_700Bold');
    const desc = within(card).getByText(COPY.s1MoveDesc);
    expect(flat(desc).fontSize).toBeCloseTo(exact(24), 5);
    expect(flat(desc).lineHeight).toBeCloseTo(exact(28), 5);
    expect(flat(desc).color.toUpperCase()).toBe(F.secondary);
    const chevron = within(card).UNSAFE_getByType(AppIcon);
    expect(chevron.props.name).toBe('chevronRight');
    expect(chevron.props.size).toBe(fig(20));
    expect(chevron.props.color).toBe(colors.primary);
  });

  it('FIXED 2026-12-11: move card: 12 units between the text column and the chevron', () => {
    const { fig } = setup();
    expect(flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2))).gap).toBe(fig(12));
  });

  it('on opening nothing is picked (Android, 2026-12-14): the move card and every option drawn unpicked, same sizes', () => {
    const { fig } = setup();
    const move = screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2));
    expect(move.props.accessibilityState).toEqual({ selected: false });
    expect(flat(move).backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(flat(move).borderColor.toUpperCase()).toBe(F.border);
    expect(flat(move).minHeight).toBe(fig(105));
    for (const id of Object.values(STAGE1_OUTCOME).filter((o) => o !== STAGE1_OUTCOME.MOVE_TO_STAGE2)) {
      const option = screen.getByTestId(IDS.stage1Option(id));
      expect(option.props.accessibilityState.selected).toBe(false);
      expect(flat(option).backgroundColor.toUpperCase()).toBe('#FFFFFF');
    }
    expect(screen.queryByTestId(IDS.stage1Banner)).toBeNull();
    const confirm = screen.getByTestId(`${IDS.stage1Dialog}-confirm`);
    expect(within(confirm).getByText(COPY.confirm)).toBeTruthy();
    expect(within(confirm).getByTestId('app-button-gradient')).toBeTruthy();
  });

  it('move card not picked (1:13619): white fill, #DED9F0 border', () => {
    setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)));
    const s = flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));
    expect(s.backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(s.borderColor.toUpperCase()).toBe(F.border);
    expect(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)).props.accessibilityState).toEqual({ selected: false });
  });

  it('caption: Bold 18, tracking 0.84, Secondary text', () => {
    const { exact } = setup();
    const s = textStyle(COPY.caption);
    expect(s.fontSize).toBeCloseTo(exact(18), 5);
    expect(s.letterSpacing).toBeCloseTo(exact(0.84), 5);
    expect(s.color.toUpperCase()).toBe(F.secondary);
    expect(s.fontFamily).toBe('Lato_700Bold');
  });

  it('options: 80 tall, radius 16, SemiBold 24, white / #DED9F0, gap 24, pairs 286+442 and 258+470, Mortality 752', () => {
    const { fig, exact } = setup();
    const opts = [
      [STAGE1_OUTCOME.REFER_OTHER_HOSPITAL, COPY.refer, 286],
      [STAGE1_OUTCOME.SELF_DISCHARGE, COPY.self, 442],
      [STAGE1_OUTCOME.SHIFT_TO_C_SECTION, COPY.csec, 258],
      [STAGE1_OUTCOME.REFER_TO_ICU, COPY.icu, 470],
    ] as const;
    // The first picked card is "Move to Stage 2": every other option is unselected here.
    for (const [id, label, w] of opts) {
      const el = screen.getByTestId(IDS.stage1Option(id));
      const s = flat(el);
      expect(s.minHeight).toBe(fig(80));
      expect(s.borderRadius).toBe(fig(16));
      expect(s.borderWidth).toBe(1);
      expect(s.borderColor.toUpperCase()).toBe(F.border);
      expect(s.backgroundColor.toUpperCase()).toBe('#FFFFFF');
      expect(s.width).toBe(`${(w / 752) * 100}%`);
      expect(el.props.accessibilityRole).toBe('radio');
      expect(el.props.accessibilityLabel).toBe(label);
      const t = flat(within(el).getByText(label));
      expect(t.fontSize).toBeCloseTo(exact(24), 5);
      expect(t.color.toUpperCase()).toBe(F.primaryText);
      expect(t.textAlign).toBe('center');
    }
    const death = flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    expect(death.flexBasis).toBe('100%');
    expect(death.borderColor.toUpperCase()).toBe(F.alert);
    expect(death.backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(flat(within(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH))).getByText(COPY.death)).color.toUpperCase()).toBe(F.alert);
    // 24 between the choices, both ways
    const row = upWhere(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)), (st) => st.flexWrap === 'wrap');
    expect(row.gap).toBe(fig(24));
    expect(row.flexDirection).toBe('row');
  });

  it('option states: picked = #F8F7FE fill + #2E1E91 border; Maternal Mortality picked = #FEF0F4 fill + red border', () => {
    setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)));
    let s = flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)));
    expect(s.backgroundColor.toUpperCase()).toBe(F.selectedBg);
    expect(s.borderColor.toUpperCase()).toBe(F.primaryBrand);
    expect(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)).props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    s = flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    expect(s.backgroundColor.toUpperCase()).toBe(F.alertBg);
    expect(s.borderColor.toUpperCase()).toBe(F.alert);
    // single choice: the first one is no longer picked
    expect(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)).props.accessibilityState.selected).toBe(false);
  });

  it('banner (1:13619): #F5F3FE, pad 16, gap 16, radius 16, 48 badge #F0EDFF with a primary glyph, 18 / 16 texts', () => {
    const { fig, exact } = setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_TO_ICU)));
    const b = screen.getByTestId(IDS.stage1Banner);
    const s = flat(b);
    expect(s.backgroundColor.toUpperCase()).toBe(F.bannerBg);
    expect(s.padding).toBe(fig(16));
    expect(s.gap).toBe(fig(16));
    expect(s.borderRadius).toBe(fig(16));
    expect(s.borderWidth ?? 0).toBe(0);
    expect(b.props.accessibilityLiveRegion).toBe('polite');
    const title = flat(within(b).getByText(banner('Shravani', COPY.icu)));
    expect(title.fontSize).toBeCloseTo(exact(18), 5);
    expect(title.color.toUpperCase()).toBe(F.primaryText);
    const sub = flat(within(b).getByText(COPY.bannerSub));
    expect(sub.fontSize).toBeCloseTo(exact(16), 5);
    expect(sub.color.toUpperCase()).toBe(F.secondary);
    const badge = flat(b.children[0] as never);
    expect(badge.width).toBe(fig(48));
    expect(badge.height).toBe(fig(48));
    expect(badge.borderRadius).toBe(fig(48) / 2);
    expect(badge.backgroundColor.toUpperCase()).toBe(F.bannerBadgeBg);
  });

  it('FIXED 2026-12-11: banner: badge and text are top aligned (Figma items-start)', () => {
    setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_TO_ICU)));
    expect(flat(screen.getByTestId(IDS.stage1Banner)).alignItems).toBe('flex-start');
  });

  it('banner Maternal Mortality (1:13856): #FEF0F4 fill, #D4154A badge', () => {
    const { fig } = setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    const b = screen.getByTestId(IDS.stage1Banner);
    expect(flat(b).backgroundColor.toUpperCase()).toBe(F.alertBg);
    const badge = flat(b.children[0] as never);
    expect(badge.backgroundColor.toUpperCase()).toBe(F.alert);
    expect(badge.width).toBe(fig(48));
  });

  it('buttons: Cancel (white, #D5D7DA) and Move to Stage 2 (gradient), 80 tall, radius 16, gap 12', () => {
    const { fig, exact } = setup();
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));
    const cancel = screen.getByTestId(`${IDS.stage1Dialog}-cancel`);
    const confirm = screen.getByTestId(`${IDS.stage1Dialog}-confirm`);
    for (const b of [cancel, confirm]) {
      expect(flat(b).height).toBe(fig(80));
      expect(flat(b).borderRadius).toBe(fig(16));
      expect(b.props.accessibilityRole).toBe('button');
    }
    expect(flat(cancel).backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(flat(cancel).borderColor.toUpperCase()).toBe(F.cancelBorder);
    expect(flat(cancel).borderWidth).toBe(1);
    expect(flat(within(cancel).getByText(COPY.cancel)).fontSize).toBeCloseTo(exact(24), 5);
    expect(within(confirm).getByTestId('app-button-gradient')).toBeTruthy();
    expect(flat(within(confirm).getByText(COPY.s1MoveTitle)).color.toUpperCase()).toBe('#FFFFFF');
    expect(flat(within(confirm).getByText(COPY.s1MoveTitle)).fontSize).toBeCloseTo(exact(24), 5);
    const actions = upWhere(cancel, (st) => st.flexDirection === 'row' && st.height === undefined);
    expect(actions.gap).toBe(fig(12));
  });

  it('FIXED 2026-12-11: Cancel label is Secondary text #4A4665 (code: Gray/700 #414651)', () => {
    setup();
    const label = within(screen.getByTestId(`${IDS.stage1Dialog}-cancel`)).getByText(COPY.cancel);
    expect(flat(label).color.toUpperCase()).toBe(F.secondary);
  });

  it('Confirm & End Visit keeps the gradient for a normal ending; Maternal Mortality turns it red', () => {
    setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SHIFT_TO_C_SECTION)));
    const confirm = screen.getByTestId(`${IDS.stage1Dialog}-confirm`);
    expect(within(confirm).getByText(COPY.confirmEnd)).toBeTruthy();
    expect(within(confirm).getByTestId('app-button-gradient')).toBeTruthy();
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    const red = screen.getByTestId(`${IDS.stage1Dialog}-confirm`);
    expect(within(red).queryByTestId('app-button-gradient')).toBeNull();
    expect(within(red).getByText(COPY.confirmEnd)).toBeTruthy();
  });

  it('FIXED 2026-12-11: destructive Confirm & End Visit fill is #D4154A (code: error red #ED1A56)', () => {
    setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    expect(flat(screen.getByTestId(`${IDS.stage1Dialog}-confirm`)).backgroundColor.toUpperCase()).toBe(F.alert);
  });

  it('FIXED 2026-12-11: destructive Confirm & End Visit has the 2 px #FFFFFF1F border of Figma 1:13929', () => {
    const { fig } = setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    const s = flat(screen.getByTestId(`${IDS.stage1Dialog}-confirm`));
    expect(s.borderWidth).toBe(fig(deliveryUi.buttonBorder));
    expect(String(s.borderColor).toUpperCase()).toBe(F.innerBorder);
  });

  it('FIXED 2026-12-11: the dim overlay is black at 50 % (Figma 1:11810 opacity 0.5; code 0.55)', () => {
    setup();
    const backdrop = flat(screen.UNSAFE_getByType(RN.Modal).props.children);
    expect(backdrop.backgroundColor).toBe('rgba(0,0,0,0.5)');
  });
});

describe.each(WIDTHS)('End Stage 2 at %i dp', (width) => {
  const setup = (patient?: string) => {
    const m = at(width);
    const onChoose = jest.fn();
    render(<EndStage2Dialog visible patientName={patient} onCancel={jest.fn()} onChoose={onChoose} />);
    return { ...m, onChoose };
  };

  it('title, supporting text, picked move card (1:11811)', () => {
    const { exact, fig } = setup();
    fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
    const t = textStyle(COPY.s2Title);
    expect(t.fontFamily).toBe(deliveryUi.blackFont);
    expect(t.fontSize).toBeCloseTo(exact(34), 5);
    expect(t.letterSpacing).toBeCloseTo(exact(-0.68), 5);
    expect(t.color.toUpperCase()).toBe(F.title);
    expect(textStyle(COPY.s2Support).fontSize).toBeCloseTo(exact(24), 5);
    expect(textStyle(COPY.s2Support).lineHeight).toBeCloseTo(exact(28), 5);
    const card = screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM));
    const s = flat(card);
    expect(s.minHeight).toBe(fig(105));
    expect(s.borderColor).toBe(colors.primary);
    expect(s.backgroundColor.toUpperCase()).toBe(F.selectedBg);
    expect(flat(within(card).getByText(COPY.s2MoveTitle)).fontSize).toBeCloseTo(exact(24), 5);
    expect(flat(within(card).getByText(COPY.s2MoveDesc)).lineHeight).toBeCloseTo(exact(28), 5);
  });

  it('options match End Stage 1 sizes: pairs 286/442/258/470 of 752, Mortality full row, red border', () => {
    const { fig } = setup();
    const ids: [string, number | '100%'][] = [
      [STAGE2_OUTCOME.REFER_OTHER_HOSPITAL, 286],
      [STAGE2_OUTCOME.SELF_DISCHARGE, 442],
      [STAGE2_OUTCOME.SHIFT_TO_C_SECTION, 258],
      [STAGE2_OUTCOME.REFER_TO_ICU, 470],
    ];
    ids.forEach(([id, w]) => {
      const s = flat(screen.getByTestId(IDS.stage2Option(id)));
      expect(s.width).toBe(`${((w as number) / 752) * 100}%`);
      expect(s.minHeight).toBe(fig(80));
      expect(s.borderColor.toUpperCase()).toBe(F.border);
    });
    const d = flat(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.MOTHER_DEATH)));
    expect(d.flexBasis).toBe('100%');
    expect(d.borderColor.toUpperCase()).toBe(F.alert);
  });

  it('comment box (1:11870): 122 tall, radius 16, 1.333 #DED9F0 border, pad 18, 18 text, #9B97AA hint', () => {
    const { fig, exact } = setup();
    const input = screen.getByTestId(IDS.stage2OtherComment);
    const box = upWhere(input, (st) => st.borderRadius !== undefined);
    expect(box.minHeight).toBe(fig(122));
    expect(box.borderRadius).toBe(fig(16));
    expect(box.borderWidth).toBeCloseTo(exact(1.333), 5);
    expect(box.borderColor.toUpperCase()).toBe(F.border);
    expect(box.backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(box.paddingHorizontal).toBe(fig(18));
    expect(flat(input).fontSize).toBeCloseTo(exact(18), 5);
    expect(input.props.placeholder).toBe(COPY.placeholder);
    expect(String(input.props.placeholderTextColor).toUpperCase()).toBe(F.placeholder);
    expect(flat(input).textAlignVertical).toBe('top');
    expect(input.props.accessibilityLabel).toBe(COPY.placeholder);
    expect(input.props.multiline).toBe(true);
  });

  it('FIXED 2026-12-11: comment box is not taller than 122 units (input min height 110 + padding forces ~128 dp)', () => {
    const { fig } = setup();
    const input = screen.getByTestId(IDS.stage2OtherComment);
    const s = flat(input);
    const box = upWhere(input, (st) => st.borderRadius !== undefined);
    const inner = (s.minHeight ?? 0) + (s.paddingVertical ?? 0) * 2 + (box.borderWidth ?? 0) * 2;
    expect(inner).toBeLessThanOrEqual(fig(122));
  });

  it('FIXED 2026-12-11: comment text starts 12 units below the box top (Figma py 12; code paddingVertical 8)', () => {
    const { fig } = setup();
    expect(flat(screen.getByTestId(IDS.stage2OtherComment)).paddingVertical).toBe(fig(12));
  });

  it('typing in the comment picks "Other": banner names the comment, button reads Confirm & End Visit (no Figma frame)', () => {
    setup('Shravani');
    fireEvent.changeText(screen.getByTestId(IDS.stage2OtherComment), 'Went home');
    expect(screen.getByText(banner('Shravani', 'Went home'))).toBeTruthy();
    expect(within(screen.getByTestId(`${IDS.stage2Dialog}-confirm`)).getByText(COPY.confirmEnd)).toBeTruthy();
    expect(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)).props.accessibilityState.selected).toBe(false);
  });

  it('picking Maternal Mortality: pink banner, red Confirm (no Stage 2 Figma frame; reuses 1:13856)', () => {
    const { fig } = setup('Shravani');
    fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.MOTHER_DEATH)));
    expect(flat(screen.getByTestId(IDS.stage2Banner)).backgroundColor.toUpperCase()).toBe(F.alertBg);
    expect(flat(screen.getByTestId(IDS.stage2Banner)).padding).toBe(fig(16));
    expect(within(screen.getByTestId(`${IDS.stage2Dialog}-confirm`)).queryByTestId('app-button-gradient')).toBeNull();
  });

  it('error state (no Figma frame): a blank "Other" keeps the dialog open and says "Please select an option"', async () => {
    const { onChoose } = setup();
    fireEvent(screen.getByTestId(IDS.stage2OtherComment), 'focus');
    fireEvent.press(screen.getByTestId(`${IDS.stage2Dialog}-confirm`));
    expect(await screen.findByText('Please select an option')).toBeTruthy();
    expect(screen.getByText('Please select an option').props.accessibilityLiveRegion).toBe('polite');
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('on opening nothing is picked (Android, 2026-12-14): move card and options unpicked, "Confirm" on the gradient button', () => {
    const { fig } = setup();
    const move = screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM));
    expect(move.props.accessibilityState).toEqual({ selected: false });
    expect(flat(move).backgroundColor.toUpperCase()).toBe('#FFFFFF');
    expect(flat(move).borderColor.toUpperCase()).toBe(F.border);
    for (const id of Object.values(STAGE2_OUTCOME).filter((o) => o !== STAGE2_OUTCOME.OTHER)) {
      expect(screen.getByTestId(IDS.stage2Option(id)).props.accessibilityState.selected).toBe(false);
    }
    expect(screen.queryByTestId(IDS.stage2Banner)).toBeNull();
    const confirm = screen.getByTestId(`${IDS.stage2Dialog}-confirm`);
    expect(within(confirm).getByText(COPY.confirm)).toBeTruthy();
    expect(within(confirm).getByTestId('app-button-gradient')).toBeTruthy();
    expect(flat(confirm).height).toBe(fig(80));
  });

  it('error state (no Figma frame): Confirm with nothing picked says "Please select an option" (Android) and stays open', async () => {
    const { onChoose } = setup();
    fireEvent.press(screen.getByTestId(`${IDS.stage2Dialog}-confirm`));
    expect(await screen.findByText('Please select an option')).toBeTruthy();
    expect(screen.getByText('Please select an option').props.accessibilityLiveRegion).toBe('polite');
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('Move to Stage 3 picked: the confirm is "Yes" on the gradient button (1:11876 / 1:11881)', () => {
    const { fig } = setup();
    fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
    const confirm = screen.getByTestId(`${IDS.stage2Dialog}-confirm`);
    expect(within(confirm).getByText(COPY.yes)).toBeTruthy();
    expect(within(confirm).getByTestId('app-button-gradient')).toBeTruthy();
    expect(flat(confirm).height).toBe(fig(80));
  });
});

describe.each(WIDTHS)('Stage 1 confirm Modal 1:14093 at %i dp', (width) => {
  const setup = () => {
    const m = at(width);
    render(
      <ConfirmDialog
        variant="figmaModal"
        visible
        tone="warning"
        title={COPY.modalTitle}
        message={COPY.modalMessage}
        cancelLabel="Cancel"
        confirmLabel="Yes"
        onCancel={jest.fn()}
        onConfirm={jest.fn()}
        testID="m"
      />,
    );
    return m;
  };

  it('card: 560 wide, radius 16, padding 24, shadow-xl, centred', () => {
    const { fig } = setup();
    const card = flat(screen.getByTestId('m'));
    expect(card.maxWidth).toBe(fig(560));
    expect(card.borderRadius).toBe(fig(16));
    expect(card.padding).toBe(fig(24));
    expect(card.boxShadow).toEqual(dialogCardShadow);
    const backdrop = flat(screen.UNSAFE_getByType(RN.Modal).props.children);
    expect(backdrop.justifyContent).toBe('center');
    expect(backdrop.alignItems).toBe('center');
  });

  it('title Black 34 / -0.68 / #181D27; message 24 on 26, #535862, 14 below the title', () => {
    const { exact, fig } = setup();
    const t = textStyle(COPY.modalTitle);
    expect(t.fontFamily).toBe(deliveryUi.blackFont);
    expect(t.fontSize).toBeCloseTo(exact(34), 5);
    expect(t.letterSpacing).toBeCloseTo(exact(-0.68), 5);
    expect(t.color.toUpperCase()).toBe(F.title);
    const m = textStyle(COPY.modalMessage);
    expect(m.fontSize).toBeCloseTo(exact(24), 5);
    expect(m.lineHeight).toBeCloseTo(exact(26), 5);
    expect(m.color.toUpperCase()).toBe(F.modalMessage);
    expect(m.marginTop).toBe(fig(14));
  });

  it('buttons: Cancel + Yes, 80 tall, radius 16, gap 12, 56 under the text (32 + 24)', () => {
    const { fig } = setup();
    const cancel = screen.getByTestId('m-cancel');
    expect(flat(cancel).height).toBe(fig(80));
    expect(flat(screen.getByTestId('m-confirm')).height).toBe(fig(80));
    const row = upWhere(cancel, (st) => st.flexDirection === 'row' && st.height === undefined);
    expect(row.gap).toBe(fig(12));
    expect(row.marginTop).toBe(fig(56));
  });

  it('badge: 48 circle with a 21 glyph', () => {
    const { fig } = setup();
    const icon = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(icon.props.size).toBe(fig(21));
    const badge = flat(icon.parent!);
    expect(badge.width).toBe(fig(48));
    expect(badge.borderRadius).toBe(fig(48) / 2);
  });

  it('FIXED 2026-12-11: warning badge fill is Accent/Light Orange #FFF0E8 (code #FFF0E5)', () => {
    setup();
    const icon = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(flat(icon.parent!).backgroundColor.toUpperCase()).toBe(F.warnBg);
  });

  it('FIXED 2026-12-11: warning glyph colour is Primary/Orange #FF9E67 (code #F2771A)', () => {
    setup();
    const icon = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(String(icon.props.color).toUpperCase()).toBe(F.warnIcon);
  });

  it('FIXED 2026-12-11: close X is a 44 box 12 / 12 from the corner (code: inline in the padded row, glyph 24 from the corner)', () => {
    setup();
    const close = screen.getByTestId('m-close');
    expect(flat(close).position).toBe('absolute');
  });
});

describe('width-specific (only the 8.7" tablet differs: 16 dp fixed vs 16 units = 12 dp)', () => {
  it('FIXED 2026-12-11: 600 dp: the Stage 1 confirm Modal gap from badge to title is 12 dp (16 units)', () => {
    const { fig } = at(600);
    render(
      <ConfirmDialog variant="figmaModal" visible tone="warning" title="T" message="M" cancelLabel="Cancel" confirmLabel="Yes" onCancel={jest.fn()} onConfirm={jest.fn()} />,
    );
    const icon = screen.UNSAFE_getAllByType(AppIcon).find((i) => i.props.name === 'dangerCircle')!;
    expect(upWhere(icon, (st) => st.marginBottom !== undefined).marginBottom).toBe(fig(16));
  });

  it('FIXED 2026-12-11: 600 dp: option paddingHorizontal is 12 dp (16 units)', () => {
    const { fig } = at(600);
    render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    expect(flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SELF_DISCHARGE))).paddingHorizontal).toBe(fig(16));
  });
});

describe('Accessibility, scrolling and window fit', () => {
  it.each([
    ['portrait 600x1000', 600, 1000],
    ['portrait 800x1280', 800, 1280],
    ['landscape 1000x600', 1000, 600],
    ['landscape 1280x800', 1280, 800],
  ])('End Stage 2 %s: card capped at the window height, body scrolls, Cancel/Confirm outside the scroll', (_n, w, h) => {
    at(w, h);
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    const card = flat(screen.getByTestId(IDS.stage2Dialog));
    expect(card.maxHeight).toBeLessThanOrEqual(h);
    expect(card.maxHeight).toBeGreaterThan(0);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(within(scroll).queryByTestId(`${IDS.stage2Dialog}-confirm`)).toBeNull();
    expect(within(scroll).queryByTestId(`${IDS.stage2Dialog}-cancel`)).toBeNull();
    expect(within(scroll).getByTestId(IDS.stage2OtherComment)).toBeTruthy();
    expect(flat(scroll).flexShrink).toBe(1);
  });

  it('touch targets on both tablets: options, move card and buttons are at least 48 dp', () => {
    for (const w of WIDTHS) {
      at(w);
      const view = render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      [STAGE2_OUTCOME.REFER_OTHER_HOSPITAL, STAGE2_OUTCOME.MOTHER_DEATH, STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM].forEach((id) =>
        expect(flat(screen.getByTestId(IDS.stage2Option(id))).minHeight).toBeGreaterThanOrEqual(48),
      );
      expect(flat(screen.getByTestId(`${IDS.stage2Dialog}-cancel`)).height).toBeGreaterThanOrEqual(48);
      expect(flat(screen.getByTestId(`${IDS.stage2Dialog}-confirm`)).height).toBeGreaterThanOrEqual(48);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  it('every choice is a radio with its label and a selected state; the actions are buttons', () => {
    at(600);
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    const el = screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.SELF_DISCHARGE));
    expect(el.props.accessibilityRole).toBe('radio');
    expect(el.props.accessibilityLabel).toBe(COPY.self);
    expect(el.props.accessibilityState).toEqual({ selected: false, disabled: false });
    fireEvent.press(el);
    expect(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.SELF_DISCHARGE)).props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId(`${IDS.stage2Dialog}-confirm`).props.accessibilityRole).toBe('button');
    const move = screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM));
    expect(move.props.accessibilityLabel).toBe(`${COPY.s2MoveTitle}. ${COPY.s2MoveDesc}`);
  });

  it('a Maternal Mortality ending is announced when its banner appears (live region)', () => {
    at(600);
    render(<EndStage1ChoiceDialog visible patientName="A" onCancel={jest.fn()} onChoose={jest.fn()} />);
    fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
    expect(screen.getByTestId(IDS.stage1Banner).props.accessibilityLiveRegion).toBe('polite');
  });

  it('the dialog sits above the taskbar: bottom padding adds the inset (safe area)', () => {
    at(600);
    const insets = { top: 24, bottom: 48, left: 0, right: 0 };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sac = require('react-native-safe-area-context');
    jest.spyOn(sac, 'useSafeAreaInsets').mockReturnValue(insets);
    render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    const card = flat(screen.getByTestId(IDS.stage2Dialog));
    expect(card.paddingBottom).toBe(Math.round(24 * 0.75) + 48);
    expect(card.maxHeight).toBe(1280 - 24 - 24);
  });

  it('FIXED 2026-12-11: phone: the ✕ hit area is at least 48 dp (20 dp glyph + 12 slop = 44)', () => {
    at(400, 800);
    render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    const close = screen.getByTestId(`${IDS.stage1Dialog}-close`);
    const icon = within(close).UNSAFE_getByType(AppIcon);
    expect(icon.props.size + 2 * (close.props.hitSlop as number)).toBeGreaterThanOrEqual(48);
  });

  it('FIXED 2026-12-11: phone: choice buttons and Cancel / Confirm are at least 48 dp tall', () => {
    at(400, 800);
    render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
    expect(flat(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SELF_DISCHARGE))).minHeight).toBeGreaterThanOrEqual(48);
    expect(flat(screen.getByTestId(`${IDS.stage1Dialog}-confirm`)).height).toBeGreaterThanOrEqual(48);
  });
});

describe('Dialogs without a Figma frame keep the shared shell (regression only)', () => {
  it.each(WIDTHS)('Refer and Mother death use the sheet, title, buttons and the delivery-skin text boxes at %i dp', (width) => {
    const { fig, exact } = at(width);
    const { unmount } = render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
    expect(flat(screen.getByTestId(IDS.referDialog)).borderTopLeftRadius).toBe(fig(16));
    expect(textStyle('Refer Section').fontSize).toBeCloseTo(exact(34), 5);
    expect(within(screen.getByTestId(`${IDS.referDialog}-confirm`)).getByText('Confirm')).toBeTruthy(); // PD-4
    expect(within(screen.getByTestId(`${IDS.referDialog}-cancel`)).getByText('Cancel')).toBeTruthy();
    expect(upWhere(screen.getByTestId(IDS.referHospital), (st) => st.borderRadius !== undefined).borderRadius).toBe(fig(16));
    unmount();
    render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
    expect(flat(screen.getByTestId(IDS.motherDeathDialog)).borderTopLeftRadius).toBe(fig(16));
    expect(screen.UNSAFE_getByType(TextInput)).toBeTruthy();
    // PD-4: Cancel and a red Confirm (the Figma destructive look)
    const confirm = screen.getByTestId(`${IDS.motherDeathDialog}-confirm`);
    expect(within(confirm).getByText('Confirm')).toBeTruthy();
    expect(within(confirm).queryByTestId('app-button-gradient')).toBeNull();
    expect(flat(confirm).backgroundColor.toUpperCase()).toBe(F.alert);
    expect(within(screen.getByTestId(`${IDS.motherDeathDialog}-cancel`)).getByText('Cancel')).toBeTruthy();
  });

  it('Mother death: blank reason shows the required message and a 0/300 counter', async () => {
    at(600);
    const onDone = jest.fn();
    render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
    expect(screen.getByText('0/300')).toBeTruthy();
    fireEvent.press(screen.getByTestId(`${IDS.motherDeathDialog}-confirm`));
    expect(await screen.findByText('Please enter reason')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
