import { openChunkReader } from '../chunkReader';

/**
 * The reader is a thin wrapper over one expo-file-system handle. What matters
 * is that it opens read-only, passes the length straight through, and releases
 * the handle.
 */

const mockReadBytes = jest.fn();
const mockClose = jest.fn();
const mockOpen = jest.fn();

jest.mock('expo-file-system', () => ({
  FileMode: { ReadOnly: 'r' },
  File: class {
    open(mode: string) {
      mockOpen(mode);
      return { readBytes: mockReadBytes, close: mockClose };
    }
  },
}));

const PATH = 'file:///document/sync/archive.zip';

describe('openChunkReader', () => {
  beforeEach(() => {
    mockReadBytes.mockReset();
    mockClose.mockReset();
    mockOpen.mockReset();
  });

  it('opens the file read-only', () => {
    openChunkReader(PATH);

    expect(mockOpen).toHaveBeenCalledWith('r');
  });

  it('asks the opened file for the bytes it was asked for', () => {
    const bytes = new Uint8Array([1, 2, 3]);
    mockReadBytes.mockReturnValue(bytes);
    const reader = openChunkReader(PATH);

    expect(reader.read(64)).toBe(bytes);
    expect(mockReadBytes).toHaveBeenCalledWith(64);
  });

  it('releases the opened file', () => {
    const reader = openChunkReader(PATH);

    reader.close();

    expect(mockClose).toHaveBeenCalledTimes(1);
  });
});
