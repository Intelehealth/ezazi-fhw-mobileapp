import { act, renderHook } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { useKeyboardVisible } from '../useKeyboardVisible';

describe('useKeyboardVisible', () => {
  it('follows keyboardDidShow and keyboardDidHide, and removes its listeners', () => {
    const handlers: Record<string, () => void> = {};
    const remove = jest.fn();
    const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: () => void) => {
      handlers[name] = handler;
      return { remove };
    }) as never);
    const { result, unmount } = renderHook(() => useKeyboardVisible());
    expect(result.current).toBe(false);
    act(() => handlers.keyboardDidShow!());
    expect(result.current).toBe(true);
    act(() => handlers.keyboardDidHide!());
    expect(result.current).toBe(false);
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});
