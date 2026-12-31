import '@/core/i18n';
import { StyleSheet, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { PregnancyDetailsTextField } from '../PregnancyDetailsTextField';
import { pregnancyDetailsColors } from '../pregnancyDetailsColors';

const onChangeText = jest.fn();

describe('PregnancyDetailsTextField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders its label and its placeholder', () => {
    render(
      <PregnancyDetailsTextField
        label="Bed number"
        placeholder="0"
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByText('Bed number')).toBeTruthy();
    expect(screen.getByPlaceholderText('0')).toBeTruthy();
  });

  it('takes its accessibility name from the label', () => {
    render(<PregnancyDetailsTextField label="Hospital ID" value="" onChangeText={onChangeText} />);

    expect(screen.getByLabelText('Hospital ID')).toBeTruthy();
  });

  it('adds "(optional)" to the label when asked', () => {
    render(
      <PregnancyDetailsTextField
        label="Hospital ID"
        optional
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByText('Hospital ID (optional)')).toBeTruthy();
  });

  it('reports what is typed', () => {
    render(<PregnancyDetailsTextField label="Parity" value="" onChangeText={onChangeText} />);

    fireEvent.changeText(screen.getByLabelText('Parity'), '12');

    expect(onChangeText).toHaveBeenCalledWith('12');
  });

  it('shows the error under the box', () => {
    render(
      <PregnancyDetailsTextField
        label="Parity"
        value=""
        onChangeText={onChangeText}
        error="Please enter the total birth count"
      />,
    );

    expect(screen.getByText('Please enter the total birth count')).toBeTruthy();
  });

  it('caps how far the phone font size can grow the typed text', () => {
    render(<PregnancyDetailsTextField label="Hospital ID" value="" onChangeText={onChangeText} />);

    expect(screen.getByLabelText('Hospital ID').props.maxFontSizeMultiplier).toBe(1.3);
  });

  describe('error outline', () => {
    const boxesWithBorder = (borderColor: string) =>
      screen
        .UNSAFE_getAllByType(View)
        .filter((view) => StyleSheet.flatten(view.props.style)?.borderColor === borderColor);

    it('outlines the box in the error colour when there is an error', () => {
      render(
        <PregnancyDetailsTextField
          label="Parity"
          value=""
          onChangeText={onChangeText}
          error="Please enter the total birth count"
        />,
      );

      expect(boxesWithBorder(colors.error)).toHaveLength(1);
      expect(boxesWithBorder(colors.registrationFieldBorder)).toHaveLength(0);
    });

    it('keeps the field border when there is no error', () => {
      render(<PregnancyDetailsTextField label="Parity" value="" onChangeText={onChangeText} />);

      expect(boxesWithBorder(colors.error)).toHaveLength(0);
      expect(boxesWithBorder(colors.registrationFieldBorder)).toHaveLength(1);
    });
  });

  describe('read-only', () => {
    const tintedBoxes = () =>
      screen
        .UNSAFE_getAllByType(View)
        .filter(
          (view) =>
            StyleSheet.flatten(view.props.style)?.backgroundColor ===
            pregnancyDetailsColors.tintedFill,
        );

    it('cannot be typed into and keeps its value', () => {
      render(
        <PregnancyDetailsTextField label="Expected date of delivery" value="05-01-26" readOnly />,
      );

      const field = screen.getByLabelText('Expected date of delivery');
      expect(field.props.editable).toBe(false);
      expect(field.props.value).toBe('05-01-26');
    });

    it('draws the tinted fill and takes no touches', () => {
      render(
        <PregnancyDetailsTextField label="Expected date of delivery" value="05-01-26" readOnly />,
      );

      expect(tintedBoxes()).toHaveLength(1);
      expect(tintedBoxes()[0].props.pointerEvents).toBe('none');
    });

    it('an ordinary field has no tint', () => {
      render(<PregnancyDetailsTextField label="Parity" value="" onChangeText={onChangeText} />);

      expect(tintedBoxes()).toHaveLength(0);
    });
  });
});
