import { act, render } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import { useKeyboardShown } from '../useKeyboardShown';

type Listener = () => void;
const listeners: Record<string, Listener> = {};
const removals: jest.Mock[] = [];

let seen: boolean[] = [];

function Probe() {
  seen.push(useKeyboardShown());
  return null;
}

const latest = () => seen[seen.length - 1];

describe('useKeyboardShown', () => {
  beforeEach(() => {
    seen = [];
    removals.length = 0;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: Listener) => {
      listeners[event] = listener;
      const remove = jest.fn();
      removals.push(remove);
      return { remove };
    }) as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is false until the keyboard opens, true while it is open, false once it closes', () => {
    render(<Probe />);
    expect(latest()).toBe(false);

    act(() => listeners.keyboardDidShow?.());
    expect(latest()).toBe(true);

    act(() => listeners.keyboardDidHide?.());
    expect(latest()).toBe(false);
  });

  it('stops listening when it unmounts', () => {
    const { unmount } = render(<Probe />);

    unmount();

    expect(removals).toHaveLength(2);
    removals.forEach((remove) => expect(remove).toHaveBeenCalledTimes(1));
  });
});
