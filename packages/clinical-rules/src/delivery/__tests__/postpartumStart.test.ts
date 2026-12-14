import { describe, it, expect } from 'vitest';
import { getPostpartumStart } from '../postpartumStart';
import { NOW } from './fixtures';

describe('getPostpartumStart (DeliveryDetailsRepository 16-44)', () => {
  it('starts Android’s Stage3_Hour1_1 with the NORMAL marker, Decision Pending false and VISIT_RISK 0', () => {
    expect(getPostpartumStart(NOW)).toEqual({
      cardName: 'Stage3_Hour1_1',
      encounterTime: '2026-12-09 10:30:15',
      marker: 'NORMAL',
      privacyNoticeValue: 'true',
      decisionPending: 'false',
      visitRisk: '0',
    });
  });
  it('rejects a non-finite clock', () => {
    expect(() => getPostpartumStart(Number.NaN)).toThrow();
  });
});
