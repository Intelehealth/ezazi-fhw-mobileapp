import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  documentStylesheets,
  printHtml,
  type PrintHtmlOptions,
} from '../../utils/print-html';

const OPTIONS = {
  title: 'Delivery Outcome Report',
  css: 'td { color: red; }',
  html: '<table><tr><td>Pulse</td></tr></table>',
};

/* The print frame, once printHtml has added it. */
function frame() {
  return document.querySelector('iframe');
}

/*
 * Starts printing, replacing the frame's print() and focus() (jsdom
 * implements neither) — print with a spy, or with `printImpl`.
 */
function startPrint(
  printImpl: () => void = () => {},
  options: Partial<PrintHtmlOptions> = {}
) {
  const done = printHtml({ ...OPTIONS, ...options });
  const frameWin = frame()!.contentWindow!;
  const print = vi.fn(printImpl);
  frameWin.print = print;
  frameWin.focus = () => {};
  return { done, print };
}

/*
 * Gives the print frame's document a font-loading API as it is added to the
 * page — the frame has its own Document, so the outer one's cannot be used.
 */
function withFontsApi(ready: Promise<void>) {
  const append = document.body.appendChild.bind(document.body);
  vi.spyOn(document.body, 'appendChild').mockImplementation(node => {
    const added = append(node);
    if (node instanceof HTMLIFrameElement) {
      Object.defineProperty(node.contentDocument!, 'fonts', {
        value: { ready },
      });
    }
    return added;
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  document.title = 'eZAZI';
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('printHtml', () => {
  it('writes the markup and its stylesheet into a hidden, off-screen frame', () => {
    startPrint();

    const iframe = frame()!;
    expect(iframe).toHaveAttribute('aria-hidden', 'true');
    expect(iframe.style.left).toBe('-10000px');
    expect(iframe.style.width).toBe('1200px');
    const frameDoc = iframe.contentDocument!;
    expect(frameDoc.title).toBe('Delivery Outcome Report');
    expect(frameDoc.querySelector('style')).toHaveTextContent(
      'td { color: red; }'
    );
    expect(frameDoc.getElementById('print-root')).toHaveTextContent('Pulse');
  });

  it('adds the extra <head> markup before its stylesheet, in a frame of the width asked for', () => {
    startPrint(undefined, {
      head: '<style id="app-styles">.w-full { width: 100%; }</style>',
      frameWidthPx: 1400,
    });

    const iframe = frame()!;
    expect(iframe.style.width).toBe('1400px');
    const styles = iframe.contentDocument!.head.querySelectorAll('style');
    expect(styles[0]).toHaveAttribute('id', 'app-styles');
    expect(styles[1]).toHaveTextContent('td { color: red; }');
  });

  it('zooms content wider than the fit width down to it, so pages break between rows', async () => {
    const { done } = startPrint(undefined, { fitWidthPx: 1000 });
    const root = frame()!.contentDocument!.getElementById('print-root')!;
    Object.defineProperty(root, 'scrollWidth', { value: 2000 });
    /* jsdom's CSSStyleDeclaration drops `zoom`, which browsers support. */
    const setProperty = vi.spyOn(root.style, 'setProperty');

    await vi.advanceTimersByTimeAsync(500);
    await done;

    expect(setProperty).toHaveBeenCalledWith('zoom', '0.5');
    /* Not a transform: that would only shrink the picture, which pages slice mid-row. */
    expect(root.style.transform).toBe('');
  });

  it('leaves content that already fits at its size', async () => {
    const { done } = startPrint(undefined, { fitWidthPx: 1000 });
    const root = frame()!.contentDocument!.getElementById('print-root')!;
    Object.defineProperty(root, 'scrollWidth', { value: 900 });
    const setProperty = vi.spyOn(root.style, 'setProperty');

    await vi.advanceTimersByTimeAsync(500);
    await done;

    expect(setProperty).not.toHaveBeenCalledWith('zoom', expect.anything());
  });

  it('prints once the frame has had time to lay out, titled as the report', async () => {
    const { done, print } = startPrint();

    await vi.advanceTimersByTimeAsync(499);
    expect(print).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;

    expect(print).toHaveBeenCalledOnce();
    expect(document.title).toBe('Delivery Outcome Report');
  });

  it('waits for the frame’s fonts when it can', async () => {
    let fontsLoaded!: () => void;
    withFontsApi(new Promise<void>(resolve => (fontsLoaded = resolve)));
    const { done, print } = startPrint();

    await vi.advanceTimersByTimeAsync(1000);
    expect(print).not.toHaveBeenCalled();
    fontsLoaded();
    await vi.advanceTimersByTimeAsync(149);
    expect(print).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(print).toHaveBeenCalledOnce();

    /* The fallback timeout firing later changes nothing. */
    await vi.advanceTimersByTimeAsync(2000);
    expect(print).toHaveBeenCalledOnce();
  });

  it('prints after two seconds if the fonts never finish loading', async () => {
    withFontsApi(new Promise<void>(() => {}));
    const { done, print } = startPrint();

    await vi.advanceTimersByTimeAsync(1999);
    expect(print).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;

    expect(print).toHaveBeenCalledOnce();
  });

  it('removes the frame and restores the tab title after printing', async () => {
    const { done } = startPrint();
    await vi.advanceTimersByTimeAsync(500);
    await done;
    const frameWin = frame()!.contentWindow!;

    frameWin.dispatchEvent(new Event('afterprint'));

    expect(frame()).toBeNull();
    expect(document.title).toBe('eZAZI');
    /* The fallback cleanup a minute later is a no-op. */
    await vi.advanceTimersByTimeAsync(60_000);
    expect(document.title).toBe('eZAZI');
  });

  it('removes the frame after a minute if printing never reports back', async () => {
    const { done } = startPrint();
    await vi.advanceTimersByTimeAsync(500);
    await done;

    await vi.advanceTimersByTimeAsync(60_000);

    expect(frame()).toBeNull();
    expect(document.title).toBe('eZAZI');
  });

  it('logs a failed print and cleans up', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { done } = startPrint(() => {
      throw new Error('blocked');
    });

    await vi.advanceTimersByTimeAsync(500);
    await done;

    expect(error).toHaveBeenCalledWith(
      'Failed to print Delivery Outcome Report',
      expect.any(Error)
    );
    expect(frame()).toBeNull();
    expect(document.title).toBe('eZAZI');
  });

  it('gives up quietly when the frame has no window', async () => {
    vi.spyOn(
      HTMLIFrameElement.prototype,
      'contentWindow',
      'get'
    ).mockReturnValue(null);

    await printHtml(OPTIONS);

    expect(frame()).toBeNull();
    expect(document.title).toBe('eZAZI');
  });
});

describe('documentStylesheets', () => {
  it("lists the page's <style> and stylesheet <link> tags, nothing else", () => {
    const added = [
      Object.assign(document.createElement('style'), {
        textContent: '.p-6 { padding: 1.5rem; }',
      }),
      Object.assign(document.createElement('link'), {
        rel: 'stylesheet',
        href: '/assets/index.css',
      }),
      Object.assign(document.createElement('link'), {
        rel: 'icon',
        href: '/favicon.ico',
      }),
    ];
    document.head.append(...added);
    try {
      const head = documentStylesheets();

      expect(head).toContain('<style>.p-6 { padding: 1.5rem; }</style>');
      expect(head).toContain('href="/assets/index.css"');
      expect(head).not.toContain('favicon');
    } finally {
      added.forEach(node => node.remove());
    }
  });
});
