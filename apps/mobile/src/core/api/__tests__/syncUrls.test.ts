import { PULL_EPOCH } from '@/core/db/schema';

jest.mock('@/core/config/env', () => ({
  env: { SERVER_URL: 'https://erevamp.intelehealth.org' },
}));

import { pullDataUrl, pushDataUrl } from '../syncUrls';

/**
 * Neither address can be seen working until a device run, so both are pinned
 * here, character for character. The pull is the request Arpan ran himself.
 */

describe('pullDataUrl', () => {
  it('builds the first-sync route exactly as Arpan ran it', () => {
    // Pinned on 2026-11-16 against the request that produced our archive.
    expect(pullDataUrl('loc-1', PULL_EPOCH, 0)).toBe(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/pull/pulldata/loc-1/2006-08-22%2022:21:48/0/1000',
    );
  });

  it('drops the sentinel trailing space instead of sending it before the page', () => {
    const url = pullDataUrl('loc-1', PULL_EPOCH, 0);

    expect(url).not.toContain('%20/0/');
  });

  it('escapes the space inside the cursor but not its colons', () => {
    // encodeURIComponent would escape the colons too and change the path.
    const url = pullDataUrl('loc-1', PULL_EPOCH, 0);

    expect(url).not.toContain('%3A');
    expect(url).not.toContain(' ');
  });

  it('carries a server cursor and the page it was asked for', () => {
    expect(pullDataUrl('loc-1', '2026-12-02 16:44:49', 3)).toBe(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/pull/pulldata/loc-1/2026-12-02%2016:44:49/3/1000',
    );
  });
});

describe('pushDataUrl', () => {
  it('is the bare push address, with no location and no time', () => {
    expect(pushDataUrl()).toBe(
      'https://erevamp.intelehealth.org/EMR-Middleware/webapi/push/pushdata',
    );
  });
});
