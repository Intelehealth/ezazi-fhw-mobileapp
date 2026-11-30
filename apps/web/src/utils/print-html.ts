/* How long the frame may wait for its fonts before printing anyway. */
const FONT_TIMEOUT_MS = 2000;
/* Settle time after the fonts load, so the layout is complete. */
const FONT_SETTLE_MS = 150;
/* Without a font-loading API, a fixed wait instead. */
const NO_FONT_API_WAIT_MS = 500;
/* The frame goes even if `afterprint` never fires. */
const CLEANUP_TIMEOUT_MS = 60_000;
const DEFAULT_FRAME_WIDTH_PX = 1200;

export interface PrintHtmlOptions {
  /* The printed document's title — also the tab title while printing, which browsers offer as the PDF name. */
  title: string;
  /* The print stylesheet: the app's own styles do not reach the frame. */
  css: string;
  /* The markup to print, usually an element's innerHTML. */
  html: string;
  /* More <head> markup, before `css` — e.g. documentStylesheets(). */
  head?: string;
  /* The frame's width, which the content lays out in. */
  frameWidthPx?: number;
  /*
   * Shrinks content wider than this many CSS pixels to fit across the page
   * (helper.service.ts's printHtmlNative() scale-to-fit).
   */
  fitWidthPx?: number;
}

/*
 * The page's own stylesheets, as <head> markup for a print frame — so markup
 * styled with the app's (Tailwind) classes prints as it shows on screen.
 */
export function documentStylesheets(): string {
  return Array.from(
    document.head.querySelectorAll('style, link[rel="stylesheet"]'),
    node => node.outerHTML
  ).join('');
}

/*
 * Scales the print root down to `fitWidthPx` when it is wider. CSS `zoom`
 * rather than helper.service.ts's `transform: scale()`: a transform only
 * shrinks the painting, so the browser paginates the full-size layout and
 * slices the shrunken picture mid-row at each page end; zoom shrinks the
 * layout itself, so pages break between rows.
 */
function fitToWidth(root: HTMLElement, fitWidthPx: number) {
  const contentWidth = root.scrollWidth;
  if (contentWidth <= fitWidthPx) return;
  root.style.setProperty('zoom', String(fitWidthPx / contentWidth));
}

/* Resolves once the frame's fonts are ready, or after a timeout. */
function waitForFonts(frameDoc: Document): Promise<void> {
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const fonts = (frameDoc as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.ready) {
      void fonts.ready.then(() => setTimeout(finish, FONT_SETTLE_MS));
      setTimeout(finish, FONT_TIMEOUT_MS);
    } else {
      setTimeout(finish, NO_FONT_API_WAIT_MS);
    }
  });
}

/*
 * Prints `html` through the browser's own print dialog — the Angular app's
 * printStage3Native() and helper.service.ts's printHtmlNative(): the markup
 * is written into a hidden, off-screen iframe with its own stylesheet, so
 * only it prints, at a real size so wide tables lay out properly. The tab is
 * titled `title` while printing, and the frame is removed after printing (or
 * after a minute, whichever is first).
 */
export async function printHtml({
  title,
  css,
  html,
  head = '',
  frameWidthPx = DEFAULT_FRAME_WIDTH_PX,
  fitWidthPx,
}: PrintHtmlOptions): Promise<void> {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  /* Off-screen but with a real size so the content lays out and measures correctly. */
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${frameWidthPx}px;height:1600px;border:0;`;
  document.body.appendChild(iframe);

  const frameWin = iframe.contentWindow;
  const frameDoc = frameWin?.document;
  if (!frameWin || !frameDoc) {
    iframe.remove();
    return;
  }

  frameDoc.open();
  frameDoc.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>${head}<style>${css}</style></head><body><div id="print-root">${html}</div></body></html>`
  );
  frameDoc.close();

  const previousTitle = document.title;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = previousTitle;
    iframe.remove();
  };

  try {
    await waitForFonts(frameDoc);
    if (fitWidthPx) {
      fitToWidth(frameDoc.getElementById('print-root')!, fitWidthPx);
    }
    frameWin.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, CLEANUP_TIMEOUT_MS);

    document.title = title;
    frameWin.focus();
    frameWin.print();
  } catch (error) {
    console.error(`Failed to print ${title}`, error);
    cleanup();
  }
}
