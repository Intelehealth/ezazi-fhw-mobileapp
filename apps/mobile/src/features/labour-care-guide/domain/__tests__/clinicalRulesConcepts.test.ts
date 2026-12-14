import {
  ALL_RISK_FIELD_IDS,
  DELIVERY_CONCEPT_KEY,
  DELIVERY_FIELDS,
  OUTCOME_CONCEPT_KEY,
  POSTPARTUM_FIELD_CONCEPT_KEY,
  STAGE1_AND_2_FIELDS,
  getRiskConceptKey,
} from '@ezazi/clinical-rules';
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

describe('@ezazi/clinical-rules Stage 4 (postpartum) risk concept keys resolve to mobile constants', () => {
  const keys = [...new Set(Object.values(POSTPARTUM_FIELD_CONCEPT_KEY))];

  it('resolves every postpartum concept key, and every risk field of every stage, to a uuid-shaped constant', () => {
    const all = [...new Set(ALL_RISK_FIELD_IDS.map((id) => getRiskConceptKey(id)))];
    expect([...keys, ...all].filter((key) => !(key in obsConcepts))).toEqual([]);
    for (const key of [...keys, ...all]) {
      expect((obsConcepts as Record<string, unknown>)[key]).toMatch(/^[0-9a-zA-Z-]{36}$/);
    }
    // Android ALL_RISK_CONCEPTS is a set of 39 distinct uuids.
    expect(new Set(all.map((key) => (obsConcepts as unknown as Record<string, string>)[key])).size).toBe(39);
  });

  it('matches the uuids of the legacy PartogramConstants.Params (whitelabel-master 4a010a3, lines 56-109)', () => {
    // Android Params name in the comment; ASSESSMENT_MOTHER shares ASSESSMENT's uuid, RESPIRATORY_RATE_MOTHER is RESPIRATORY.
    const legacy: Record<string, string> = {
      PULSE: '5087AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // Params.PULSE
      SYSTOLIC_BP: '5085AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // Params.SYSTOLIC_BP
      DIASTOLIC_BP: '5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // Params.DIASTOLIC_BP
      TEMPERATURE: '5088AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // Params.TEMPERATURE
      RESPIRATORY: '5242AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', // Params.RESPIRATORY_RATE_MOTHER
      BLOOD_LOSS_MOTHER: '585c2f4a-16d3-4fd7-8b50-2927e14ca379', // Params.BLOOD_LOSS_MOTHER
      UTERUS_CONTRACTED_MOTHER: '13de11c4-76cc-4851-8b37-513cee310c93', // Params.UTERUS_CONTRACTED_MOTHER
      URINE_PASSED_MOTHER: 'cb6ee6f9-6476-4b44-adac-8e85798a716c', // Params.URINE_PASSED_MOTHER
      HEMATOMA_MOTHER: 'afd25b45-cb3f-4e77-8c3d-8b8f6cc83944', // Params.HEMATOMA_MOTHER
      ONGOING_COMPLICATIONS_MOTHER: 'caa174fc-5889-443e-b53d-701fb2e85c23', // Params.ONGOING_COMPLICATIONS_MOTHER
      ASSESSMENT: '67a050c1-35e5-451c-a4ab-fff9d57b0db1', // Params.ASSESSMENT_MOTHER
      PLAN_MOTHER: '5991aeaf-c4c3-457d-ada1-334d90c545fc', // Params.PLAN_MOTHER
      GRUNTING_NEWBORN: '694d18a3-8163-43ba-9ac8-cf07a8c84b6b', // Params.GRUNTING_NEWBORN
      CHEST_INDRAWING_NEWBORN: '5d9c44df-eb2b-435b-aac9-ee6b83ee6d27', // Params.CHEST_INDRAWING_NEWBORN
      FAST_BREATHING_NEWBORN: '9d2ebbfd-538f-11e6-9cfe-86f436325720', // Params.FAST_BREATHING_NEWBORN
      RESPIRATORY_RATE_NEWBORN: 'e642e4a6-2799-488f-9f95-eec27a3bb756', // Params.RESPIRATORY_RATE_NEWBORN
      SPO2_NEWBORN: 'ef9490bc-b039-45bc-98a8-34d55b750e04', // Params.SPO2_NEWBORN
      FEET_WARM_NEWBORN: 'd16058b1-8756-4db2-bf71-834466e1f436', // Params.FEET_WARM_NEWBORN
      TEMPERATURE_NEWBORN: '5c74ba33-b194-4a1a-b6e8-cfca07d2a593', // Params.TEMPERATURE_NEWBORN
      SKIN_COLOR_NEWBORN: '641cf6ac-ce38-42ca-9672-d30dce1c56de', // Params.SKIN_COLOR_NEWBORN
      UC_OOZING_NEWBORN: '995ab5c8-76a0-4e3c-ac70-2270fdbc14a8', // Params.UC_OOZING_NEWBORN
      SUCKING_FEEDING_NEWBORN: '1a49a4ef-ad20-4cd8-b176-06eb6fbf9971', // Params.SUCKING_FEEDING_NEWBORN
      ONGOING_COMPLICATIONS_NEWBORN: '820ae093-d3ab-402a-9a81-279963cf9dc8', // Params.ONGOING_COMPLICATIONS_NEWBORN
      ASSESSMENT_NEWBORN: '15fc4eca-7635-4e7c-baa4-20c250cfe62a', // Params.ASSESSMENT_NEWBORN
      PLAN_NEWBORN: 'a79853d9-e45e-41b2-8473-b19e5cae66cb', // Params.PLAN_NEWBORN
    };
    expect(Object.keys(legacy).sort()).toEqual([...keys].sort());
    for (const [key, uuid] of Object.entries(legacy)) {
      expect([key, (obsConcepts as unknown as Record<string, string>)[key]]).toEqual([key, uuid]);
    }
  });
});
