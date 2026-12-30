import '@/core/i18n';
import React from 'react';
import { render, renderHook, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { FIELD_ID, getField, type FieldId } from '@ezazi/clinical-rules';

import { ControlSkinProvider } from '@/core/ui/controlSkin';
import { useControlSizes } from '@/core/ui/hooks/useControlSizes';
import { StepperInput } from '@/core/ui/StepperInput';

import { CaptureActionBar } from '../CaptureActionBar';
import { TimelineActionBar } from '../TimelineActionBar';
import { LABOUR_TEST_IDS } from '../../testIds';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));

/**
 * Stage 1 capture and Timeline against Figma file 9uQFDm12GDMlqshK1PzaJS: "Record 8/14/24" (capture tabs, frames 800
 * wide) and "Stage 12" bottom bar. Figma units are read from get_design_context; 800 units = 600 dp on the 8.7" tablet,
 * so dp = units * 0.75 there and units * 1 at 800 dp (fromFigma in core/ui/hooks/useResponsive.ts).
 */
const onScreen = (width: number) => (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1200, scale: 2, fontScale: 1 });
const dp = (units: number, width: number) => Math.round(units * 0.75 * Math.min(width / 600, 1.4));
const exact = (units: number, width: number) => units * 0.75 * Math.min(width / 600, 1.4);

const FIGMA = {
  fieldHeight: 80, // Record 8: Text Input 1:2820 h 80, segmented chips 1:2833 h 80
  fieldRadius: 16,
  captionSize: 18, // "BASELINE FHR (BPM)" Lato Bold 18, tracking 0.84
  chipText: 20, // "No" / "Early": Lato SemiBold 20
  inputText: 18, // "Enter FHR": Lato Regular 18
  border: 1.333,
  stepperIcon: 40, // minus / plus glyph 1:2818
  chipMinWidth: 151,
  barLabel: 24, // Back, Video Call, Chat, RX, SOS: Lato SemiBold 24
  barIcon: { back: 24, video: 29, chat: 34, rx: 34 },
  barTop: 16,
  barBottom: 16,
};

const labourSkin = ({ children }: { children: React.ReactNode }) => <ControlSkinProvider value="labour">{children}</ControlSkinProvider>;

// 2026-12-11: the capture screen wraps its controls in the `labour` skin (CardCaptureScreen).
describe.each([600, 800])('Stage 1 capture controls at %i dp against Figma', (width) => {
  const sizes = () => {
    onScreen(width);
    return renderHook(() => useControlSizes(), { wrapper: labourSkin }).result.current;
  };

  it('field and chip height is Figma\'s 80 units', () => {
    expect(sizes().height).toBe(dp(FIGMA.fieldHeight, width));
    expect(sizes().chipHeight).toBe(dp(FIGMA.fieldHeight, width));
  });
  it('corner radius is Figma\'s 16 units', () => {
    expect(sizes().radius).toBe(dp(FIGMA.fieldRadius, width));
  });
  it('caption is Figma\'s 18 units, tracking 0.84', () => {
    expect(sizes().label).toBeCloseTo(exact(FIGMA.captionSize, width), 5);
    expect(sizes().captionTracking).toBeCloseTo(exact(0.84, width), 5);
  });
  it('chip text is Figma\'s 20 units', () => {
    expect(sizes().chipText).toBe(dp(FIGMA.chipText, width));
  });
  it('border is Figma\'s 1.333 units', () => {
    expect(sizes().borderWidth).toBeCloseTo(exact(FIGMA.border, width), 5);
  });
  it('minus and plus glyphs are Figma\'s 40 units', () => {
    expect(sizes().stepperIcon).toBe(dp(FIGMA.stepperIcon, width));
  });
  it('typed value text is Figma\'s 18 units (Lato Regular), and the stepper draws the 40-unit glyph and 1.333 border', () => {
    onScreen(width);
    render(<StepperInput label="Pulse" value="72" onChange={jest.fn()} bounds={{ min: 30, max: 250, base: 60, step: 1, fractionDigits: 0 }} />, {
      wrapper: labourSkin,
    });
    const style = StyleSheet.flatten(screen.getByLabelText('Pulse').props.style);
    expect(style.fontSize).toBeCloseTo(exact(FIGMA.inputText, width), 5);
    expect(style.borderWidth).toBeCloseTo(exact(FIGMA.border, width), 5);
    expect(style.height).toBe(dp(FIGMA.fieldHeight, width));
  });
});

describe.each([600, 800])('other screens keep the default control sizes at %i dp', (width) => {
  it('without the labour skin nothing changes', () => {
    onScreen(width);
    const sizes = renderHook(() => useControlSizes()).result.current;
    expect(sizes).toMatchObject({
      height: dp(72, width),
      chipHeight: dp(72, width),
      label: dp(16, width),
      text: dp(20, width),
      borderWidth: 1,
      icon: dp(28, width),
      stepperIcon: dp(28, width),
      captionTracking: 0.5,
    });
  });
});

it('the phone keeps the theme sizes under the labour skin', () => {
  onScreen(400);
  const phone = renderHook(() => useControlSizes(), { wrapper: labourSkin }).result.current;
  const plain = renderHook(() => useControlSizes()).result.current;
  expect({ ...phone, skin: 'default' }).toEqual(plain);
});

describe.each([600, 800])('Stage 1 bottom bars at %i dp against Figma', (width) => {
  const labelSize = (name: string) => StyleSheet.flatten(screen.getByText(name).props.style).fontSize;

  it('capture bar: Back, Video Call, Chat, RX labels are 24 units', () => {
    onScreen(width);
    render(<CaptureActionBar showBack onBack={jest.fn()} onVideoCall={jest.fn()} onChat={jest.fn()} onRx={jest.fn()} onNext={jest.fn()} nextDisabled={false} />);
    for (const name of ['Back', 'Video Call', 'Chat', 'Rx']) {
      const node = screen.queryByText(name) ?? screen.queryByText(name.toUpperCase());
      expect(StyleSheet.flatten(node!.props.style).fontSize).toBe(dp(FIGMA.barLabel, width));
    }
  });

  it('capture bar: icons are 24 (back), 29 (video), 34 (chat, Rx); padding 16 above and below', () => {
    onScreen(width);
    const { UNSAFE_root } = render(
      <CaptureActionBar showBack onBack={jest.fn()} onVideoCall={jest.fn()} onChat={jest.fn()} onRx={jest.fn()} onNext={jest.fn()} nextDisabled={false} />,
    );
    const iconIn = (testID: string) => screen.getByTestId(testID).findAll((node) => typeof node.props.size === 'number')[0]!.props.size;
    expect(iconIn(LABOUR_TEST_IDS.capture.back)).toBe(dp(FIGMA.barIcon.back, width));
    expect(iconIn(LABOUR_TEST_IDS.capture.videoCall)).toBe(dp(FIGMA.barIcon.video, width));
    expect(iconIn(LABOUR_TEST_IDS.capture.chat)).toBe(dp(FIGMA.barIcon.chat, width));
    expect(iconIn(LABOUR_TEST_IDS.capture.rx)).toBe(dp(FIGMA.barIcon.rx, width));
    // The bar is the outermost element with a top padding.
    const bar = StyleSheet.flatten(UNSAFE_root.findAll((node) => StyleSheet.flatten(node.props.style)?.paddingTop !== undefined)[0]!.props.style);
    expect(bar.paddingTop).toBe(dp(FIGMA.barTop, width));
    expect(bar.paddingBottom).toBe(dp(FIGMA.barBottom, width)); // no bottom inset in tests
  });

  it('timeline bar: SOS, Chat, Video Call, RX labels are 24 units', () => {
    onScreen(width);
    render(<TimelineActionBar onSos={jest.fn()} onChat={jest.fn()} onVideoCall={jest.fn()} onRx={jest.fn()} onEndStage={jest.fn()} endStageLabel="Complete Stage 1" />);
    expect(labelSize('SOS')).toBe(dp(FIGMA.barLabel, width));
    expect(labelSize('Chat')).toBe(dp(FIGMA.barLabel, width));
    const iconIn = (testID: string) => screen.getByTestId(testID).findAll((node) => typeof node.props.size === 'number')[0]!.props.size;
    expect(iconIn(LABOUR_TEST_IDS.timeline.sos)).toBe(dp(FIGMA.barIcon.chat, width)); // SOS 34, as Chat and Rx
    expect(iconIn(LABOUR_TEST_IDS.timeline.chat)).toBe(dp(FIGMA.barIcon.chat, width));
    expect(iconIn(LABOUR_TEST_IDS.timeline.videoCall)).toBe(dp(FIGMA.barIcon.video, width));
    expect(iconIn(LABOUR_TEST_IDS.timeline.rx)).toBe(dp(FIGMA.barIcon.rx, width));
  });
});

/** Copy on the Stage 1 capture tabs, Figma "Record 8 / 14 / 24" against `en.json`. */
describe('Stage 1 capture copy against Figma', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const en = require('@/core/i18n/locales/en.json').partogram as { section: Record<string, string>; option: Record<string, Record<string, string>> };

  // Wording follows Figma (product decision 2026-12-11); the stored values stay Android's.
  it('tab labels are Figma\'s: "Labour Progress" and "Shared Decision"', () => {
    expect(en.section.labourProgress).toBe('Labour Progress');
    expect(en.section.sharedDecisionMaking).toBe('Shared Decision');
  });

  it('Fetal position and Moulding option text is Figma\'s, Caput keeps Android\'s', () => {
    expect(en.option.fetalPosition).toEqual({
      anterior: 'A — Occiput anterior',
      posterior: 'P — Occiput posterior',
      transverse: 'T — Occiput transverse',
    });
    // Caput keeps Android's wording (PartogramConstants.java:228), decided 2026-12-14; Figma's "+++- Marked" is not used.
    expect(en.option.caput).toEqual({ none: '0 (None)', plus1: '+', plus2: '++', plus3: '+++ (Marked)' });
    expect(en.option.moulding).toEqual({
      none: '0 — None',
      plus1: '+ — Sutures apposed',
      plus2: '++ — Overlapped, reducible',
      plus3: '+++ — Overlapped, not reducible',
    });
  });

  it('the stored values behind the Figma wording are Android\'s, unchanged', () => {
    const stored = (id: FieldId) => {
      const input = getField(id)?.input;
      return input?.kind === 'select' ? input.options.map((o) => [o.value, o.labelKey]) : [];
    };
    expect(stored(FIELD_ID.FETAL_POSITION)).toEqual([
      ['A', 'partogram.option.fetalPosition.anterior'],
      ['P', 'partogram.option.fetalPosition.posterior'],
      ['T', 'partogram.option.fetalPosition.transverse'],
    ]);
    expect(stored(FIELD_ID.CAPUT).map(([value]) => value)).toEqual(['0', '+', '++', '+++']);
    expect(stored(FIELD_ID.MOULDING).map(([value]) => value)).toEqual(['0', '+', '++', '+++']);
  });

  it('tab and field copy Figma and Android agree on is unchanged', () => {
    expect(en.section.supportiveCare).toBe('Supportive care');
    expect(en.section.baby).toBe('Baby');
    expect(en.section.medication).toBe('Medication');
  });
});
