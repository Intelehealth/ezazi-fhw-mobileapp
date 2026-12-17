import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors, dimens } from '@/core/config/theme';
import { PregnancyDetailsChoiceButton } from '../PregnancyDetailsChoiceButton';
import { pregnancyDetailsColors } from '../pregnancyDetailsColors';

const onPress = jest.fn();
const renderIcon = jest.fn((_color: string, _size: number) => null);

const styleOf = (name: string) =>
  StyleSheet.flatten(screen.getByRole('radio', { name }).props.style);
const fillOf = (name: string) => styleOf(name).backgroundColor;

describe('PregnancyDetailsChoiceButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('draws an unselected option with the tinted fill and a primary icon', () => {
    render(
      <PregnancyDetailsChoiceButton
        label="Spontaneous"
        selected={false}
        onPress={onPress}
        renderIcon={renderIcon}
      />,
    );

    expect(fillOf('Spontaneous')).toBe(pregnancyDetailsColors.tintedFill);
    expect(renderIcon).toHaveBeenCalledWith(colors.primary, expect.any(Number));
    expect(
      screen.getByRole('radio', { name: 'Spontaneous' }).props.accessibilityState.checked,
    ).toBe(false);
  });

  it('draws a selected option with the primary fill and a white icon', () => {
    render(
      <PregnancyDetailsChoiceButton
        label="Known"
        selected
        onPress={onPress}
        renderIcon={renderIcon}
      />,
    );

    expect(fillOf('Known')).toBe(colors.primary);
    expect(renderIcon).toHaveBeenCalledWith(colors.white, expect.any(Number));
    expect(screen.getByRole('radio', { name: 'Known' }).props.accessibilityState.checked).toBe(
      true,
    );
  });

  it('draws the plain border, or the red one while the row has an error', () => {
    const { rerender } = render(
      <PregnancyDetailsChoiceButton label="Induced" selected={false} onPress={onPress} />,
    );
    expect(styleOf('Induced').borderColor).toBe(colors.borderFigma);

    rerender(
      <PregnancyDetailsChoiceButton label="Induced" selected={false} onPress={onPress} error />,
    );
    expect(styleOf('Induced').borderColor).toBe(colors.error);
  });

  it('is as tall as the date and time boxes on the same step', () => {
    render(<PregnancyDetailsChoiceButton label="Induced" selected={false} onPress={onPress} />);

    expect(styleOf('Induced').height).toBe(dimens.inputHeight);
  });

  it('calls onPress when tapped', () => {
    render(<PregnancyDetailsChoiceButton label="Induced" selected={false} onPress={onPress} />);

    fireEvent.press(screen.getByRole('radio', { name: 'Induced' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows a text glyph in the icon place', () => {
    render(
      <PregnancyDetailsChoiceButton label="Unknown" glyph="?" selected={false} onPress={onPress} />,
    );

    expect(screen.getByText('?')).toBeTruthy();
    expect(screen.getByText('Unknown')).toBeTruthy();
  });

  it('uses the accessibility label it is given', () => {
    render(
      <PregnancyDetailsChoiceButton
        label="Unknown"
        selected={false}
        onPress={onPress}
        accessibilityLabel="Ruptured membrane, Unknown"
      />,
    );

    expect(screen.getByRole('radio', { name: 'Ruptured membrane, Unknown' })).toBeTruthy();
  });
});
