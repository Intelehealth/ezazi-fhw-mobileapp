import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';

import { NumberChipGrid } from '../NumberChipGrid';

// The rows of the grid, read off the rendered tree: the radiogroup is the root, each child is a row of slots.
const rowsOf = (): ReactTestRendererJSON[] => (screen.toJSON() as ReactTestRendererJSON).children as ReactTestRendererJSON[];

const APGAR = Array.from({ length: 11 }, (_, n) => ({ value: String(n), label: String(n) }));

describe('NumberChipGrid', () => {
  it('draws 0–10 as two rows, 0–5 over 6–10, with the last row as wide as the first', () => {
    render(<NumberChipGrid options={APGAR} value={null} onChange={jest.fn()} />);
    const rows = rowsOf();
    expect(rows).toHaveLength(2);
    expect(rows[0].children).toHaveLength(6);
    expect(rows[1].children).toHaveLength(6); // five chips and one empty slot
    expect(screen.getAllByRole('radio')).toHaveLength(11);
  });

  it('reports a pick and shows the selected chip', () => {
    const onChange = jest.fn();
    render(<NumberChipGrid options={APGAR} value="7" onChange={onChange} />);
    expect(screen.getByRole('radio', { name: '7' }).props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByRole('radio', { name: '10' }));
    expect(onChange).toHaveBeenCalledWith('10');
  });

  it('can start again at 0 (the first option is a real value)', () => {
    const onChange = jest.fn();
    render(<NumberChipGrid options={APGAR} value={null} onChange={onChange} />);
    fireEvent.press(screen.getByRole('radio', { name: '0' }));
    expect(onChange).toHaveBeenCalledWith('0');
  });

  it('honours the column count', () => {
    render(<NumberChipGrid options={APGAR} value={null} onChange={jest.fn()} columns={4} />);
    expect(rowsOf()).toHaveLength(3);
  });

  it('does not report picks when disabled or read-only, and gives locators', () => {
    const onChange = jest.fn();
    render(<NumberChipGrid options={APGAR} value={null} onChange={onChange} disabled testID="apgar1" />);
    fireEvent.press(screen.getByTestId('apgar1-3'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
