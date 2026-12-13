import { strFromU8, Unzip, UnzipInflate } from 'fflate';

import { appStateRepo } from '@/core/db/repositories';
import { transact, type DbHandle } from '@/core/db/tx';
import { openChunkReader, type ChunkReader } from '@/core/services/files/chunkReader';
import {
  PULL_LIST_READERS,
  type PullData,
  type PullListKey,
  type RawRow,
} from '@/core/sync/models/pull/pullDto';

import { savePullData } from './savePullData';
import { streamJsonArray } from './streamJsonArray';

/** Bytes per read. */
export const ARCHIVE_CHUNK_BYTES = 64 * 1024;
/** `PK\x03\x04`: a cut-off download or an error page fails here, not mid-parse. */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
/** About one frame: the read loop yields this often so the UI can draw. */
const YIELD_AFTER_MS = 16;

const isPullListKey = (name: string): name is PullListKey =>
  Object.prototype.hasOwnProperty.call(PULL_LIST_READERS, name);

export async function readPullArchive(path: string, on: DbHandle): Promise<void> {
  const reader = openChunkReader(path);
  const cursorParts: string[] = [];
  try {
    const unzip = new Unzip();
    unzip.register(UnzipInflate); // every server entry is deflated
    unzip.onfile = (entry) => {
      // Drained, not skipped, and started here: otherwise fflate buffers it.
      const key = entry.name.replace(/\.json$/, '');
      if (entry.name === 'pullexecutedtime.json') {
        entry.ondata = (error, data) => {
          if (error) throw error;
          cursorParts.push(strFromU8(data));
        };
      } else if (isPullListKey(key)) {
        const stream = streamJsonArray<RawRow>(entry.name, (batch) => {
          const page: PullData = {};
          page[key] = batch;
          savePullData(page, null, on); // the cursor moves last (PULL-7)
        });
        entry.ondata = (error, data, final) => {
          if (error) throw error;
          if (data.length > 0) stream.write(data);
          if (final) stream.end();
        };
      } else {
        entry.ondata = (error) => {
          if (error) throw error;
        };
      }
      entry.start();
    };
    await pump(reader, unzip);
  } finally {
    reader.close();
  }

  const cursor: unknown = cursorParts.length > 0 ? JSON.parse(cursorParts.join('')) : null;
  if (typeof cursor !== 'string' || cursor === '') {
    throw new Error('[sync] pullexecutedtime.json is missing or not a time');
  }
  transact((tx) => appStateRepo.setPullCursor(cursor, tx), on);
}

async function pump(reader: ChunkReader, unzip: Unzip): Promise<void> {
  let chunk = reader.read(ARCHIVE_CHUNK_BYTES);
  if (ZIP_SIGNATURE.some((byte, i) => chunk[i] !== byte)) {
    throw new Error('[sync] archive is not a zip — a truncated download or an error page');
  }
  let lastYield = Date.now();
  while (chunk.length > 0) {
    unzip.push(chunk, false);
    if (Date.now() - lastYield >= YIELD_AFTER_MS) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      lastYield = Date.now();
    }
    chunk = reader.read(ARCHIVE_CHUNK_BYTES);
  }
  unzip.push(new Uint8Array(0), true);
}
