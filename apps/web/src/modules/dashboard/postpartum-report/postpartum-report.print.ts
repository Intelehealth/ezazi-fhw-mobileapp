import { printHtml } from '../../../utils/print-html';

/* The printed document's title — stage3.component.ts's reportTitle. */
export const POSTPARTUM_PRINT_TITLE = 'Delivery Outcome Report';

/*
 * stage3.component.ts's printStage3Native() stylesheet, rule for rule. The
 * printed markup carries the class hooks it targets (delivery-outcome,
 * param-label, obs-chip, alert-value, sos-col-header, …) next to its
 * Tailwind classes, since the app's own styles do not reach the print frame.
 * Two differences: `td.param-label` is `.param-label`, as the grid's row
 * labels are <th> cells here; and the SOS column header forces its red
 * background into the printout (print-color-adjust).
 */
export const POSTPARTUM_PRINT_CSS = [
  '* { box-sizing: border-box; }',
  'body { margin: 0; padding: 8px; font-family: Arial, sans-serif; }',
  'table { border-collapse: collapse; }',
  'th, td { border: 1px solid #000; padding: 5px 7px; font-size: 11px; text-align: center; vertical-align: middle; word-wrap: break-word; }',
  '.delivery-outcome { margin-bottom: 12px; }',
  '.delivery-outcome td { white-space: normal; }',
  '.delivery-outcome td.amtsl-medication-cell { white-space: pre-line; }',
  '.page-title-row td, .delivery-title-row td { font-weight: bold; }',
  'td span { font-weight: bold; }',
  '.section-header-row td { background: #c8e6c9; font-weight: bold; text-align: left; }',
  '.param-label { text-align: left; min-width: 160px; font-weight: bold; }',
  '.obs-chip { background: #e3f2fd; border-radius: 3px; padding: 1px 3px; margin: 1px; display: inline-block; }',
  '.alert-value { color: #d32f2f; background: #ffebee; border-radius: 4px; }',
  '.sos-badge { display: inline-block; margin-left: 4px; padding: 1px 6px; font-size: 10px; font-weight: 700; color: #fff; background: #d32f2f; border-radius: 8px; letter-spacing: 0.5px; }',
  /*
   * Browsers drop background colours when printing unless told otherwise —
   * without print-color-adjust the SOS columns print grey, not red.
   */
  '.sos-col-header { background: #d32f2f !important; color: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
  '.sos-col-header .time-label, .sos-col-header small { color: #fff !important; }',
  'table { width: 100%; table-layout: auto; }',
  '.table-responsive { overflow: visible !important; }',
  '#stage3-print-table { width: auto; table-layout: auto; }',
  '@media print { @page { size: portrait; margin: 5mm; } }',
].join(' ');

/*
 * Prints the report's delivery outcome and monitoring grid — the
 * `#stage3-print-content` block; the decision history is not printed.
 */
export function printPostpartumReport(content: HTMLElement): Promise<void> {
  return printHtml({
    title: POSTPARTUM_PRINT_TITLE,
    css: POSTPARTUM_PRINT_CSS,
    html: content.innerHTML,
  });
}
