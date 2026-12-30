import { filterOptions, placeCard, removeValue, toggleMulti } from '../dropdownLogic';

const OPTIONS = [
  { value: 'a', label: 'Normal Vaginal Delivery' },
  { value: 'b', label: 'Ventouse Assisted Vaginal Delivery' },
  { value: 'c', label: 'Other' },
];

describe('filterOptions', () => {
  it('is case-insensitive "contains" and trims the query', () => {
    expect(filterOptions(OPTIONS, ' ventouse ').map((o) => o.value)).toEqual(['b']);
    expect(filterOptions(OPTIONS, 'VAGINAL').map((o) => o.value)).toEqual(['a', 'b']);
  });
  it('returns everything for an empty or blank query and nothing for no match', () => {
    expect(filterOptions(OPTIONS, '')).toBe(OPTIONS);
    expect(filterOptions(OPTIONS, '   ')).toBe(OPTIONS);
    expect(filterOptions(OPTIONS, 'zzz')).toEqual([]);
  });
});

describe('toggleMulti', () => {
  it('appends in click order and removes a picked value', () => {
    expect(toggleMulti([], 'x')).toEqual(['x']);
    expect(toggleMulti(['x'], 'a')).toEqual(['x', 'a']);
    expect(toggleMulti(['x', 'a', 'b'], 'a')).toEqual(['x', 'b']);
  });
  it('an exclusive value replaces everything', () => {
    expect(toggleMulti(['a', 'b'], 'none', 'none')).toEqual(['none']);
  });
  it('any other pick drops the exclusive value', () => {
    expect(toggleMulti(['none'], 'a', 'none')).toEqual(['a']);
    expect(toggleMulti(['none'], 'none', 'none')).toEqual([]);
  });
  it('without an exclusive value nothing is special', () => {
    expect(toggleMulti(['none'], 'a')).toEqual(['none', 'a']);
  });
  it('never mutates its input', () => {
    const current = Object.freeze(['a']);
    expect(() => toggleMulti(current, 'b')).not.toThrow();
  });
});

describe('removeValue', () => {
  it('keeps the order of the rest', () => {
    expect(removeValue(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });
});

describe('placeCard', () => {
  const anchor = { x: 10, y: 100, width: 300, height: 50 };
  it('goes under the field when there is room', () => {
    expect(placeCard(anchor, 800, 0, 4, 250, 150)).toEqual({ top: 154, maxHeight: 250 });
  });
  it('shrinks to the room under the field while it still fits the minimum', () => {
    expect(placeCard(anchor, 400, 0, 4, 250, 150)).toEqual({ top: 154, maxHeight: 246 });
    expect(placeCard(anchor, 400, 90, 4, 250, 150)).toEqual({ top: 154, maxHeight: 156 });
    // 146 free is under the 150 minimum: it flips above instead
    expect(placeCard(anchor, 400, 100, 4, 250, 150)).toEqual({ top: 0, maxHeight: 96 });
  });
  it('flips above the field when under it is too small (the keyboard)', () => {
    const lower = { x: 10, y: 500, width: 300, height: 50 };
    expect(placeCard(lower, 800, 300, 4, 250, 150)).toEqual({ top: 246, maxHeight: 250 });
  });
  it('holds the bottom taskbar inset back: shrinks, or flips above when under it is too small', () => {
    const low = { x: 10, y: 300, width: 300, height: 50 };
    expect(placeCard(low, 800, 0, 4, 250, 150, 0)).toEqual({ top: 354, maxHeight: 250 });
    expect(placeCard(low, 560, 0, 4, 250, 150, 48)).toEqual({ top: 46, maxHeight: 250 });
    // a field high on the page: squeezed below (198) still beats the little room above (196)
    const high = { x: 10, y: 200, width: 300, height: 50 };
    expect(placeCard(high, 500, 0, 4, 250, 150, 48)).toEqual({ top: 254, maxHeight: 198 });
    // the same window without the inset would show 206 under the field; with it, 98 is free: flips above
    expect(placeCard(low, 500, 0, 4, 250, 150, 48)).toEqual({ top: 46, maxHeight: 250 });
  });
  it('prefers the side with more room over a squeezed card under the field', () => {
    // 200 free under the field (>= the 150 minimum) but 700 above: a full card above beats a short one below
    const low = { x: 10, y: 750, width: 300, height: 50 };
    expect(placeCard(low, 1006, 0, 4, 250, 150, 48)).toEqual({ top: 496, maxHeight: 250 });
  });
  it('uses the larger of keyboard and inset, not their sum', () => {
    const low = { x: 10, y: 300, width: 300, height: 50 };
    expect(placeCard(low, 800, 300, 4, 250, 150, 48)).toEqual(placeCard(low, 800, 300, 4, 250, 150));
  });
  it('never gives a negative height', () => {
    const top = { x: 0, y: 2, width: 300, height: 50 };
    const place = placeCard(top, 120, 0, 4, 250, 150);
    expect(place.maxHeight).toBeGreaterThanOrEqual(0);
  });
});
