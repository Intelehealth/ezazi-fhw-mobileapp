import { describe, expect, it, vi } from 'vitest';
import {
  PARTOGRAM_PRINTABLE_WIDTH_PX,
  PARTOGRAM_PRINT_CSS,
  printPartogram,
} from '../../../../modules/dashboard/elcg/elcg.print';
import { printHtml } from '../../../../utils/print-html';

/* The frame mechanics have their own suite (print-html.test.ts). */
vi.mock('../../../../utils/print-html', async importOriginal => ({
  ...(await importOriginal<object>()),
  printHtml: vi.fn().mockResolvedValue(undefined),
}));

describe('printPartogram', () => {
  it('prints the guide table as "Partogram", landscape and scaled to the page', async () => {
    const appStyles = document.createElement('style');
    appStyles.textContent = '.border-black { border-color: #000; }';
    document.head.append(appStyles);
    const table = document.createElement('table');
    table.id = 'partogram-print-table';
    table.className = 'border border-black';
    table.innerHTML = '<tbody><tr><td>Pulse</td></tr></tbody>';

    try {
      await printPartogram(table);
    } finally {
      appStyles.remove();
    }

    expect(printHtml).toHaveBeenCalledWith({
      title: 'Partogram',
      /* The app's own styles, so the table prints as on screen. */
      head: expect.stringContaining('.border-black { border-color: #000; }'),
      css: PARTOGRAM_PRINT_CSS,
      html: table.outerHTML,
      frameWidthPx: 1400,
      fitWidthPx: PARTOGRAM_PRINTABLE_WIDTH_PX,
    });
  });

  it('prints nothing until the guide has rendered', async () => {
    vi.mocked(printHtml).mockClear();

    await printPartogram(null);

    expect(printHtml).not.toHaveBeenCalled();
  });

  it("uses helper.service.ts's landscape page, printable width and print rules", () => {
    /* (297mm - 2 × 5mm) at 96 CSS px per inch. */
    expect(PARTOGRAM_PRINTABLE_WIDTH_PX).toBeCloseTo(1084.72, 2);
    expect(PARTOGRAM_PRINT_CSS).toContain(
      '@page { size: landscape; margin: 5mm; }'
    );
    expect(PARTOGRAM_PRINT_CSS).toContain('print-color-adjust: exact');
    expect(PARTOGRAM_PRINT_CSS).toContain(
      '#print-root button { display: none !important; }'
    );
    /* Clean page breaks: a breakable root, rows and sections kept whole. */
    expect(PARTOGRAM_PRINT_CSS).toContain(
      '#print-root { width: max-content; }'
    );
    expect(PARTOGRAM_PRINT_CSS).not.toContain('inline-block');
    expect(PARTOGRAM_PRINT_CSS).toContain(
      '#print-root tr, #print-root tbody { break-inside: avoid; }'
    );
  });
});
