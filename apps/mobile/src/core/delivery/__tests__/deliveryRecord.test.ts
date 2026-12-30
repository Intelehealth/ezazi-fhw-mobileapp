import { buildDeliveryObs, DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryConceptKey, DeliveryInput } from '@ezazi/clinical-rules';

import { DELIVERY_OUTCOME_STAGE3 } from '@/core/db/constants/encounter';
import * as concepts from '@/core/db/constants/obs';
import { encounterRepo, obsRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';

import { readDeliveryRecord } from '../deliveryRecord';

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const CONCEPTS = concepts as unknown as Readonly<Record<DeliveryConceptKey, string>>;

const LIVE: DeliveryInput = {
  [F.DATE_OF_DELIVERY]: '23/10/2026',
  [F.TIME_OF_DELIVERY]: '14:45',
  [F.MODE_OF_DELIVERY]: V.OTHER,
  [F.MODE_OF_DELIVERY_OTHER]: 'Home birth',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: '23/10/2026',
  [F.PLACENTA_TIME]: '15:00',
  [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3100',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
};

describe('readDeliveryRecord', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: 'provider-1', now: NOW }, tx), db);
  });
  afterEach(() => ctx.close());

  /** A saved delivery as the delivery save writes it: the encounter, then one obs per stored value. */
  function storeDelivery(input: DeliveryInput, voidRow?: DeliveryConceptKey): string {
    const uuid = 'delivery-encounter-1';
    transact((tx) => {
      encounterRepo.insertDeliveryOutcomeStage3(
        { uuid, visituuid: DEV_VISIT_UUID, provider_uuid: 'provider-1', encounter_time: '2026-10-23 09:15:00', voided: VOIDED_NO, sync: SYNC_DIRTY },
        tx,
      );
      const drafts = buildDeliveryObs(input);
      const uuids = obsRepo.insertMany(
        drafts.map((draft) => ({
          encounteruuid: uuid,
          conceptuuid: CONCEPTS[draft.conceptKey],
          value: draft.value,
          creator: null,
          creatoruuid: 'user-1',
          created_date: '2026-10-23 09:15:00',
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        })),
        tx,
      );
      const voided = drafts.flatMap((draft, index) => (draft.conceptKey === voidRow ? [uuids[index]!] : []));
      if (voided.length > 0) obsRepo.markVoided(voided, tx);
    }, db);
    return uuid;
  }

  it('is null when the visit has no saved delivery', () => {
    expect(readDeliveryRecord(DEV_VISIT_UUID, db)).toBeNull();
  });

  it('reads the saved delivery back into the form input and the summary', () => {
    const uuid = storeDelivery(LIVE);
    const record = readDeliveryRecord(DEV_VISIT_UUID, db);
    expect(record?.encounterUuid).toBe(uuid);
    expect(record?.input).toEqual(LIVE);
    expect(record?.summary).toEqual({
      modeText: 'Other - Home birth',
      deliveredOn: '23/10/2026',
      deliveredAt: '14:45',
      birthKind: V.LIVE_BIRTH,
      stillbirthKind: null,
      babySex: 'Female',
      birthWeightGrams: 3100,
    });
  });

  it('skips voided rows', () => {
    storeDelivery(LIVE, 'BIRTH_WEIGHT');
    expect(readDeliveryRecord(DEV_VISIT_UUID, db)?.input[F.BIRTH_WEIGHT]).toBeUndefined();
  });

  it('reads the delivery encounter type only', () => {
    storeDelivery(LIVE);
    const types = encounterRepo.findByVisit(DEV_VISIT_UUID, db).map((row) => row.encounter_type_uuid);
    expect(types).toContain(DELIVERY_OUTCOME_STAGE3);
  });
});
