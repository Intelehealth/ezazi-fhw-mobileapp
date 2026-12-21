import { env } from '@/core/config/env';

/** Page 0: the first-sync zip is asked for as the first page. */
export const FIRST_PULL_PAGE = 0;
/** Rows per page. The URL Arpan checked in Postman on 2026-12-11 asks for 1000. */
export const PULL_PAGE_SIZE = 1000;

/** GET. Here the cursor is a middle segment; in the legacy it is the last (SyncDAO.java:203). */
export function pullDataUrl(locationUuid: string, cursor: string, pageNo: number): string {
  // trim: the stored epoch ends in a space, which would land as %20 before the page.
  // encodeURI, not encodeURIComponent: the cursor's colons must stay as they are.
  const watermark = encodeURI(cursor.trim());
  return `${env.SERVER_URL}/EMR-Middleware/webapi/pull/pulldata/${locationUuid}/${watermark}/${String(pageNo)}/${String(PULL_PAGE_SIZE)}`;
}

/** POST. No location, no time, no query string (SyncDAO.java:440). */
export function pushDataUrl(): string {
  return `${env.SERVER_URL}/EMR-Middleware/webapi/push/pushdata`;
}
