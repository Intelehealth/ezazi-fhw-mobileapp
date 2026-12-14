import { DELIVERY_CONCEPT_KEY, DELIVERY_FIELDS, OUTCOME_CONCEPT_KEY, STAGE1_AND_2_FIELDS } from '@ezazi/clinical-rules';
import * as obsConcepts from '@/core/db/constants/obs';

describe('@ezazi/clinical-rules concept keys resolve to mobile constants', () => {
  const keys = STAGE1_AND_2_FIELDS.map((field) => field.conceptKey);

  it('resolves every Stage 1/2 field concept', () => {
    expect(keys.filter((key) => !(key in obsConcepts))).toEqual([]);
  });

  it('resolves each key to a uuid-shaped constant', () => {
    for (const key of keys) {
      expect((obsConcepts as Record<string, unknown>)[key]).toMatch(/^[0-9a-zA-Z-]{36}$/);
    }
  });
});

describe('@ezazi/clinical-rules outcome concept keys resolve to mobile constants', () => {
  it('resolves every End Stage 1 outcome concept', () => {
    const keys = Object.values(OUTCOME_CONCEPT_KEY);
    expect(keys.filter((key) => !(key in obsConcepts))).toEqual([]);
  });
});

describe('@ezazi/clinical-rules Stage 3 (Delivery Details) concept keys resolve to mobile constants', () => {
  const keys = Object.values(DELIVERY_CONCEPT_KEY);

  it('resolves every delivery concept key to a uuid-shaped constant', () => {
    expect(keys.filter((key) => !(key in obsConcepts))).toEqual([]);
    for (const key of keys) {
      expect((obsConcepts as Record<string, unknown>)[key]).toMatch(/^[0-9a-zA-Z-]{36}$/);
    }
  });

  it('every stored delivery input uses a key from the list, and no two keys share a uuid', () => {
    const used = DELIVERY_FIELDS.flatMap((field) => (field.conceptKey ? [field.conceptKey] : []));
    expect(used.filter((key) => !keys.includes(key))).toEqual([]);
    const uuids = keys.map((key) => (obsConcepts as unknown as Record<string, string>)[key]);
    expect(new Set(uuids).size).toBe(uuids.length);
  });

  it('matches the uuids of the legacy DeliveryDetailsConcept (whitelabel-master 4a010a3)', () => {
    const legacy: Record<string, string> = {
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
      SEX: '7f6ceddb-3a9b-4917-b783-c174b95ea7d4',
      APGAR_1_MIN: '8f218b75-2576-45a3-b6e6-1429dede71bd',
      APGAR_5_MIN: 'f3925225-f792-4a6e-b890-5f6fb3941c1d',
      RESUSCITATION: '82c4eb32-6c3a-4083-a1a9-214102bc558d',
      BIRTH_WEIGHT: 'debdcf33-e565-466a-aca1-6d98a8441553',
      SKIN_CONTACT: '622e37c3-ad9b-4d69-a098-7a368b60fbb5',
      BREASTFED_FIRSTHOUR: 'ed1c72d2-87dc-498e-828b-ccc4126bf5f0',
      CONGENITAL_ANOMALY: '9d2d84c2-538f-11e6-9cfe-86f436325720',
      GESTATION: '9d2d7b41-538f-11e6-9cfe-86f436325720',
    };
    expect(Object.keys(legacy).sort()).toEqual([...keys].sort());
    for (const [key, uuid] of Object.entries(legacy)) {
      expect((obsConcepts as unknown as Record<string, string>)[key]).toBe(uuid);
    }
  });
});
