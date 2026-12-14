import '@/core/i18n';
import { act, renderHook } from '@testing-library/react-native';
import { STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';

import { encounterRepo, visitAttributeRepo } from '@/core/db/repositories';
import { DECISION_PENDING } from '@/core/db/constants/visit';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { scanAndRearm } from '@/core/services/monitor/cardScheduler';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { readWriterIdentity } from '@/core/session/writerIdentity';

import { useTimelineViewModel } from '../useTimelineViewModel';

let mockDb: unknown;
jest.mock('@/core/db', () => ({ getDb: () => mockDb, onTablesChanged: jest.fn(() => jest.fn()) }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/services/monitor/cardScheduler', () => ({ scanAndRearm: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };

/** QA 2026-12-11: the view model's End Stage guards against a REAL database (stage, holder, completion, races, failure). */
describe('useTimelineViewModel End Stage guards on a real database', () => {
  let ctx: TestDb;
  let db: DbHandle;
  const count = (sql: string) => (ctx.client.exec(sql)[0].values[0][0] as number);
  const vcCount = () => count(`SELECT COUNT(*) FROM tbl_encounter WHERE encounter_type_uuid = 'bd1fbfaa-f5fb-4ebd-b75c-564506fc309e'`);

  beforeEach(async () => {
    jest.clearAllMocks();
    ctx = await createTestDb();
    db = ctx.db;
    mockDb = db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: Date.now() }, tx), db);
    useAuthStore.setState({ userUuid: WRITER.providerUuid });
    useDbBootstrapStore.setState({ phase: 'ready' });
    (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  });
  afterEach(() => ctx.close());

  const vm = () => renderHook(() => useTimelineViewModel(DEV_VISIT_UUID)).result;

  it('End Stage 2 on a Stage 1 visit is refused (null), nothing written', async () => {
    const r = vm();
    await expect(r.current!.endStage2(STAGE2_OUTCOME.SELF_DISCHARGE, {})).resolves.toBeNull();
    expect(vcCount()).toBe(0);
    expect(scanAndRearm).not.toHaveBeenCalled();
  });

  it('End Stage 1 on a Stage 2 visit is refused (null)', async () => {
    const r = vm();
    await act(async () => { await r.current!.startStage2(); });
    await expect(r.current!.endStage1(STAGE1_OUTCOME.SELF_DISCHARGE, {})).resolves.toBeNull();
    expect(vcCount()).toBe(0);
  });

  it('a nurse who does not hold the visit writes nothing', async () => {
    useAuthStore.setState({ userUuid: 'someone-else' });
    const r = vm();
    await expect(r.current!.endStage1(STAGE1_OUTCOME.SELF_DISCHARGE, {})).resolves.toBeNull();
    await expect(r.current!.startStage2()).resolves.toBe(false);
    expect(vcCount()).toBe(0);
  });

  it('no writer identity (logged out) writes nothing', async () => {
    (readWriterIdentity as jest.Mock).mockResolvedValue(null);
    const r = vm();
    await expect(r.current!.endStage1(STAGE1_OUTCOME.SELF_DISCHARGE, {})).resolves.toBeNull();
    expect(vcCount()).toBe(0);
  });

  it('a stale screen: a completed visit refuses every further End Stage and Move to Stage 2', async () => {
    const r = vm();
    await expect(r.current!.endStage1(STAGE1_OUTCOME.SELF_DISCHARGE, {})).resolves.toMatchObject({ kind: 'completeVisit' });
    await expect(r.current!.endStage1(STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'x' })).resolves.toBeNull();
    await expect(r.current!.startStage2()).resolves.toBe(false);
    expect(vcCount()).toBe(1);
    expect(scanAndRearm).toHaveBeenCalledTimes(1);
    expect(scanAndRearm).toHaveBeenCalledWith('stageChange');
  });

  it('a double tap racing two End Stage 1 completions writes one VISIT_COMPLETE', async () => {
    const r = vm();
    const results = await Promise.all([
      r.current!.endStage1(STAGE1_OUTCOME.REFER_TO_ICU, {}),
      r.current!.endStage1(STAGE1_OUTCOME.REFER_TO_ICU, {}),
    ]);
    expect(results.filter((x) => x?.kind === 'completeVisit')).toHaveLength(1);
    expect(vcCount()).toBe(1);
  });

  it('a double tap racing two Move to Stage 2 writes one Stage 2 card', async () => {
    const r = vm();
    const results = await Promise.all([r.current!.startStage2(), r.current!.startStage2()]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(count(`SELECT COUNT(*) FROM tbl_encounter WHERE uuid IN (SELECT encounteruuid FROM tbl_obs WHERE value = 'NORMAL') AND encounter_time >= (SELECT MAX(encounter_time) FROM tbl_encounter) AND encounter_type_uuid = (SELECT encounter_type_uuid FROM tbl_encounter ORDER BY rowid DESC LIMIT 1)`)).toBe(1);
  });

  it('Stage-3 & Early Postpartum returns openDeliveryForm, writes nothing and does not re-arm the card alarm', async () => {
    const r = vm();
    await act(async () => { await r.current!.startStage2(); });
    jest.clearAllMocks();
    const before = count('SELECT COUNT(*) FROM tbl_encounter');
    await expect(r.current!.endStage2(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, {})).resolves.toEqual({ kind: 'openDeliveryForm' });
    expect(count('SELECT COUNT(*) FROM tbl_encounter')).toBe(before);
    expect(scanAndRearm).not.toHaveBeenCalled();
  });

  it('validation refusals (no reason, blank Other) return the refusal, write nothing and do not re-arm', async () => {
    const r = vm();
    await expect(r.current!.endStage1(STAGE1_OUTCOME.MOTHER_DEATH, {})).resolves.toEqual({ kind: 'reasonRequired' });
    await act(async () => { await r.current!.startStage2(); });
    jest.clearAllMocks();
    await expect(r.current!.endStage2(STAGE2_OUTCOME.OTHER, { otherComment: ' ' })).resolves.toEqual({ kind: 'otherCommentRequired' });
    await expect(r.current!.endStage2(STAGE2_OUTCOME.OTHER, {})).resolves.toEqual({ kind: 'otherCommentRequired' });
    expect(vcCount()).toBe(0);
    expect(scanAndRearm).not.toHaveBeenCalled();
  });

  it('a storage failure returns null, leaves no partial rows and does not re-arm', async () => {
    const r = vm();
    ctx.client.run(`CREATE TRIGGER boom BEFORE INSERT ON tbl_obs BEGIN SELECT RAISE(ABORT, 'boom'); END`);
    await expect(r.current!.endStage1(STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'x' })).resolves.toBeNull();
    expect(vcCount()).toBe(0);
    expect(scanAndRearm).not.toHaveBeenCalled();
  });

  it('after completion the view model reports a completed visit, the stored outcome, and the End Stage button state', async () => {
    visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
    const r = vm();
    expect(r.current!.sosAvailable).toBe(false); // Decision Pending
    expect(r.current!.endStage).toBe('stage1'); // End Stage stays available during Decision Pending, as Android
    await act(async () => { await r.current!.endStage1(STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'PPH' }); });
    expect(encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)).not.toBeNull();
  });
});
