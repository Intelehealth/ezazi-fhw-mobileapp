import type { ApiResult } from '@ezazi/api-client';

import type { DbHandle } from '@/core/db/tx';

import type { PullData } from './models/pull/pullDto';
import { savePullData } from './savePullData';

const FIRST_PAGE = 0;
/** The server's "no more pages" (`PullData.pageNo` in `pullDto.ts`). */
const NO_MORE_PAGES = -1;

export type FetchPullPage = (pageNo: number) => Promise<ApiResult<PullData>>;

export async function pullAllPages(fetchPage: FetchPullPage, on: DbHandle): Promise<void> {
  let pageNo = FIRST_PAGE;
  for (;;) {
    const result = await fetchPage(pageNo);
    if (!result.ok) throw result.error; // pages already saved stay
    const page = result.data;
    const next = page.pageNo ?? NO_MORE_PAGES; // no pageNo = last page, like -1
    const last = next === NO_MORE_PAGES;
    savePullData(page, last ? (page.pullexecutedtime ?? null) : null, on);
    if (last) return;
    if (next <= pageNo) throw new Error(`[sync] pull page ${pageNo} pointed back at page ${next}`);
    pageNo = next;
  }
}
