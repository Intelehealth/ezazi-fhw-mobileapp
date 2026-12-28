import { DECISION_PENDING_SET, STAGE1_OUTCOME } from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import { DECISION_PENDING, VISIT_READ_STATUS } from '@/core/db/constants/visit';
import { encounterRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { scanVisit } from '@/core/services/cardGeneration/scan';
import { resetDeliveryFormGate } from '@/core/services/cardGeneration/deliveryFormGate';
import { utcIsoTimestamp } from '@/core/utils/datetime';

import { captureSos, endStage1 } from '../labourRepository';

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

// The mobile app has no @types/node: the two Node modules the source scan needs are typed here, by hand.
declare const __dirname: string;
declare const require: (id: string) => unknown;
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs') as { readFileSync(file: string, encoding: 'utf8'): string };
const path = require('path') as { resolve(...parts: string[]): string };
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * DB_CONVENTIONS section 3 (2026-12-11): a child row (obs, visit attribute) is written through `core/useCases`, which
 * marks its parent for sync in the same transaction. Moved there 2026-12-28 for the labour repository and the card
 * scan; what is written is unchanged. These tests pin the parent flags and the Android "unchanged, do nothing" rules.
 */

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const MINUTE = 60_000;

type Row = Record<string, unknown>;

describe('labour child-row writes go through core/useCases', () => {
  let ctx: TestDb;
  let db: DbHandle;

  const one = (sql: string, ...params: unknown[]): Row | undefined => {
    const statement = ctx.client.prepare(sql);
    statement.bind(params as never[]);
    const row = statement.step() ? (statement.getAsObject() as Row) : undefined;
    statement.free();
    return row;
  };
  const visitSync = () => one('SELECT sync FROM tbl_visit WHERE uuid = ?', DEV_VISIT_UUID)?.sync;
  const attr = (type: string) =>
    one('SELECT value, sync FROM tbl_visit_attribute WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?', DEV_VISIT_UUID, type);
  /** As after a push: the visit and the given attribute sent, so any new flag shows. */
  const markSent = (attributeType: string, value?: string) => {
    ctx.client.run('UPDATE tbl_visit SET sync = 1 WHERE uuid = ?', [DEV_VISIT_UUID]);
    ctx.client.run(
      `UPDATE tbl_visit_attribute SET sync = 1${value === undefined ? '' : ', value = ?'} WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?`,
      value === undefined ? [DEV_VISIT_UUID, attributeType] : [value, DEV_VISIT_UUID, attributeType],
    );
  };

  beforeEach(async () => {
    resetDeliveryFormGate();
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: NOW }, tx), db);
  });
  afterEach(() => {
    resetDeliveryFormGate();
    ctx.close();
  });

  describe('Decision Pending on an End Stage (Android updateVisitDecisionPendingFlag)', () => {
    it('already "false": the row is left alone and keeps its sent flag', () => {
      markSent(DECISION_PENDING, 'false');
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db).kind).toBe('startStage2');
      expect(attr(DECISION_PENDING)).toEqual({ value: 'false', sync: 1 });
    });

    it('"true": cleared to "false", and the row and its visit are marked for sync', () => {
      markSent(DECISION_PENDING, 'true');
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db).kind).toBe('startStage2');
      expect(attr(DECISION_PENDING)).toEqual({ value: 'false', sync: 0 });
      expect(visitSync()).toBe(0);
    });
  });

  it('a completion: VISIT_COMPLETE and its obs marked for sync, modified_date still NULL (Android), visit and read mark too', () => {
    markSent(VISIT_READ_STATUS);
    expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db).kind).toBe('completeVisit');

    const completeUuid = encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!;
    // The obs write marks this encounter again; that flips only `sync`, never the date Android leaves empty.
    expect(one('SELECT sync, modified_date FROM tbl_encounter WHERE uuid = ?', completeUuid)).toEqual({ sync: 0, modified_date: null });
    expect(one('SELECT COUNT(*) AS n FROM tbl_obs WHERE encounteruuid = ? AND sync = 0', completeUuid)?.n).toBeGreaterThan(0);
    expect(one('SELECT COUNT(*) AS n FROM tbl_obs WHERE encounteruuid = ? AND sync = 1', completeUuid)?.n).toBe(0);
    expect(attr(VISIT_READ_STATUS)?.sync).toBe(0);
    expect(visitSync()).toBe(0);
  });

  it('an SOS: the encounter and its SOS_STAGE_HOUR label are both marked for sync', () => {
    const result = captureSos(DEV_VISIT_UUID, WRITER, NOW, db);
    expect(result.kind).toBe('created');
    if (result.kind !== 'created') return;
    expect(one('SELECT sync FROM tbl_encounter WHERE uuid = ?', result.encounterUuid)?.sync).toBe(0);
    expect(one('SELECT COUNT(*) AS n FROM tbl_obs WHERE encounteruuid = ? AND sync = 0', result.encounterUuid)?.n).toBe(1);
  });

  describe('Decision Pending from the card scan', () => {
    const reachDecisionPending = () =>
      transact((tx) => {
        writeCard(
          { visitUuid: DEV_VISIT_UUID, cardName: 'Stage2_Hour5_4', encounterTime: utcIsoTimestamp(NOW - MINUTE), privacyNoticeValue: 'true', marker: 'NORMAL' },
          WRITER,
          tx,
        );
      }, db);

    it('set: the row and the visit are marked for sync, and it is counted', () => {
      reachDecisionPending();
      markSent(DECISION_PENDING, 'false');
      expect(scanVisit(DEV_VISIT_UUID, WRITER, NOW + 301 * MINUTE, db).decisionPendingSet).toBe(1);
      expect(attr(DECISION_PENDING)).toEqual({ value: DECISION_PENDING_SET, sync: 0 });
      expect(visitSync()).toBe(0);
    });

    it('already set: nothing is written, flagged or counted', () => {
      reachDecisionPending();
      expect(scanVisit(DEV_VISIT_UUID, WRITER, NOW + 301 * MINUTE, db).decisionPendingSet).toBe(1);
      markSent(DECISION_PENDING);
      expect(scanVisit(DEV_VISIT_UUID, WRITER, NOW + 302 * MINUTE, db).decisionPendingSet).toBe(0);
      expect(attr(DECISION_PENDING)).toEqual({ value: DECISION_PENDING_SET, sync: 1 });
      expect(visitSync()).toBe(1);
    });
  });

  describe('source scan: no new direct child-row writer', () => {
    // Writers with no use case yet. They stay until the module owner adds one (2026-12-28):
    // rewriteCardObs and markVoided (card edit), insertMissedEncounterMarker (the missed marker; Android does not
    // mark its encounter, so moving it would change what is sent).
    const NO_USE_CASE_YET = new Set(['rewriteCardObs', 'markVoided', 'insertMissedEncounterMarker']);
    const READ = /^(find|get|list|has|count|is|read)/;
    const FILES = ['../labourRepository.ts', '../../../../core/services/cardGeneration/scan.ts'];

    it.each(FILES)('%s', (file) => {
      const source = fs.readFileSync(path.resolve(__dirname, file), 'utf8');
      const writers = [...source.matchAll(/\b(?:obsRepo|visitAttributeRepo|patientAttributeRepo)\.(\w+)\(/g)]
        .map((match) => match[1])
        .filter((name) => !READ.test(name) && !NO_USE_CASE_YET.has(name));
      expect(writers).toEqual([]);
    });
  });
});
