import { documentStylesheets, printHtml } from '../../../utils/print-html';

/* helper.service.ts's printPartogramNative() default title. */
export const PARTOGRAM_PRINT_TITLE = 'Partogram';

/* printHtmlNative()'s frame width, wider than the reports' for the guide's many columns. */
const PARTOGRAM_FRAME_WIDTH_PX = 1400;

/* Landscape A4 less the 5mm margins, in CSS pixels — PRINTABLE_WIDTH_PX. */
export const PARTOGRAM_PRINTABLE_WIDTH_PX = ((297 - 10) * 96) / 25.4;

/*
 * The print-only rules of helper.service.ts's partogramPrintCss. The rest of
 * that stylesheet restyles Angular's Bootstrap markup to look as on screen;
 * here the guide's own (Tailwind) styles are copied into the frame instead
 * (documentStylesheets()), so the printout matches the screen as it is.
 * Unlike Angular's, a guide taller than a page breaks cleanly between
 * sections rather than mid-row (see also print-html.ts's fitToWidth()).
 */
export const PARTOGRAM_PRINT_CSS = [
  /* Background colours (alert cells, SOS columns) print without "Background graphics". */
  '* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
  "body { margin: 0; padding: 0; font-family: 'DM Sans', Arial, sans-serif; }",
  /*
   * Shrink-wraps the guide, so its width can be measured and scaled to the
   * page. Not helper.service.ts's inline-block: browsers print an
   * inline-block as one unbreakable box and clip it at the page end.
   */
  '#print-root { width: max-content; }',
  /* The guide's natural width, not squeezed to the frame's. */
  '#print-root table { width: max-content !important; }',
  /*
   * Page breaks fall between rows, and between the guide's sections (one
   * <tbody> each) — never through a row, nor through a section and its
   * rotated title, while it fits on a page.
   */
  '#print-root tr, #print-root tbody { break-inside: avoid; }',
  /* The cells' "View" buttons — partogramPrintCss hides the icon buttons. */
  '#print-root button { display: none !important; }',
  '@media print { @page { size: landscape; margin: 5mm; } html, body { margin: 0; padding: 0; } }',
].join(' ');

/*
 * Prints the WHO Labour Care Guide table — partogram.component.ts's
 * printPartogram() → helper.service.ts's printPartogramNative(): the table
 * alone, in landscape, scaled down to fit the page's width. Nothing to print
 * until the guide has rendered.
 */
export async function printPartogram(
  table: HTMLTableElement | null
): Promise<void> {
  if (!table) return;
  await printHtml({
    title: PARTOGRAM_PRINT_TITLE,
    head: documentStylesheets(),
    css: PARTOGRAM_PRINT_CSS,
    html: table.outerHTML,
    frameWidthPx: PARTOGRAM_FRAME_WIDTH_PX,
    fitWidthPx: PARTOGRAM_PRINTABLE_WIDTH_PX,
  });
}
