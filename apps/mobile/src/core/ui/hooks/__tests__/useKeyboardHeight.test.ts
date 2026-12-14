import { act, renderHook } from '@testing-library/react-native';
import { Dimensions, Keyboard } from 'react-native';

import { useKeyboardHeight } from '../useKeyboardHeight';

type Handler = (event?: unknown) => void;

function listen() {
  const handlers: Record<string, Handler> = {};
  const remove = jest.fn();
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: Handler) => {
    handlers[name] = handler;
    return { remove };
  }) as never);
  return { handlers, remove, spy };
}

describe('useKeyboardHeight', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lifts by the keyboard top edge to the screen bottom when Android leaves the navigation bar out (2026-12-12 device QA)', () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 600, height: 1005, scale: 1.333, fontScale: 1 });
    const { handlers } = listen();
    const { result } = renderHook(() => useKeyboardHeight(true));
    // Reported height 283.5 excludes the 48 dp taskbar; the keyboard's top edge is at 673.5 of a 1005 dp screen.
    act(() => handlers.keyboardDidShow!({ endCoordinates: { height: 283.5, screenY: 673.5, screenX: 0, width: 600 } }));
    expect(result.current).toBeCloseTo(331.5);
    act(() => handlers.keyboardDidHide!());
    expect(result.current).toBe(0);
  });

  it('keeps the reported height when it is the larger one, or when screenY is missing', () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 600, height: 1005, scale: 1.333, fontScale: 1 });
    const { handlers } = listen();
    const { result } = renderHook(() => useKeyboardHeight(true));
    act(() => handlers.keyboardDidShow!({ endCoordinates: { height: 300, screenY: 0, screenX: 0, width: 600 } }));
    expect(result.current).toBe(300);
    act(() => handlers.keyboardDidShow!({ endCoordinates: { height: 400, screenY: 700, screenX: 0, width: 600 } }));
    expect(result.current).toBe(400);
  });

  it('does not listen while disabled and removes its listeners on unmount', () => {
    const { remove, spy } = listen();
    const { rerender, unmount } = renderHook(({ on }: { on: boolean }) => useKeyboardHeight(on), { initialProps: { on: false } });
    expect(spy).not.toHaveBeenCalled();
    rerender({ on: true });
    expect(spy).toHaveBeenCalledTimes(2);
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
