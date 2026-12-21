import { strToU8 } from 'fflate';

import { streamJsonArray } from '../streamJsonArray';

/**
 * One streamed JSON array. What matters is that rows arrive whole however the
 * bytes are cut, that a full batch is handed over during `write`, and that a
 * broken file names the entry it came from.
 */

interface Row {
  id: string;
  name: string;
}

const LABEL = 'patientlist.json';

/** Collects every batch, so both the batching and the rows can be read back. */
function collector() {
  const batches: Row[][] = [];
  return { batches, onBatch: (rows: Row[]) => batches.push(rows) };
}

describe('streamJsonArray', () => {
  it('hands over the rows of a small array at end()', () => {
    const { batches, onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);

    stream.write(strToU8('[{"id":"row-1","name":"Asha"},{"id":"row-2","name":"Rita"}]'));
    expect(batches).toHaveLength(0);

    stream.end();

    expect(batches).toEqual([
      [
        { id: 'row-1', name: 'Asha' },
        { id: 'row-2', name: 'Rita' },
      ],
    ]);
  });

  it('keeps a multi-byte character whole when the bytes are cut anywhere', () => {
    const { batches, onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);
    const bytes = strToU8('[{"id":"row-1","name":"कखग"},{"id":"row-2","name":"Rita"}]');

    for (const byte of bytes) stream.write(new Uint8Array([byte]));
    stream.end();

    expect(batches).toEqual([
      [
        { id: 'row-1', name: 'कखग' },
        { id: 'row-2', name: 'Rita' },
      ],
    ]);
  });

  it('flushes a full batch during write, not at the end', () => {
    const { batches, onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch, 2);
    const rows = [1, 2, 3, 4, 5].map((n) => ({ id: `row-${String(n)}`, name: 'Asha' }));

    stream.write(strToU8(JSON.stringify(rows)));
    expect(batches.map((batch) => batch.length)).toEqual([2, 2]);

    stream.end();

    expect(batches.map((batch) => batch.length)).toEqual([2, 2, 1]);
    expect(batches.flat()).toEqual(rows);
  });

  it('hands over no batch for an empty array', () => {
    const { batches, onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);

    stream.write(strToU8('[]'));
    stream.end();

    expect(batches).toHaveLength(0);
  });

  it('does not throw when the parser already ended itself', () => {
    const { onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);

    stream.write(strToU8('[{"id":"row-1","name":"Asha"}]'));

    expect(() => {
      stream.end();
    }).not.toThrow();
  });

  it('names the entry when the bytes stop part-way through a row', () => {
    const { onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);

    stream.write(strToU8('[{"id":"row-1"'));

    expect(() => {
      stream.end();
    }).toThrow(new RegExp(`\\[sync\\] ${LABEL}`));
  });

  it('names the entry when the bytes are not JSON at all', () => {
    const { onBatch } = collector();
    const stream = streamJsonArray<Row>(LABEL, onBatch);

    expect(() => {
      stream.write(strToU8('<html>504 Gateway Timeout</html>'));
    }).toThrow(new RegExp(`\\[sync\\] ${LABEL}`));
  });
});
