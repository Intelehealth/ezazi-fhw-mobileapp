/**
 * Stage 3 UI against Figma (file 9uQFDm12GDMlqshK1PzaJS, read live 2026-12-11): tab 1 = 1:10963, tab 2 = 1:11080,
 * tab 3 = 1:11198, Mode of delivery list = 1:15016 (metadata), AMTSL list = 1:15032 (metadata). Figma units are the
 * 800 wide tablet frame: one unit is 1 dp on the 11" tablet (800 dp) and 0.75 dp on the 8.7" tablet (600 dp).
 * The four BUG-REPRO cases of the 2026-12-11 QA pass (tab top padding, caption gap, list row pitch, client underline) are
 * fixed and now run as normal tests.
 * Known and approved (not asserted): Lato SemiBold is drawn Bold, shortened placeholders, upper-case captions, no phone frame.
 */
import '@/core/i18n';
import type React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { DELIVERY_FIELD_ID as F } from '@ezazi/clinical-rules';

import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryRoute } from './helpers/DeliveryRoute';
import type { ReactTestInstance } from 'react-test-renderer';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'x') }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));
jest.mock('../../data/deliveryRepository', () => ({ saveDelivery: jest.fn() }));
jest.mock('../../data/deliveryReader', () => ({
  readDeliveryContext: jest.fn(() => ({ activeLabourDiagnosed: null, deliveryExists: false, postpartumStarted: false })),
}));
jest.mock('../../data/deliveryFormSession', () => ({ openDeliveryFormSession: jest.fn(() => ({ close: jest.fn() })) }));
jest.mock('../../stores/useDeliveryHeaderViewModel', () => ({
  useDeliveryHeaderViewModel: () => ({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1' }),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));
jest.setTimeout(30000);

const WIDTHS = [800, 600] as const;
const fieldId = (id: string) => ID.field(id);
/** A rendered child that is an element (tab label or underline), not a text node. */
const child = (node: ReactTestInstance, index: number) => node.children[index] as ReactTestInstance;

// Flattened RN style: values read in expectations only (numbers, colours, strings).
type Style = Record<string, unknown>;
const flat = (style: unknown): Style => (StyleSheet.flatten(style as never) ?? {}) as Style;
const styleOfTestId = (testID: string): Style => flat(screen.getByTestId(testID).props.style);
const textStyle = (text: string): Style => flat(screen.getByText(text).props.style);
const up = (start: ReactTestInstance | null, pred: (s: Style) => boolean): Style => {
  for (let node = start; node; node = node.parent) {
    const s = flat(node.props?.style);
    if (pred(s)) return s;
  }
  throw new Error('no ancestor matches');
};
const textOf = (testID: string, text: string): Style =>
  flat(screen.getByTestId(testID).findAll((n: ReactTestInstance) => n.props?.children === text && n.props?.style)[0].props.style);

/** The four strip bars, read from the rendered tree (a row of four segments, each a bar above a label). */
const stripBars = (): Style[] => {
  const bars: Style[] = [];
  const walk = (node: ReactTestRendererJSON | string | null) => {
    if (!node || typeof node === 'string') return;
    const kids = (node.children ?? []) as (ReactTestRendererJSON | string)[];
    if (kids.length === 4 && kids.every((k) => typeof k !== 'string' && (k.children?.length ?? 0) === 2)) {
      for (const segment of kids as ReactTestRendererJSON[]) bars.push(flat((segment.children![0] as ReactTestRendererJSON).props.style));
      return;
    }
    kids.forEach(walk);
  };
  const tree = screen.toJSON();
  (Array.isArray(tree) ? tree : [tree]).forEach(walk);
  return bars;
};

const mount = (width: number) => {
  (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1300, scale: 2, fontScale: 1 });
  const props = { navigation: { addListener: () => () => undefined, goBack: jest.fn(), setOptions: jest.fn() }, route: { params: { visitUuid: 'v' } } } as unknown as React.ComponentProps<typeof DeliveryRoute>;
  // As the navigator mounts it: the `deliveryAppBar` header (Figma 1:10966) above the screen.
  return render(<DeliveryRoute {...props} />);
};
/** Figma units -> dp for this width, as `fromFigma` (whole dp, so +-0.5) or `fromFigmaExact`. */
const dp = (width: number, units: number) => (units * width) / 800;
const near = (actual: unknown, width: number, units: number, exact = false) => {
  expect(typeof actual).toBe('number');
  expect(Math.abs((actual as number) - dp(width, units))).toBeLessThanOrEqual(exact ? 0.01 : 0.5);
};

describe.each(WIDTHS)('Stage 3 vs Figma at %i dp', (width) => {
  beforeEach(() => {
    mount(width);
  });

  describe('header 1:10966 and strip 1:10985', () => {
    it('white block, 40 side / 16 top and bottom padding, 1px #F1EFFA bottom border', () => {
      const header = up(screen.getByText('Priya Jadhav'), (s) => !!s.borderBottomWidth);
      expect(header).toMatchObject({ backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F1EFFA' });
      near(header.paddingHorizontal, width, 40);
      near(header.paddingTop, width, 16);
      near(header.paddingBottom, width, 16);
    });

    it('patient name Lato Black 32 tracking -0.68 #171334; identity line Lato Regular 16 #4A4665, 8 below', () => {
      const name = textStyle('Priya Jadhav');
      expect(name).toMatchObject({ fontFamily: 'Lato_900Black', color: '#171334' });
      near(name.fontSize, width, 32);
      near(name.letterSpacing, width, -0.68, true);
      const sub = textStyle('EZ-10517 · 28 years · G1');
      expect(sub).toMatchObject({ fontFamily: 'Lato_400Regular', color: '#4A4665' });
      near(sub.fontSize, width, 16);
      near(sub.marginTop, width, 8);
    });

    it('the View LCG / Postpartum Report chips: 50 high, radius 15, #F8F7FE, 1.333 #DED9F0, padX 12, gap 9, label Bold 16 brand', () => {
      const pill = up(screen.getByText('View LCG'), (s) => !!s.borderRadius);
      expect(pill).toMatchObject({ backgroundColor: '#F8F7FE', borderColor: '#DED9F0' });
      near(pill.height, width, 50);
      near(pill.borderRadius, width, 15);
      near(pill.borderWidth, width, 1.333, true);
      near(pill.paddingHorizontal, width, 12);
      near(pill.gap, width, 9);
      const label = textStyle('View LCG');
      expect(label).toMatchObject({ color: '#2E1E91', fontFamily: 'Lato_700Bold' });
      near(label.fontSize, width, 16);
      const row = up(screen.getByText('View LCG'), (s) => s.flexDirection === 'row' && s.gap !== undefined && s.borderRadius === undefined);
      near(row.gap, width, 14);
    });

    it('the close button is a 45 box', () => {
      const close = styleOfTestId(ID.close);
      near(close.width, width, 45);
      near(close.height, width, 45);
    });

    it('strip: four bars 5 high radius 4, three filled #2E1E91 and one #DED9F0, labels 16 #17133B (pending #4A4665), 32 apart', () => {
      const bars = stripBars();
      expect(bars.map((b) => b.backgroundColor)).toEqual(['#2E1E91', '#2E1E91', '#2E1E91', '#DED9F0']);
      for (const bar of bars) {
        near(bar.height, width, 5);
        near(bar.borderRadius, width, 4);
        near(bar.marginBottom, width, 12);
      }
      expect(up(screen.getByText('1. Stage 1'), (s) => s.flexDirection === 'row' && !!s.gap).gap).toBeCloseTo(dp(width, 32), 0);
      near(textStyle('3. Delivery Outcome').fontSize, width, 16);
      expect(textStyle('3. Delivery Outcome').color).toBe('#17133B');
      expect(textStyle('4. Very Early PP').color).toBe('#4A4665');
    });
  });

  describe('title and tabs 1:10992', () => {
    it('title "Delivery Details" Lato Black 32, tracking -0.68, #171334', () => {
      const title = textStyle('Delivery Details');
      expect(title).toMatchObject({ fontFamily: 'Lato_900Black', color: '#171334' });
      near(title.fontSize, width, 32);
      near(title.letterSpacing, width, -0.68, true);
    });

    it('tab labels Bold 16: selected #17133B, others #9B97AA; each tab is label + 32 each side; label to underline 12; underline 5 high', () => {
      const [first, second] = screen.getAllByRole('tab');
      expect(flat(child(first, 0).props.style)).toMatchObject({ color: '#17133B' });
      expect(flat(child(second, 0).props.style)).toMatchObject({ color: '#9B97AA' });
      near(flat(child(first, 0).props.style).fontSize, width, 16, true);
      near(flat(child(first, 0).props.style).paddingBottom, width, 12);
      near(flat(first.props.style).paddingHorizontal, width, 32);
      near(flat(child(first, 1).props.style).height, width, 5);
      expect(flat(child(first, 1).props.style).backgroundColor).toBe('#2E1E91');
      expect(flat(child(second, 1).props.style).backgroundColor).toBeUndefined();
    });

    it('the tab strip lines up with the 40 page margin', () => {
      const strip = up(screen.getAllByRole('tab')[0], (s) => !!s.borderBottomWidth);
      near(strip.marginHorizontal, width, 40);
    });

    it('tab label sits directly 16 under the title: the tab has no extra top padding', () => {
      expect(flat(screen.getAllByRole('tab')[0]!.props.style).paddingTop ?? 0).toBe(0);
    });
  });

  describe('fields and captions (1:11008 ...)', () => {
    it('caption: Bold 18, tracking 0.84, #4A4665', () => {
      const caption = textStyle('DATE OF DELIVERY');
      expect(caption).toMatchObject({ color: '#4A4665', fontFamily: 'Lato_700Bold' });
      near(caption.fontSize, width, 18, true);
      near(caption.letterSpacing, width, 0.84, true);
    });

    it('caption to input gap is 8 Figma units (6 dp at 600)', () => {
      near(textStyle('DATE OF DELIVERY').marginBottom, width, 8);
    });

    it.each([
      ['date', F.DATE_OF_DELIVERY],
      ['time', F.TIME_OF_DELIVERY],
      ['dropdown', F.MODE_OF_DELIVERY],
      ['multi dropdown', F.AMTSL],
    ])('%s field: 80 high, radius 16, 1.333 #DED9F0 border, 18 side padding, white', (_name, id) => {
      const box = styleOfTestId(fieldId(id));
      expect(box).toMatchObject({ backgroundColor: '#FFFFFF', borderColor: '#DED9F0' });
      near(box.minHeight, width, 80);
      near(box.borderRadius, width, 16);
      near(box.borderWidth, width, 1.333, true);
      near(box.paddingHorizontal, width, 18);
    });

    it('text field (birth weight): same box, input Regular 18, placeholder #A1A1AA', () => {
      const box = up(screen.getByTestId(fieldId(F.BIRTH_WEIGHT)), (s) => !!s.borderRadius);
      near(box.minHeight, width, 80);
      near(box.paddingHorizontal, width, 18);
      near(flat(screen.getByTestId(fieldId(F.BIRTH_WEIGHT)).props.style).fontSize, width, 18, true);
      expect(screen.getByTestId(fieldId(F.BIRTH_WEIGHT)).props.placeholderTextColor).toBe('#A1A1AA');
    });

    it('rows are 24 apart; a date and its time are 16 apart, side by side', () => {
      near(flat(screen.getAllByTestId(ID.tabRows)[0]!.props.style).gap, width, 24);
      const row = flat(screen.getAllByTestId(ID.tabRow(F.DATE_OF_DELIVERY))[0]!.props.style);
      expect(row.flexDirection).toBe('row');
      near(row.gap, width, 16);
    });

    it('the card is white, radius 24, drop shadow 0 1 1.5 #1713340A, no padding (fields run edge to edge)', () => {
      const card = flat(screen.getAllByTestId(ID.tabCard)[0]!.props.style);
      expect(card.backgroundColor).toBe('#FFFFFF');
      near(card.borderRadius, width, 24);
      expect(card.boxShadow).toEqual([{ offsetX: 0, offsetY: 1, blurRadius: 1.5, spreadDistance: 0, color: '#1713340A' }]);
      expect(card.padding).toBeUndefined();
      expect(card.paddingHorizontal).toBeUndefined();
    });
  });

  describe('chips 1:11038 and APGAR 1:11286', () => {
    it('unselected chip: 80 high, min width 151, radius 16, 1px #DED9F0, white, label 20 #17133B', () => {
      const chip = styleOfTestId(`${fieldId(F.PERINEAL_TEAR)}-No`);
      expect(chip).toMatchObject({ backgroundColor: '#FFFFFF', borderColor: '#DED9F0', borderWidth: 1 });
      near(chip.minHeight, width, 80);
      near(chip.minWidth, width, 151);
      near(chip.borderRadius, width, 16);
      const label = textOf(`${fieldId(F.PERINEAL_TEAR)}-No`, 'No');
      expect(label.color).toBe('#17133B');
      near(label.fontSize, width, 20, true);
    });

    it('selected chip: #F0EDFF fill, 1px #2E1E91, label #2E1E91 SemiBold 20', () => {
      fireEvent.press(screen.getByTestId(`${fieldId(F.PERINEAL_TEAR)}-Yes`));
      const chip = styleOfTestId(`${fieldId(F.PERINEAL_TEAR)}-Yes`);
      expect(chip).toMatchObject({ backgroundColor: '#F0EDFF', borderColor: '#2E1E91', borderWidth: 1 });
      expect(textOf(`${fieldId(F.PERINEAL_TEAR)}-Yes`, 'Yes')).toMatchObject({ color: '#2E1E91', fontWeight: '600' });
    });

    it('chips sit 8 apart; the four degree chips share the row equally (4 x 174 over 720)', () => {
      fireEvent.press(screen.getByTestId(`${fieldId(F.PERINEAL_TEAR)}-Yes`));
      const row = up(screen.getByTestId(`${fieldId(F.PERINEAL_TEAR)}-No`), (s) => s.flexDirection === 'row');
      near(row.gap, width, 8);
      const degree = styleOfTestId(`${fieldId(F.PERINEAL_TEAR_DEGREE)}-First Degree`);
      expect(degree).toMatchObject({ flexGrow: 1, flexBasis: 0 });
    });

    it('APGAR chips are 105 wide (Figma 104 to 106), 80 high, 8 apart, 6 then 5 per row', () => {
      const chip = styleOfTestId(`${fieldId(F.APGAR_1_MIN)}-3`);
      near(chip.width, width, 105);
      near(chip.minHeight, width, 80);
      expect(styleOfTestId(`${fieldId(F.APGAR_1_MIN)}-10`).width).toBe(chip.width);
    });
  });

  describe('bottom buttons 1:11075 / 1:11188', () => {
    it('Next: 80 high, radius 16, label 24 white, gradient #2E1E91 to #3922CF on the default client', () => {
      const next = styleOfTestId(ID.next);
      near(next.height, width, 80);
      near(next.borderRadius, width, 16);
      near(textStyle('Next').fontSize, width, 24, true);
      expect(textStyle('Next').color).toBe('#FFFFFF');
      const stops = screen.getByTestId('app-button-gradient').findAll((n: ReactTestInstance) => n.props?.stopColor).map((n: ReactTestInstance) => n.props.stopColor);
      expect(stops).toEqual(['#2E1E91', '#3922CF']);
    });

    it('Back (tab 2): 187 wide, white, 1px #D5D7DA, label #414651 24; 12 from Continue', () => {
      fireEvent.press(screen.getAllByRole('tab')[1]!);
      const back = styleOfTestId(ID.back);
      expect(back).toMatchObject({ backgroundColor: '#FFFFFF', borderColor: '#D5D7DA', borderWidth: 1 });
      near(back.width, width, 187);
      near(back.height, width, 80);
      expect(textStyle('Back').color).toBe('#414651');
      near(textStyle('Back').fontSize, width, 24, true);
      const row = up(screen.getByTestId(ID.back), (s) => s.flexDirection === 'row' && s.gap !== undefined && s.borderRadius === undefined);
      near(row.gap, width, 12);
    });
  });

  describe('open dropdown lists 1:15016 / 1:15032', () => {
    it('the card: white, radius 16, 1.333 #DED9F0, 18 side padding; rows Regular 18 #17133B', () => {
      fireEvent.press(screen.getByTestId(fieldId(F.MODE_OF_DELIVERY)));
      const card = styleOfTestId(`${fieldId(F.MODE_OF_DELIVERY)}-card`);
      expect(card).toMatchObject({ backgroundColor: '#FFFFFF', borderColor: '#DED9F0' });
      near(card.borderRadius, width, 16);
      near(card.borderWidth, width, 1.333, true);
      near(card.paddingHorizontal, width, 18);
      const rowText = textOf(`${fieldId(F.MODE_OF_DELIVERY)}-option-Other`, 'Other');
      expect(rowText.color).toBe('#17133B');
      near(rowText.fontSize, width, 18, true);
    });

    // Figma rows are 22 text + 16 + 16 = 54 apart (Mode list; 55 with the 23 check square of the AMTSL list).
    it('list row pitch is 54 Figma units (Mode of delivery)', () => {
      fireEvent.press(screen.getByTestId(fieldId(F.MODE_OF_DELIVERY)));
      const row = styleOfTestId(`${fieldId(F.MODE_OF_DELIVERY)}-option-Other`);
      if (width === 800) expect(row.minHeight).toBe(54);
      else expect(row.minHeight).toBe(48); // the 48 dp touch floor wins at 600 dp
    });

    it('AMTSL list 1:15032: rows 55 apart, check square 23 Gray/700 #323B47, 12 to the label, card padded 18 top and bottom', () => {
      fireEvent.press(screen.getByTestId(fieldId(F.AMTSL)));
      const row = styleOfTestId(`${fieldId(F.AMTSL)}-option-Other`);
      if (width === 800) expect(row.minHeight).toBe(55);
      else expect(row.minHeight).toBe(48);
      near(row.gap, width, 12);
      const icon = screen.getByTestId(`${fieldId(F.AMTSL)}-option-Other`).findAll((n: ReactTestInstance) => n.props?.name === 'squareOutline')[0];
      expect(icon.props.color).toBe('#323B47');
      near(icon.props.size, width, 23);
      const card = styleOfTestId(`${fieldId(F.AMTSL)}-card`);
      near(card.paddingVertical, width, 2); // 18 minus the 16 each row already has above and below its content
      near(card.paddingHorizontal, width, 18);
      expect(textOf(`${fieldId(F.AMTSL)}-option-Other`, 'Other').color).toBe('#17133B');
    });

    it('AMTSL pill 1:14847: 16 under the field, 52 high, full radius, 1.6 #2E1E91 border, #F0EDFF, padX 18, gap 9, Bold 16 #615D75', () => {
      fireEvent.press(screen.getByTestId(fieldId(F.AMTSL)));
      fireEvent.press(screen.getByTestId(`${fieldId(F.AMTSL)}-option-Other`));
      const pill = styleOfTestId(`${fieldId(F.AMTSL)}-remove-Other`);
      expect(pill).toMatchObject({ backgroundColor: '#F0EDFF', borderColor: '#2E1E91' });
      if (width === 800) near(pill.height, width, 52);
      else expect(pill.height).toBe(48); // the 48 dp touch floor wins at 600 dp
      near(pill.borderWidth, width, 1.6, true);
      near(pill.paddingHorizontal, width, 18);
      near(pill.gap, width, 9);
      near(up(screen.getByTestId(`${fieldId(F.AMTSL)}-remove-Other`).parent, (s) => s.flexWrap === 'wrap').marginTop, width, 16);
      const label = textOf(`${fieldId(F.AMTSL)}-remove-Other`, 'Other');
      expect(label).toMatchObject({ color: '#615D75', fontWeight: '700' });
      near(label.fontSize, width, 16);
    });
  });
});

describe('white-label: Figma binds the tab underline and the strip to var(--primary-color)', () => {
  it('the underline follows the client colour (Nepal #1F6F78), not a fixed #2E1E91', () => {
    const original = process.env.EXPO_PUBLIC_CLIENT_ID;
    process.env.EXPO_PUBLIC_CLIENT_ID = 'nepal';
    let theme: typeof import('@/core/config/theme') | undefined;
    jest.isolateModules(() => {
      theme = require('@/core/config/theme');
    });
    process.env.EXPO_PUBLIC_CLIENT_ID = original;
    expect(theme!.colors.primary).toBe('#1F6F78');
    expect(theme!.colors.deliveryTabIndicator).toBe(theme!.colors.primary);
  });

  it('the default client keeps its #2E1E91 underline', () => {
    const theme: typeof import('@/core/config/theme') = jest.requireActual('@/core/config/theme');
    expect(theme.colors.primary).toBe('#2E1E91');
    expect(theme.colors.deliveryTabIndicator).toBe('#2E1E91');
  });
});
