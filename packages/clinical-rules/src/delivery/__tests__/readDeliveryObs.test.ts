import { describe, expect, it } from 'vitest';

import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '../../constants';
import { buildDeliveryObs } from '../buildDeliveryObs';
import { buildDeliverySummary } from '../deliverySummary';
import { readDeliveryObs } from '../readDeliveryObs';
import type { DeliveryInput } from '../types';
import { LIVE_BIRTH_FORM, STILLBIRTH_FORM } from './fixtures';

/** Save then read back: what was stored must come back as the form held it. */
const roundTrip = (input: DeliveryInput) =>
  readDeliveryObs(buildDeliveryObs(input).map(({ conceptKey, value }) => ({ conceptKey, value })));

/** The answers the form would store (drops the nulls a fixture uses to blank a field). */
const stored = (input: DeliveryInput) =>
  Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null && value !== undefined));

describe('readDeliveryObs', () => {
  it('reads a Live Birth back exactly as saved', () => {
    expect(roundTrip(LIVE_BIRTH_FORM)).toEqual(stored(LIVE_BIRTH_FORM));
  });

  it('reads a Stillbirth back with its type split from "Stillbirth-Fresh"', () => {
    const back = roundTrip(STILLBIRTH_FORM);
    expect(back[F.BIRTH_TYPE]).toBe(V.STILLBIRTH);
    expect(back[F.STILLBIRTH_TYPE]).toBe(V.FRESH);
    expect(back).toEqual(stored(STILLBIRTH_FORM));
  });

  it('splits "Other - <text>" for the mode, "Yes - <text>" for the abnormality and the AMTSL list with its Other text', () => {
    const input: DeliveryInput = {
      ...LIVE_BIRTH_FORM,
      [F.MODE_OF_DELIVERY]: V.OTHER,
      [F.MODE_OF_DELIVERY_OTHER]: 'Home birth - on the way, at night',
      [F.PLACENTA_ABNORMALITY]: V.YES,
      [F.PLACENTA_ABNORMALITY_DETAILS]: 'cord around neck',
      [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', V.OTHER, 'Misoprostol 200 µg Oral'],
      [F.AMTSL_OTHER]: 'Carbetocin, 100 µg',
    };
    expect(roundTrip(input)).toEqual(stored(input));
  });

  it('reads the congenital-anomaly text whose key appears twice (Yes, then the list) and its Other text', () => {
    const input: DeliveryInput = {
      ...LIVE_BIRTH_FORM,
      [F.CONGENITAL_ANOMALY]: V.YES,
      [F.CONGENITAL_ANOMALY_TYPES]: ['Neural tube defects', 'Oro-facial clefts (Cleft lip/cleft palate)', V.OTHER],
      [F.CONGENITAL_ANOMALY_OTHER]: 'extra digit, left hand',
    };
    expect(roundTrip(input)).toEqual(stored(input));
  });

  it('leaves an input the form hid empty, and ignores blank values', () => {
    const back = readDeliveryObs([
      { conceptKey: 'PERINEAL_TEAR', value: V.NO },
      { conceptKey: 'BIRTH_WEIGHT', value: '   ' },
    ]);
    expect(back).toEqual({ [F.PERINEAL_TEAR]: V.NO });
  });
});

describe('buildDeliverySummary', () => {
  it('gives the stored mode, date, time, birth type, sex and weight of a Live Birth', () => {
    expect(buildDeliverySummary(roundTrip(LIVE_BIRTH_FORM))).toEqual({
      modeText: 'Normal Vaginal Delivery',
      deliveredOn: '09/12/2026',
      deliveredAt: '15:00',
      birthKind: V.LIVE_BIRTH,
      stillbirthKind: null,
      babySex: 'Female',
      birthWeightGrams: 3100,
    });
  });

  it('keeps the weight and the stillbirth type for a Stillbirth', () => {
    const summary = buildDeliverySummary(roundTrip(STILLBIRTH_FORM));
    expect(summary).toMatchObject({ birthKind: V.STILLBIRTH, stillbirthKind: V.FRESH, birthWeightGrams: 3100 });
  });

  it('shows Other as Android stores it: "Other - <text>"', () => {
    const input = { ...LIVE_BIRTH_FORM, [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: 'Home birth' };
    expect(buildDeliverySummary(roundTrip(input)).modeText).toBe('Other - Home birth');
  });

  it('has nulls, not crashes, when the delivery has no rows', () => {
    expect(buildDeliverySummary({})).toEqual({
      modeText: null,
      deliveredOn: null,
      deliveredAt: null,
      birthKind: null,
      stillbirthKind: null,
      babySex: null,
      birthWeightGrams: null,
    });
  });
});
