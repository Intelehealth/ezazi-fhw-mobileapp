import { eq } from 'drizzle-orm';

import { WARD_LABOR, WARD_POST_NATAL } from '../../constants/literals';
import { FACILITY, PROVIDER_SPECIALITY, PROVIDER_WARD } from '../../constants/provider';
import { findWardForProvider } from '../../repositories/provider';
import {
  findValue,
  listByProvider,
  listSpecialitiesByProvider,
  specialityExists,
  upsertManyFromPull,
  upsertProviderAttribute,
  upsertSpeciality,
  type ProviderAttributeRow,
} from '../../repositories/providerAttribute';
import { drSpeciality, providerAttribute } from '../../schema';
import { VOIDED_NO, VOIDED_YES } from '../../syncFlags';
import type { DbHandle } from '../../tx';
import { createTestDb, type TestDb } from '../helpers/testDb';

/**
 * The pull keeps the legacy's rules: only live rows (`voided` 0) of the speciality,
 * ward and facility types, and a speciality replaces any row with the same name.
 */

const PROVIDER = 'p1';

describe('provider attribute repository', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  const attributes = () => ctx.db.select().from(providerAttribute).all();
  const specialities = () => ctx.db.select().from(drSpeciality).all();

  const pulled = (
    uuid: string,
    attributetypeuuid: string,
    value: string,
    voided = VOIDED_NO,
  ): ProviderAttributeRow => ({
    uuid,
    provideruuid: PROVIDER,
    attributetypeuuid,
    value,
    voided,
  });

  const speciality = (uuid: string, provideruuid: string, value: string) => ({
    uuid,
    provideruuid,
    attributetypeuuid: PROVIDER_SPECIALITY,
    value,
    voided: VOIDED_NO,
  });

  describe('routing by attribute type', () => {
    it('sends a speciality to its own table and a ward or facility to the other', () => {
      upsertManyFromPull(
        [
          pulled('s1', PROVIDER_SPECIALITY, 'Obstetrician'),
          pulled('a1', PROVIDER_WARD, WARD_LABOR),
          pulled('a2', FACILITY, 'location-a'),
        ],
        db,
      );

      expect(specialities().map((r) => r.uuid)).toEqual(['s1']);
      expect(attributes().map((r) => r.uuid).sort()).toEqual(['a1', 'a2']);
    });

    it('matches the speciality uuid case-insensitively, as the legacy did', () => {
      upsertManyFromPull([pulled('s1', PROVIDER_SPECIALITY.toUpperCase(), 'Obstetrician')], db);

      expect(specialities()).toHaveLength(1);
      expect(attributes()).toHaveLength(0);
    });

    it('drops any other attribute type, as the legacy did', () => {
      upsertManyFromPull([pulled('a1', 'some-future-type', 'value')], db);

      expect(attributes()).toEqual([]);
      expect(specialities()).toEqual([]);
    });

    it('matches the ward and facility uuids case-insensitively, as the legacy did', () => {
      upsertManyFromPull(
        [
          pulled('a1', PROVIDER_WARD.toUpperCase(), WARD_LABOR),
          pulled('a2', FACILITY.toUpperCase(), 'location-a'),
        ],
        db,
      );

      expect(attributes()).toHaveLength(2);
    });
  });

  describe('voided rows', () => {
    it('skips a voided row, speciality or not, as the legacy did', () => {
      upsertManyFromPull(
        [
          pulled('a1', PROVIDER_WARD, WARD_LABOR, VOIDED_YES),
          pulled('s1', PROVIDER_SPECIALITY, 'Obstetrician', VOIDED_YES),
        ],
        db,
      );

      expect(attributes()).toEqual([]);
      expect(specialities()).toEqual([]);
    });

    it('keeps the live row when a later pull voids it, as the legacy did', () => {
      upsertManyFromPull([pulled('a1', PROVIDER_WARD, WARD_LABOR)], db);
      upsertManyFromPull([pulled('a1', PROVIDER_WARD, WARD_LABOR, VOIDED_YES)], db);

      expect(findWardForProvider(PROVIDER, db)).toBe(WARD_LABOR);
    });

    it('writes a row with no voided as live', () => {
      upsertManyFromPull([{ ...pulled('a1', PROVIDER_WARD, WARD_LABOR), voided: undefined }], db);

      expect(attributes()[0]).toMatchObject({ uuid: 'a1', voided: VOIDED_NO });
    });

    it('hides voided rows from every read', () => {
      upsertProviderAttribute(pulled('a1', PROVIDER_WARD, WARD_LABOR, VOIDED_YES), db);
      upsertSpeciality(pulled('s1', PROVIDER_SPECIALITY, 'Obstetrician', VOIDED_YES), db);

      expect(listByProvider(PROVIDER, db)).toEqual([]);
      expect(findValue(PROVIDER, PROVIDER_WARD, db)).toBeNull();
      expect(listSpecialitiesByProvider(PROVIDER, db)).toEqual([]);
      expect(specialityExists('Obstetrician', db)).toBe(false);
    });
  });

  describe('specialities do not behave like attributes', () => {
    it('a speciality replaces any row with the same name, as the legacy did', () => {
      upsertSpeciality(speciality('s1', 'p1', 'Obstetrician'), db);
      upsertSpeciality(speciality('s2', 'p2', 'Obstetrician'), db);

      expect(specialities().map((r) => [r.uuid, r.provideruuid])).toEqual([['s2', 'p2']]);
    });

    it('keeps a row whose name differs, even only in case', () => {
      upsertSpeciality(speciality('s1', 'p1', 'Obstetrician'), db);
      upsertSpeciality(speciality('s2', 'p2', 'obstetrician'), db);

      expect(specialities()).toHaveLength(2);
    });

    it('answers the existence check by name', () => {
      upsertSpeciality(
        {
          uuid: 's1',
          provideruuid: PROVIDER,
          attributetypeuuid: PROVIDER_SPECIALITY,
          value: 'Obstetrician',
          voided: VOIDED_NO,
        },
        db,
      );

      expect(specialityExists('Obstetrician', db)).toBe(true);
      expect(specialityExists('Paediatrician', db)).toBe(false);
    });
  });

  describe('upserts', () => {
    it('updates an existing row by uuid rather than adding a second', () => {
      upsertManyFromPull([pulled('a1', PROVIDER_WARD, WARD_LABOR)], db);
      upsertManyFromPull([pulled('a1', PROVIDER_WARD, WARD_POST_NATAL)], db);

      expect(attributes()).toHaveLength(1);
      expect(attributes()[0].value).toBe(WARD_POST_NATAL);
    });

    it('writes a single attribute directly', () => {
      upsertProviderAttribute(
        {
          uuid: 'a1',
          provideruuid: PROVIDER,
          attributetypeuuid: FACILITY,
          value: 'location-a',
          voided: VOIDED_NO,
        },
        db,
      );

      expect(
        ctx.db.select().from(providerAttribute).where(eq(providerAttribute.uuid, 'a1')).get(),
      ).toMatchObject({ value: 'location-a' });
    });
  });

  describe('reads', () => {
    it('findValue takes the newest row for that type', () => {
      upsertManyFromPull(
        [
          pulled('a1', PROVIDER_WARD, WARD_LABOR),
          pulled('a2', PROVIDER_WARD, WARD_POST_NATAL),
        ],
        db,
      );

      expect(findValue(PROVIDER, PROVIDER_WARD, db)).toBe(WARD_POST_NATAL);
    });

    it('findValue does not confuse one attribute type with another', () => {
      upsertManyFromPull(
        [pulled('a1', PROVIDER_WARD, WARD_LABOR), pulled('a2', FACILITY, 'location-a')],
        db,
      );

      expect(findValue(PROVIDER, PROVIDER_WARD, db)).toBe(WARD_LABOR);
      expect(findValue(PROVIDER, FACILITY, db)).toBe('location-a');
    });

    it('findValue returns null on a miss', () => {
      expect(findValue(PROVIDER, PROVIDER_WARD, db)).toBeNull();
    });

    it('listByProvider is scoped to that provider', () => {
      upsertManyFromPull([pulled('a1', PROVIDER_WARD, WARD_LABOR)], db);
      upsertProviderAttribute(
        {
          uuid: 'a2',
          provideruuid: 'other',
          attributetypeuuid: PROVIDER_WARD,
          value: WARD_LABOR,
          voided: VOIDED_NO,
        },
        db,
      );

      expect(listByProvider(PROVIDER, db).map((r) => r.uuid)).toEqual(['a1']);
    });

    it('listByProvider returns newest first', () => {
      upsertManyFromPull(
        [pulled('a1', PROVIDER_WARD, WARD_LABOR), pulled('a2', FACILITY, 'location-a')],
        db,
      );

      expect(listByProvider(PROVIDER, db).map((r) => r.uuid)).toEqual(['a2', 'a1']);
    });

    it('listSpecialitiesByProvider sorts A-Z', () => {
      // The uuids deliberately sort opposite to the values, so an unordered or
      // uuid-ordered query would flip this. It rendered Z-A until 2026-10-12.
      upsertSpeciality(
        {
          uuid: 'aaa',
          provideruuid: PROVIDER,
          attributetypeuuid: PROVIDER_SPECIALITY,
          value: 'Zebra',
          voided: VOIDED_NO,
        },
        db,
      );
      upsertSpeciality(
        {
          uuid: 'zzz',
          provideruuid: PROVIDER,
          attributetypeuuid: PROVIDER_SPECIALITY,
          value: 'Anaesthetist',
          voided: VOIDED_NO,
        },
        db,
      );

      expect(listSpecialitiesByProvider(PROVIDER, db).map((r) => r.value)).toEqual([
        'Anaesthetist',
        'Zebra',
      ]);
    });

    it('listSpecialitiesByProvider is scoped to that provider', () => {
      upsertManyFromPull([pulled('s1', PROVIDER_SPECIALITY, 'Obstetrician')], db);
      upsertSpeciality(
        {
          uuid: 's2',
          provideruuid: 'other',
          attributetypeuuid: PROVIDER_SPECIALITY,
          value: 'Paediatrician',
          voided: VOIDED_NO,
        },
        db,
      );

      expect(listSpecialitiesByProvider(PROVIDER, db).map((r) => r.uuid)).toEqual(['s1']);
    });
  });
});
