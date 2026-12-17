import '@/core/i18n';
import { createRef, type RefObject } from 'react';
import { ScrollView, StyleSheet, Text, type ViewStyle } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { CloseXIcon } from '../icons/CloseXIcon';
import { PregnancyDetailsStepLayout } from '../PregnancyDetailsStepLayout';
import type { PregnancyDetailsStepNumber } from '../PregnancyDetailsStepIndicator';

const onClose = jest.fn();

/** The style of the nearest ancestor of `node` whose style sets `key`. */
function ancestorStyle(node: ReactTestInstance, key: keyof ViewStyle): ViewStyle | undefined {
  let current = node.parent;
  while (current) {
    const style = StyleSheet.flatten(current.props.style) as ViewStyle | undefined;
    if (style?.[key] !== undefined) return style;
    current = current.parent;
  }
  return undefined;
}

function renderLayout(
  currentStep: PregnancyDetailsStepNumber = 1,
  scrollRef?: RefObject<ScrollView | null>,
) {
  return render(
    <PregnancyDetailsStepLayout
      currentStep={currentStep}
      title="Pregnancy Details"
      subtitle="Admission, gravida, labour and risks"
      onClose={onClose}
      footer={<Text>the footer</Text>}
      scrollRef={scrollRef}
    >
      <Text>the step fields</Text>
    </PregnancyDetailsStepLayout>,
  );
}

describe('PregnancyDetailsStepLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the title, the subtitle, the fields and the footer', () => {
    renderLayout();

    expect(screen.getByText('Pregnancy Details')).toBeTruthy();
    expect(screen.getByText('Admission, gravida, labour and risks')).toBeTruthy();
    expect(screen.getByText('the step fields')).toBeTruthy();
    expect(screen.getByText('the footer')).toBeTruthy();
  });

  it('counts the step out of four', () => {
    renderLayout(3);

    expect(screen.getByText('Step 3 of 4')).toBeTruthy();
  });

  it('keeps the Figma gap between the title and the step counter', () => {
    renderLayout();

    const titleRow = ancestorStyle(screen.getByText('Pregnancy Details'), 'justifyContent');
    const counterRow = ancestorStyle(screen.getByText('Step 1 of 4'), 'gap');

    expect(counterRow?.gap).toBeGreaterThan(0);
    expect(titleRow?.gap).toBe(counterRow?.gap);
  });

  it('reports the X to the screen and does nothing else', () => {
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close pregnancy details' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('gives the X a tap area past the 48dp minimum', () => {
    renderLayout();

    const x = screen.getByRole('button', { name: 'Close pregnancy details' });
    const glyph = screen.UNSAFE_getByType(CloseXIcon).props.size as number;
    expect(glyph + 2 * (x.props.hitSlop as number)).toBeGreaterThanOrEqual(48);
  });

  it('marks the title as a header for a screen reader', () => {
    renderLayout();

    expect(screen.getByRole('header', { name: 'Pregnancy Details' })).toBeTruthy();
  });

  it('hands the screen its ScrollView through scrollRef', () => {
    const ref = createRef<ScrollView>();
    renderLayout(1, ref);

    expect(ref.current).not.toBeNull();
  });

  it('lets a tap in the body through while the keyboard is up', () => {
    renderLayout();

    expect(screen.UNSAFE_getByType(ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('shows the step indicator under the title', () => {
    renderLayout(2);

    expect(screen.getByText('1. Admission')).toBeTruthy();
    expect(screen.getByText('4. Review')).toBeTruthy();
    expect(screen.getByTestId('pregnancy-details-step-bar-2')).toBeTruthy();
  });
});
