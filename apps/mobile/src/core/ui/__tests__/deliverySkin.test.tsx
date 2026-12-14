import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { colors } from '@/core/config/theme';

import { ChoiceButton } from '../ChoiceButton';
import { ControlSkinProvider } from '../controlSkin';
import { controlLook } from '../controlLook';
import { SegmentedChoice } from '../SegmentedChoice';
import { StageStepper } from '../StageStepper';

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe('the delivery control skin (Stage 3 form, Figma 1:10963)', () => {
  it('gives a selected chip the Figma indigo look only under the delivery skin', () => {
    expect(controlLook({ selected: true }, 'delivery')).toEqual({ background: '#F0EDFF', border: '#2E1E91', text: '#2E1E91' });
    expect(controlLook({ selected: true }).background).toBe(colors.controlSelectedBg);
  });

  it('draws a chip with only its thin border under the skin (Figma has no shadow ring on chips): indigo when selected, grey otherwise', () => {
    const plain = render(<ChoiceButton label="Yes" state={{ selected: true }} onPress={jest.fn()} />);
    const byDefault = flat(screen.getByRole('radio'));
    expect(byDefault.borderColor).toBe(colors.controlSelectedBorder);
    plain.unmount();
    const skinned = render(
      <ControlSkinProvider value="delivery">
        <ChoiceButton label="Yes" state={{ selected: true }} onPress={jest.fn()} />
      </ControlSkinProvider>,
    );
    const selected = flat(screen.getByRole('radio'));
    expect(selected.borderColor).toBe(colors.deliveryChipSelectedBorder);
    expect(selected.borderColor).not.toBe(byDefault.borderColor);
    expect(selected.borderWidth).toBe(1);
    expect(selected.boxShadow).toBeUndefined();
    skinned.unmount();
    render(
      <ControlSkinProvider value="delivery">
        <ChoiceButton label="Yes" state={{ selected: false }} onPress={jest.fn()} />
      </ControlSkinProvider>,
    );
    const idle = flat(screen.getByRole('radio'));
    expect(idle.borderColor).toBe(colors.borderFigma);
    expect(idle.borderWidth).toBe(1);
    expect(idle.boxShadow).toBeUndefined();
  });

  it('lets the "fill" layout share the row (degree chips) and keeps a minimum width otherwise', () => {
    const options = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ];
    render(
      <ControlSkinProvider value="delivery">
        <SegmentedChoice testID="fill" layout="fill" options={options} value={null} onChange={jest.fn()} />
        <SegmentedChoice testID="fixed" options={options} value={null} onChange={jest.fn()} />
      </ControlSkinProvider>,
    );
    expect(flat(screen.getByTestId('fill-a')).flexGrow).toBe(1);
    expect(flat(screen.getByTestId('fixed-a')).minWidth).toBeGreaterThan(0);
  });

  it('draws the strip with the delivery look: dark labels, a pending one in the secondary colour', () => {
    render(
      <StageStepper
        look="delivery"
        steps={[
          { key: 'a', label: '1. A', state: 'done' },
          { key: 'b', label: '2. B', state: 'pending' },
        ]}
      />,
    );
    expect(flat(screen.getByText('1. A')).color).toBe(colors.primaryTextFigma);
    expect(flat(screen.getByText('2. B')).color).toBe(colors.secondaryTextFigma);
  });
});
