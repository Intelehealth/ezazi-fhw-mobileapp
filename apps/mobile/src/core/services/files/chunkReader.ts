import { File, FileMode } from 'expo-file-system';

export interface ChunkReader {
  /** Up to `length` bytes; an empty array at the end of the file. */
  read(length: number): Uint8Array;
  close(): void;
}

export function openChunkReader(path: string): ChunkReader {
  const opened = new File(path).open(FileMode.ReadOnly);
  return { read: (length) => opened.readBytes(length), close: () => opened.close() };
}
