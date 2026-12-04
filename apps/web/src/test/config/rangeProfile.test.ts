import { getRangeProfileIds } from '@ezazi/clinical-rules';
import { describe, expect, it } from 'vitest';
import { CLIENT_ID } from '../../config/clients';
import { CLIENT_REGISTRY } from '../../config/clients/registry';
import {
  RANGE_PROFILE,
  RANGE_PROFILE_BY_CLIENT,
  rangeProfileFor,
} from '../../config/rangeProfile';

/* The web twin of apps/mobile's core/config/__tests__/rangeProfile.test.ts. */
describe('validation range profile per client', () => {
  it('maps every registered client to a profile the package has', () => {
    for (const clientId of Object.keys(CLIENT_REGISTRY)) {
      expect(getRangeProfileIds()).toContain(rangeProfileFor(clientId));
    }
  });

  it('maps no client that is not registered', () => {
    expect(Object.keys(RANGE_PROFILE_BY_CLIENT).sort()).toEqual(
      Object.keys(CLIENT_REGISTRY).sort()
    );
  });

  it('gives each client its own profile', () => {
    expect(rangeProfileFor('default')).toBe('default');
    expect(rangeProfileFor('nepal')).toBe('nepal');
  });

  it('picks the build client automatically', () => {
    expect(RANGE_PROFILE).toBe(rangeProfileFor(CLIENT_ID));
  });

  it('refuses a client with no profile instead of guessing', () => {
    expect(() => rangeProfileFor('unknown')).toThrow(
      'No validation range profile for client "unknown"'
    );
  });
});
