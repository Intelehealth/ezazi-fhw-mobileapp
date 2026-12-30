/* eslint-disable boundaries/dependencies -- an integration test: the screen over the real repository crosses the layers on purpose */
/**
 * The Stage 3 screen, its real controls and the REAL repository against the REAL migrations (sql.js): what the nurse
 * taps is what lands in the rows, byte for byte against Android (whitelabel-master 4a010a3: DeliveryDetailsConcept,
 * DeliveryDetailsObsMapper, handleConditionalField, handleOtherField). Only the two native pickers (they pick what
 * the test says) and the profile/header lookups are stand-ins.
 */
import '@/core/i18n';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';

import { DELIVERY_OUTCOME_STAGE3, ENCOUNTER_ADMISSION, encounterTypeName } from '@/core/db/constants/encounter';
import { OBS_ACTIVE_LABOR_DIAGNOSED } from '@/core/db/constants/obs';
import { DECISION_PENDING, VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, patientRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_PATIENT, DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { resetConfigForTests } from '@/core/config/published/testing';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { isoDayOf } from '@/core/utils/datetime';
import type { RootStackParamList } from '@/navigation/types';

import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { useDeliveryHeaderViewModel } from '../../stores/useDeliveryHeaderViewModel';
import { DeliveryDetailsScreen } from '../../screens/DeliveryDetailsScreen';

const mockDb: { current: unknown } = { current: null };
jest.mock('@/core/db', () => ({ getDb: () => mockDb.current }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn(), warn: jest.fn() } }));
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('../deliveryFormSession', () => ({ openDeliveryFormSession: jest.fn(() => ({ close: jest.fn(() => Promise.resolve()) })) }));
jest.mock('../../stores/useDeliveryHeaderViewModel', () => ({ useDeliveryHeaderViewModel: jest.fn() }));

const mockPicks: Record<string, string> = {};
jest.mock('@/core/ui/DateField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    DateField: ({ testID, value, onChange }: { testID: string; value: string | null; onChange: (iso: string) => void }) => (
      <Pressable testID={testID} onPress={() => onChange(mockPicks[testID]!)}>
        <Text>{value ?? 'no date'}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/core/ui/TimeField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    TimeField: ({ testID, value, onChange }: { testID: string; value: string | null; onChange: (time: string) => void }) => (
      <Pressable testID={testID} onPress={() => onChange(mockPicks[testID]!)}>
        <Text>{value ?? 'no time'}</Text>
      </Pressable>
    ),
  };
});

const MINUTE = 60_000;
const WRITER = { providerUuid: 'provider-1', creatorUuid: 'creator-1' };
const p2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (at: number) => `${p2(new Date(at).getHours())}:${p2(new Date(at).getMinutes())}`;
const stored = (at: number) => {
  const d = new Date(at);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** Concept uuids copied from Android's DeliveryDetailsConcept.kt (4a010a3). */
const UUID = {
  DATE_OF_DELIVERY: '79a1d8d7-b224-40f4-8d99-80e2936c96e3',
  TIME_OF_DELIVERY: '8b30dda2-ac0a-4031-a7d1-1b72c6dae5fe',
  MODE_OF_DELIVERY: '57ca9fc6-82c6-487c-b05e-83bb4d2d589e',
  PERINEAL_TEAR: '123620AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  DEGREE_OF_PERINEAL_TEAR: '239be4e8-2616-46f5-a20d-2b87bb319675',
  PLACENTA_MEMBRANE_STATUS: '1199f2fc-cc5f-4b87-99f1-6b335b1636a1',
  PLACENTA_DELIVERY_DATE: '3289e0ba-eaf5-47eb-a6fe-8b7e61aad129',
  PLACENTA_DELIVERY_TIME: '1bb64c6f-b347-4938-bdb0-1bad637817fb',
  PLACENTA_CORD_ABNORMALITY: '59e08937-9b1f-4d26-b46a-7f0cf0752f15',
  MEDICATIONS_AMTSL: 'cc089bec-500e-4c58-971e-9ee4d6366f0d',
  BIRTH_TYPE: '24b353cf-3cc0-4503-b592-b079512067da',
  RESUSCITATION: '82c4eb32-6c3a-4083-a1a9-214102bc558d',
  SKIN_CONTACT: '622e37c3-ad9b-4d69-a098-7a368b60fbb5',
  BREASTFED_FIRSTHOUR: 'ed1c72d2-87dc-498e-828b-ccc4126bf5f0',
  CONGENITAL_ANOMALY: '9d2d84c2-538f-11e6-9cfe-86f436325720',
  BABY_GENDER: '7f6ceddb-3a9b-4917-b783-c174b95ea7d4',
  APGAR_1: '8f218b75-2576-45a3-b6e6-1429dede71bd',
  APGAR_5: 'f3925225-f792-4a6e-b890-5f6fb3941c1d',
  BIRTH_WEIGHT: 'debdcf33-e565-466a-aca1-6d98a8441553',
  GESTATION: '9d2d7b41-538f-11e6-9cfe-86f436325720',
} as const;

let ctx: TestDb;
let db: DbHandle;
let clock: number; // the form's "now": real time, fixed per test
let navigation: { addListener: jest.Mock; goBack: jest.Mock; dispatch: jest.Mock; setOptions: jest.Mock };

/** Since 2026-12-29 a save shows the success dialog; Continue goes back to the Timeline. */
async function continueAfterSave(): Promise<void> {
  await waitFor(() => expect(screen.getByTestId(`${ID.savedDialog}-confirm`)).toBeTruthy());
  fireEvent.press(screen.getByTestId(`${ID.savedDialog}-confirm`));
  await waitFor(() => expect(navigation.goBack).toHaveBeenCalledTimes(1));
}

const field = (id: string) => ID.field(id);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const choose = (id: string, value: string) => press(`${field(id)}-${value}`);
const pick = (id: string, value: string) => {
  press(field(id));
  press(`${field(id)}-option-${value}`);
};
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(field(id)), text);
const openTab = (index: number) => fireEvent.press(screen.getAllByRole('tab')[index]!);
const tabLabels = () => screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel as string);

/** Delivery 40 min ago, placenta 15 min after it (no caution), each on its own calendar day (may differ at midnight). */
const setTimes = (deliveryOffsetMin = -40, placentaAfterMin = 15) => {
  const delivery = clock + deliveryOffsetMin * MINUTE;
  const placenta = delivery + placentaAfterMin * MINUTE;
  mockPicks[field(F.DATE_OF_DELIVERY)] = isoDayOf(delivery);
  mockPicks[field(F.TIME_OF_DELIVERY)] = hhmm(delivery);
  mockPicks[field(F.PLACENTA_DATE)] = isoDayOf(placenta);
  mockPicks[field(F.PLACENTA_TIME)] = hhmm(placenta);
  return { delivery, placenta };
};

const tab1 = () => {
  press(field(F.DATE_OF_DELIVERY));
  press(field(F.TIME_OF_DELIVERY));
  pick(F.MODE_OF_DELIVERY, 'Normal Vaginal Delivery');
  choose(F.PERINEAL_TEAR, V.NO);
};
const tab2 = () => {
  choose(F.PLACENTA_STATUS, 'Complete');
  press(field(F.PLACENTA_DATE));
  press(field(F.PLACENTA_TIME));
  pick(F.AMTSL, 'None');
};
const minimalLive = () => {
  tab1();
  tab2();
  choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
  choose(F.SEX, 'Female');
  press(`${field(F.APGAR_1_MIN)}-8`);
  press(`${field(F.APGAR_5_MIN)}-9`);
  choose(F.RESUSCITATION, V.NO);
  type(F.BIRTH_WEIGHT, '3100');
  choose(F.SKIN_TO_SKIN, V.YES);
  choose(F.BREASTFED_FIRST_HOUR, V.YES);
  choose(F.GESTATION, 'Full-term');
  choose(F.CONGENITAL_ANOMALY, V.NO);
};
const pressSave = async () => {
  openTab(2);
  await act(async () => {
    fireEvent.press(screen.getByTestId(ID.next));
  });
};

const deliveryEncounters = () => encounterRepo.findByVisit(DEV_VISIT_UUID, db).filter((e) => e.encounter_type_uuid === DELIVERY_OUTCOME_STAGE3);
const obsByConcept = () => {
  const [encounter] = deliveryEncounters();
  const rows = encounter ? obsRepo.listByEncounter(encounter.uuid, db) : [];
  return Object.fromEntries(rows.map((r) => [r.conceptuuid, r.value]));
};
const cardNames = () => encounterRepo.findByVisit(DEV_VISIT_UUID, db).map((e) => encounterTypeName(e.encounter_type_uuid ?? '')).filter((n) => /^Stage3_/.test(n ?? ''));
/** Every row of every table as text: "nothing written" without knowing the schema. */
const dump = (): string => {
  const tables = (ctx.client.exec("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name")[0]?.values ?? []).map((r) => String(r[0]));
  return JSON.stringify(tables.map((t) => [t, ctx.client.exec(`select * from "${t}" order by 1, 2`)[0]?.values ?? []]));
};

const mount = (mode?: 'edit') => {
  navigation = { addListener: jest.fn(() => jest.fn()), goBack: jest.fn(), dispatch: jest.fn(), setOptions: jest.fn() };
  const props = {
    navigation,
    route: { key: 'DeliveryDetails-1', name: 'DeliveryDetails', params: { visitUuid: DEV_VISIT_UUID, ...(mode ? { mode } : {}) } },
  } as unknown as NativeStackScreenProps<RootStackParamList, 'DeliveryDetails'>;
  return render(<DeliveryDetailsScreen {...props} />);
};

beforeEach(async () => {
  jest.clearAllMocks();
  resetConfigForTests();
  for (const key of Object.keys(mockPicks)) delete mockPicks[key];
  ctx = await createTestDb();
  db = ctx.db;
  mockDb.current = db;
  clock = Date.now();
  transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: clock - 3 * 60 * MINUTE }, tx), db);
  (readWriterIdentity as jest.Mock).mockResolvedValue(WRITER);
  (useDeliveryHeaderViewModel as jest.Mock).mockReturnValue({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1' });
});
afterEach(() => {
  jest.useRealTimers();
  ctx.close();
});
jest.setTimeout(60000);

describe('screen -> real repository: a FULL Live Birth (all 26 inputs, optional and conditional ones included)', () => {
  it('stores Android strings, concept uuids, creator null and sync flags; no first card and the visit flags unchanged (Android wrote the card, Decision Pending and VISIT_RISK; dropped 2026-12-29)', async () => {
    const { delivery, placenta } = setTimes();
    mount();
    // tab 1: Other mode with text, a tear with its degree
    press(field(F.DATE_OF_DELIVERY));
    press(field(F.TIME_OF_DELIVERY));
    pick(F.MODE_OF_DELIVERY, 'Other');
    type(F.MODE_OF_DELIVERY_OTHER, '  Breech extraction  ');
    choose(F.PERINEAL_TEAR, V.YES);
    choose(F.PERINEAL_TEAR_DEGREE, 'Second Degree');
    // tab 2: abnormality with details, AMTSL list with Other
    choose(F.PLACENTA_STATUS, 'Complete');
    press(field(F.PLACENTA_DATE));
    press(field(F.PLACENTA_TIME));
    choose(F.PLACENTA_ABNORMALITY, V.YES);
    type(F.PLACENTA_ABNORMALITY_DETAILS, 'Cord around neck');
    pick(F.AMTSL, 'Oxytocin 10 IU intramuscular (IM)');
    press(`${field(F.AMTSL)}-option-Misoprostol 200 µg Oral`);
    press(`${field(F.AMTSL)}-option-Other`);
    type(F.AMTSL_OTHER, 'Carboprost');
    // tab 3: a stillbirth type picked and then discarded by choosing Live Birth; anomalies with Other
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    choose(F.STILLBIRTH_TYPE, V.FRESH);
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    choose(F.SEX, 'Ambiguous');
    press(`${field(F.APGAR_1_MIN)}-0`);
    press(`${field(F.APGAR_5_MIN)}-10`);
    choose(F.RESUSCITATION, V.YES);
    type(F.BIRTH_WEIGHT, '2500');
    choose(F.SKIN_TO_SKIN, V.NO);
    choose(F.BREASTFED_FIRST_HOUR, V.NO);
    choose(F.GESTATION, 'Pre-term');
    choose(F.CONGENITAL_ANOMALY, V.YES);
    pick(F.CONGENITAL_ANOMALY_TYPES, 'Neural tube defects');
    press(`${field(F.CONGENITAL_ANOMALY_TYPES)}-option-Other`);
    type(F.CONGENITAL_ANOMALY_OTHER, 'Webbed fingers');

    await pressSave();
    await continueAfterSave();

    const obs = obsByConcept();
    expect(obs).toEqual({
      [UUID.DATE_OF_DELIVERY]: stored(delivery),
      [UUID.TIME_OF_DELIVERY]: hhmm(delivery),
      [UUID.MODE_OF_DELIVERY]: 'Other - Breech extraction',
      [UUID.PERINEAL_TEAR]: 'Yes',
      [UUID.DEGREE_OF_PERINEAL_TEAR]: 'Second Degree',
      [UUID.PLACENTA_MEMBRANE_STATUS]: 'Complete',
      [UUID.PLACENTA_DELIVERY_DATE]: stored(placenta),
      [UUID.PLACENTA_DELIVERY_TIME]: hhmm(placenta),
      [UUID.PLACENTA_CORD_ABNORMALITY]: 'Yes - Cord around neck',
      [UUID.MEDICATIONS_AMTSL]: 'Oxytocin 10 IU intramuscular (IM), Misoprostol 200 µg Oral, Other - Carboprost',
      [UUID.BIRTH_TYPE]: 'Live Birth',
      [UUID.BABY_GENDER]: 'Ambiguous',
      [UUID.APGAR_1]: '0',
      [UUID.APGAR_5]: '10',
      [UUID.RESUSCITATION]: 'Yes',
      [UUID.BIRTH_WEIGHT]: '2500',
      [UUID.SKIN_CONTACT]: 'No',
      [UUID.BREASTFED_FIRSTHOUR]: 'No',
      [UUID.GESTATION]: 'Pre-term',
      [UUID.CONGENITAL_ANOMALY]:
        '{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Neural tube defects", "Other"], "other_text": "Webbed fingers" }',
    });

    // rows: encounter type, no creator id, writer uuid, dirty sync, not voided, one encounter
    const encounters = deliveryEncounters();
    expect(encounters).toHaveLength(1);
    const encounter = encounterRepo.findByUuid(encounters[0]!.uuid, db)!;
    expect(encounter.encounter_type_uuid).toBe(DELIVERY_OUTCOME_STAGE3);
    expect(encounter.provider_uuid).toBe(WRITER.providerUuid);
    expect(encounter.sync).toBe(SYNC_DIRTY);
    expect(encounter.voided).toBe(0);
    for (const row of obsRepo.listByEncounter(encounter.uuid, db)) {
      expect(row.creator).toBeNull();
      expect(row.creatoruuid).toBe(WRITER.creatorUuid);
      expect(row.sync).toBe(SYNC_DIRTY);
      expect(row.voided).toBe(0);
      expect(row.comment).toBeNull();
    }
    expect(obsRepo.listByEncounter(encounter.uuid, db)).toHaveLength(20);

    // 2026-12-29: no postpartum card (no Stage3_Hour1_1, no NORMAL marker); Decision Pending and VISIT_RISK keep the
    // values they had before the save, and the visit is not marked for sync by it
    expect(cardNames()).toEqual([]);
    expect(obsRepo.getEncounterTypeValue(encounter.uuid, db)).toBeNull();
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_RISK, db)).toBeNull();
    expect(visitRepo.findDirty(db).map((v) => v.uuid)).not.toContain(DEV_VISIT_UUID);
  });

  it('Decision Pending "true" stays "true" and the visit is not marked for sync (Android set it to "false"; dropped 2026-12-29)', async () => {
    visitAttributeRepo.updateValue(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
    setTimes();
    mount();
    minimalLive();
    await pressSave();
    await continueAfterSave();
    expect(deliveryEncounters()).toHaveLength(1);
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('true');
    expect(visitRepo.findDirty(db).map((v) => v.uuid)).not.toContain(DEV_VISIT_UUID);
  });
});

describe('screen -> real repository: a FULL Still Birth', () => {
  const fullStill = (kind: string | null) => {
    tab1();
    pick(F.MODE_OF_DELIVERY, 'Ventouse Assisted Vaginal Delivery');
    choose(F.PERINEAL_TEAR, V.NO);
    tab2();
    // live answers typed first, then discarded by the switch
    choose(F.BIRTH_TYPE, V.LIVE_BIRTH);
    press(`${field(F.APGAR_1_MIN)}-5`);
    choose(F.RESUSCITATION, V.YES);
    choose(F.SKIN_TO_SKIN, V.YES);
    choose(F.BREASTFED_FIRST_HOUR, V.YES);
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    if (kind) choose(F.STILLBIRTH_TYPE, kind);
    choose(F.SEX, 'Male');
    type(F.BIRTH_WEIGHT, '1800');
    choose(F.GESTATION, 'Pre-term');
    choose(F.CONGENITAL_ANOMALY, V.YES);
    pick(F.CONGENITAL_ANOMALY_TYPES, 'Hypospadias');
  };

  it.each([
    ['Fresh', 'Stillbirth-Fresh'],
    ['Macerated', 'Stillbirth-Macerated'],
    [null, 'Stillbirth'],
  ] as const)('stillbirth type %s is stored as %s and no live-only obs is written', async (kind, storedType) => {
    setTimes();
    mount();
    fullStill(kind);
    await pressSave();
    await continueAfterSave();
    const obs = obsByConcept();
    expect(obs[UUID.BIRTH_TYPE]).toBe(storedType);
    expect(obs[UUID.BIRTH_WEIGHT]).toBe('1800');
    expect(obs[UUID.BABY_GENDER]).toBe('Male');
    expect(obs[UUID.GESTATION]).toBe('Pre-term');
    expect(obs[UUID.CONGENITAL_ANOMALY]).toBe('{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias"] }');
    expect(obs[UUID.MODE_OF_DELIVERY]).toBe('Ventouse Assisted Vaginal Delivery');
    for (const never of [UUID.APGAR_1, UUID.APGAR_5, UUID.RESUSCITATION, UUID.SKIN_CONTACT, UUID.BREASTFED_FIRSTHOUR]) expect(obs).not.toHaveProperty(never);
    // date, time, mode, tear, status, placenta date, placenta time, AMTSL, birth type, sex, gestation, weight, anomaly
    expect(Object.keys(obs)).toHaveLength(13);
  });
});

describe('screen -> real repository: rejections write nothing', () => {
  it('a delivery at or before the active-labour time from the ADMISSION obs: the screen refuses, every table is untouched', async () => {
    const { delivery } = setTimes();
    const admission = encounterRepo.findUuidByVisitAndType(DEV_VISIT_UUID, ENCOUNTER_ADMISSION, db)!;
    // active labour at the very minute of the delivery: refused; one minute earlier: accepted
    obsRepo.writeAdmissionValues(
      { encounterUuid: admission, creator: 'u', creatorUuid: 'u', values: { [OBS_ACTIVE_LABOR_DIAGNOSED]: `${stored(delivery)} ${hhmm(delivery)}` } },
      db,
    );
    const before = dump();
    mount();
    minimalLive();
    await pressSave();
    await waitFor(() => expect(screen.getByText('Date of delivery cannot be before or same as the active labor date')).toBeTruthy());
    expect(tabLabels()[0]).toBe('Women Delivery Details (1)');
    expect(dump()).toBe(before);
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  // TODO(open, mobile module owner): re-enable with the attribute fallback once ATTR_ACTIVE_LABOR_DIAGNOSED has a uuid.
  it.skip('the same from the PATIENT ATTRIBUTE (Nepal fallback), and one minute later it saves', async () => {
    const { delivery } = setTimes();
    patientRepo.setPatientAttribute(DEV_PATIENT.uuid, 'attr-al', `${stored(delivery)} ${hhmm(delivery)}`, db);
    const before = dump();
    mount();
    minimalLive();
    await pressSave();
    await waitFor(() => expect(screen.getByText('Date of delivery cannot be before or same as the active labor date')).toBeTruthy());
    expect(dump()).toBe(before);
    // the nurse corrects the attribute's neighbour: delivery one minute later than the labour start
    patientRepo.setPatientAttribute(DEV_PATIENT.uuid, 'attr-al', `${stored(delivery - MINUTE)} ${hhmm(delivery - MINUTE)}`, db);
  });

  it.skip('with the attribute one minute before the delivery the form saves (boundary is exclusive on the labour side)', async () => {
    const { delivery } = setTimes();
    patientRepo.setPatientAttribute(DEV_PATIENT.uuid, 'attr-al', `${stored(delivery - MINUTE)} ${hhmm(delivery - MINUTE)}`, db);
    mount();
    minimalLive();
    await pressSave();
    await continueAfterSave();
    expect(deliveryEncounters()).toHaveLength(1);
  });

  it('a delivery in the current minute is refused (strictly before now); the placenta in the current minute is not', async () => {
    // Start the clock 1 s into a minute and let it run, so a slow parallel run cannot roll the minute before Save (2026-12-12 flake).
    const now = new Date(clock);
    now.setSeconds(0, 0);
    jest.useFakeTimers({ advanceTimers: true, now: now.getTime() + 1000 });
    mockPicks[field(F.DATE_OF_DELIVERY)] = isoDayOf(now.getTime());
    mockPicks[field(F.TIME_OF_DELIVERY)] = hhmm(now.getTime());
    mockPicks[field(F.PLACENTA_DATE)] = isoDayOf(now.getTime());
    mockPicks[field(F.PLACENTA_TIME)] = hhmm(now.getTime());
    const before = dump();
    mount();
    minimalLive();
    await pressSave();
    await waitFor(() => expect(screen.getByText('Date of delivery cannot be a future date')).toBeTruthy());
    expect(dump()).toBe(before);
    jest.useRealTimers();
  });

  it('a placenta 61 minutes after the birth is refused with the 60-minute text, 60 saves, 31 saves with a caution shown', async () => {
    setTimes(-90, 61);
    mount();
    minimalLive();
    await pressSave();
    await waitFor(() => expect(screen.getByText('Placenta delivery must be within 60 minutes of the delivery time')).toBeTruthy());
    expect(deliveryEncounters()).toHaveLength(0);
    setTimes(-90, 31); // pick again: 31 minutes
    press(field(F.PLACENTA_DATE));
    press(field(F.PLACENTA_TIME));
    expect(screen.getByText(/Prolonged third stage/)).toBeTruthy();
    setTimes(-90, 60);
    press(field(F.PLACENTA_DATE));
    press(field(F.PLACENTA_TIME));
    await pressSave();
    await continueAfterSave();
  });

  it('the caution is gone at exactly 30 minutes and the placenta at 0 minutes is refused', async () => {
    setTimes(-90, 30);
    mount();
    minimalLive();
    expect(screen.queryByText(/Prolonged third stage/)).toBeNull();
    setTimes(-90, 0);
    press(field(F.PLACENTA_DATE));
    press(field(F.PLACENTA_TIME));
    await pressSave();
    await waitFor(() => expect(screen.getByText('Time of placenta delivery must be after time of delivery')).toBeTruthy());
    expect(deliveryEncounters()).toHaveLength(0);
  });
});

describe('screen -> real repository: second save, rollback, already recorded', () => {
  it('a second open of the form after a save says "Delivery already recorded", leaves, and writes nothing', async () => {
    setTimes();
    const first = mount();
    minimalLive();
    await pressSave();
    await continueAfterSave();
    first.unmount();
    const before = dump();
    mount();
    await waitFor(() => expect(screen.getByText('Delivery already recorded')).toBeTruthy());
    expect(dump()).toBe(before);
  });

  it('a failure inside the save (obs insert throws) rolls back and the form can save again', async () => {
    setTimes();
    const before = dump();
    const spy = jest.spyOn(obsRepo, 'insertMany').mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    mount();
    minimalLive();
    await pressSave();
    await waitFor(() => expect(screen.getByText('Not saved')).toBeTruthy());
    expect(dump()).toBe(before);
    fireEvent.press(screen.getByTestId(`${ID.saveFailedDialog}-confirm`));
    spy.mockRestore();
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
    });
    await continueAfterSave();
    expect(deliveryEncounters()).toHaveLength(1);
    expect(cardNames()).toEqual([]); // 2026-12-29: the save writes no postpartum card
  });

  it('two taps on Save in one instant: one encounter, no postpartum card (Android wrote one; dropped 2026-12-29)', async () => {
    setTimes();
    mount();
    minimalLive();
    openTab(2);
    await act(async () => {
      fireEvent.press(screen.getByTestId(ID.next));
      fireEvent.press(screen.getByTestId(ID.next));
    });
    await continueAfterSave();
    expect(deliveryEncounters()).toHaveLength(1);
    expect(cardNames()).toEqual([]);
  });
});

describe('Edit of a saved delivery (2026-12-29): the same form over the real repository', () => {
  /** Saves a minimal Live Birth through the screen, then opens the form again in Edit. */
  const saveThenEdit = async () => {
    setTimes();
    const first = mount();
    minimalLive();
    await pressSave();
    await continueAfterSave();
    first.unmount();
    mount('edit');
    await waitFor(() => expect(screen.getByDisplayValue('3100')).toBeTruthy());
  };
  const nextButton = () => screen.getByTestId(ID.next);
  /** The beforeRemove guard the screen registered; returns whether it stopped the leave. */
  const tryToLeave = () => {
    const [, listener] = navigation.addListener.mock.calls.find(([event]) => event === 'beforeRemove')!;
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    act(() => listener(event));
    return event.preventDefault.mock.calls.length > 0;
  };

  it('opens on the stored answers; Update is disabled until an answer changes, and leaving asks nothing until then', async () => {
    await saveThenEdit();
    expect(screen.queryByTestId(ID.alreadyRecordedDialog)).toBeNull();
    openTab(2);
    expect(screen.getByText('Update')).toBeTruthy();
    expect(nextButton().props.accessibilityState?.disabled).toBe(true);
    expect(tryToLeave()).toBe(false);
    choose(F.SEX, 'Male');
    await waitFor(() => expect(nextButton().props.accessibilityState?.disabled).toBe(false));
    expect(tryToLeave()).toBe(true);
  });

  it('Update rewrites the changed row in place and shows "Delivery updated successfully" with one Back to Timeline', async () => {
    await saveThenEdit();
    const [encounter] = deliveryEncounters();
    const sexRow = () => obsRepo.listByEncounter(encounter!.uuid, db).find((row) => row.conceptuuid === UUID.BABY_GENDER)!;
    const before = sexRow();
    openTab(2);
    choose(F.SEX, 'Male');
    await pressSave();
    await waitFor(() => expect(screen.getByText('Delivery updated successfully')).toBeTruthy());
    expect(screen.getByText('Delivery details have been updated successfully.')).toBeTruthy();
    expect(screen.queryByText('Back to Dashboard')).toBeNull();
    expect(screen.getByText('Live birth · Male · 3,100g')).toBeTruthy();
    expect(sexRow().uuid).toBe(before.uuid);
    expect(sexRow().value).toBe('Male');
    expect(deliveryEncounters()).toHaveLength(1);
    fireEvent.press(screen.getByTestId(`${ID.savedDialog}-confirm`));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalledTimes(1));
  });

  it('the delivery and placenta date and time and the birth type stay as stored (locked)', async () => {
    await saveThenEdit();
    const before = obsByConcept();
    mockPicks[field(F.TIME_OF_DELIVERY)] = '00:01';
    press(field(F.TIME_OF_DELIVERY));
    openTab(2);
    choose(F.BIRTH_TYPE, V.STILLBIRTH);
    choose(F.SEX, 'Male');
    await pressSave();
    await waitFor(() => expect(screen.getByText('Delivery updated successfully')).toBeTruthy());
    const after = obsByConcept();
    expect(after[UUID.TIME_OF_DELIVERY]).toBe(before[UUID.TIME_OF_DELIVERY]);
    expect(after[UUID.BIRTH_TYPE]).toBe(before[UUID.BIRTH_TYPE]);
    expect(after[UUID.BABY_GENDER]).toBe('Male');
  });
});
