import { View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  createFieldOffsetRecorder,
  PregnancyDetailsFieldOffsetsProvider,
  usePregnancyDetailsFieldOffset,
  type PregnancyDetailsFieldOffsets,
} from '../pregnancyDetailsFieldOffsets';

const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } } });

/** A block holding the two active labour fields, as the labour step draws them. */
function Block() {
  const record = usePregnancyDetailsFieldOffset();
  return (
    <View testID="block" onLayout={record('labour.activeLabourDate', 'labour.activeLabourTime')} />
  );
}

function renderWith(offsets: PregnancyDetailsFieldOffsets) {
  return render(
    <PregnancyDetailsFieldOffsetsProvider value={createFieldOffsetRecorder(offsets)}>
      <Block />
    </PregnancyDetailsFieldOffsetsProvider>,
  );
}

describe('pregnancyDetailsFieldOffsets', () => {
  it("records a block's y under every path it holds", () => {
    const offsets: PregnancyDetailsFieldOffsets = {};
    renderWith(offsets);

    fireEvent(screen.getByTestId('block'), 'layout', layout(240));

    expect(offsets).toEqual({ 'labour.activeLabourDate': 240, 'labour.activeLabourTime': 240 });
  });

  it('keeps the latest y when the block moves', () => {
    const offsets: PregnancyDetailsFieldOffsets = {};
    renderWith(offsets);

    fireEvent(screen.getByTestId('block'), 'layout', layout(240));
    fireEvent(screen.getByTestId('block'), 'layout', layout(310));

    expect(offsets['labour.activeLabourDate']).toBe(310);
  });

  it('does nothing, and does not throw, with no provider', () => {
    render(<Block />);

    expect(() => fireEvent(screen.getByTestId('block'), 'layout', layout(240))).not.toThrow();
  });
});
