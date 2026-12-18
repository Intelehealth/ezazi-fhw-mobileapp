import { describe, expect, it, vi } from 'vitest';
import {
  POSTPARTUM_PRINT_CSS,
  printPostpartumReport,
} from '../../../../modules/dashboard/postpartum-report/postpartum-report.print';
import { printHtml } from '../../../../utils/print-html';

/* The frame mechanics have their own suite (print-html.test.ts). */
vi.mock('../../../../utils/print-html', () => ({
  printHtml: vi.fn().mockResolvedValue(undefined),
}));

describe('printPostpartumReport', () => {
  it("prints the content's markup as the Delivery Outcome Report", async () => {
    const content = document.createElement('div');
    content.innerHTML = '<table id="stage3-print-table"></table>';

    await printPostpartumReport(content);

    expect(printHtml).toHaveBeenCalledWith({
      title: 'Delivery Outcome Report',
      css: POSTPARTUM_PRINT_CSS,
      html: '<table id="stage3-print-table"></table>',
    });
  });

  it("styles the printout as stage3.component.ts's printStage3Native() does", () => {
    expect(POSTPARTUM_PRINT_CSS).toContain(
      'th, td { border: 1px solid #000; padding: 5px 7px; font-size: 11px;'
    );
    expect(POSTPARTUM_PRINT_CSS).toContain(
      '.sos-col-header { background: #d32f2f !important; color: #fff !important;'
    );
    expect(POSTPARTUM_PRINT_CSS).toContain(
      '@media print { @page { size: portrait; margin: 5mm; } }'
    );
  });

  it('prints the SOS column headers red even without "Background graphics"', () => {
    const sosRule = POSTPARTUM_PRINT_CSS.match(
      /\.sos-col-header \{[^}]*\}/
    )![0];

    expect(sosRule).toContain('background: #d32f2f');
    expect(sosRule).toContain('-webkit-print-color-adjust: exact');
    expect(sosRule).toContain('print-color-adjust: exact');
  });
});
