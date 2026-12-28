import '@/core/i18n';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { ENCOUNTER_ADMISSION } from '@/core/db/constants/encounter';
import { PROVIDER_ROLE_NURSE, WARD_LABOR, WARD_POST_NATAL } from '@/core/db/constants/literals';
import { OBS_BED_NUMBER } from '@/core/db/constants/obs';
import { FACILITY, PROVIDER_WARD } from '@/core/db/constants/provider';
import { obsRepo, providerRepo } from '@/core/db/repositories';
import { encounter, patient, providerAttribute, visit, type Visit } from '@/core/db/schema';
import { VOIDED_YES } from '@/core/db/syncFlags';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { readWriterIdentity } from '@/core/session/writerIdentity';

import {
  excludedWard,
  listTransferNurses,
  readHeldPatients,
  readPatientsByVisit,
} from '../shift.repository';

// The setup location and the nurse's identity live in the secure store, which jest cannot open.
jest.mock('@/core/services/storage/secure-storage', () => ({ secureStorage: { get: jest.fn() } }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));

const mockSecureGet = secureStorage.get as jest.Mock;
const mockIdentity = readWriterIdentity as jest.Mock;

/** Only the two columns the read uses; the held visits come from the core read. */
const visitOf = (uuid: string, patientUuid: string | null) =>
  ({ uuid, patientuuid: patientUuid }) as unknown as Visit;

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('shift repository', () => {
  let ctx: TestDb;

  beforeEach(async () => {
    ctx = await createTestDb();
    jest.clearAllMocks();
  });

  afterEach(() => ctx.close());

  const addPatient = (uuid: string, fields: Partial<typeof patient.$inferInsert> = {}) =>
    ctx.db
      .insert(patient)
      .values({ uuid, first_name: 'Priya', last_name: 'Jadhav', ...fields })
      .run();

  const addVisit = (uuid: string, patientUuid: string) =>
    ctx.db.insert(visit).values({ uuid, patientuuid: patientUuid }).run();

  describe('the patients', () => {
    it('gives each held visit as a card: the visit uuid, first and last name, and the ID', () => {
      addPatient('patient-1', { middle_name: 'Rani', openmrs_id: '1002AB-7' });

      expect(readHeldPatients([visitOf('visit-1', 'patient-1')], ctx.db)).toEqual([
        { id: 'visit-1', name: 'Priya Jadhav', openmrsId: 'ID-1002AB-7' },
      ]);
    });

    // Searched on End Shift, not drawn: the legacy's search (PatientMultiChoiceAdapter.java:31-35).
    it('adds the bed stored on the Admission encounter, and none without one', () => {
      addPatient('patient-1');
      addPatient('patient-2');
      ctx.db
        .insert(encounter)
        .values({
          uuid: 'adm-1',
          visituuid: 'visit-1',
          encounter_type_uuid: ENCOUNTER_ADMISSION,
          encounter_time: '2026-12-28T08:00:00.000+0000',
        })
        .run();
      obsRepo.insert({ encounteruuid: 'adm-1', conceptuuid: OBS_BED_NUMBER, value: '12' }, ctx.db);

      const rows = readHeldPatients(
        [visitOf('visit-1', 'patient-1'), visitOf('visit-2', 'patient-2')],
        ctx.db,
      );

      expect(rows).toEqual([
        { id: 'visit-1', name: 'Priya Jadhav', bed: '12' },
        { id: 'visit-2', name: 'Priya Jadhav' },
      ]);
      expect(rows[1]).not.toHaveProperty('bed');
    });

    it('leaves out a missing ID, and a visit whose patient is missing or voided', () => {
      addPatient('patient-1', { openmrs_id: null });
      addPatient('patient-2', { voided: VOIDED_YES });

      const rows = readHeldPatients(
        [
          visitOf('visit-1', 'patient-1'),
          visitOf('visit-2', 'patient-2'),
          visitOf('visit-3', 'patient-3'),
          visitOf('visit-4', null),
        ],
        ctx.db,
      );

      expect(rows).toEqual([{ id: 'visit-1', name: 'Priya Jadhav' }]);
    });

    it('reads the picked visits back in the order given, and skips one it cannot find', () => {
      addPatient('patient-1', { first_name: 'Priya' });
      addPatient('patient-2', { first_name: 'Maya', last_name: 'Gurung' });
      addVisit('visit-1', 'patient-1');
      addVisit('visit-2', 'patient-2');

      const rows = readPatientsByVisit(['visit-2', 'visit-gone', 'visit-1'], ctx.db);

      expect(ids(rows)).toEqual(['visit-2', 'visit-1']);
      expect(rows[0]?.name).toBe('Maya Gurung');
    });
  });

  describe('the nurses', () => {
    const seedNurse = (
      uuid: string,
      given: string,
      location: string,
      ward: string | null,
      useruuid: string | null = `user-${uuid}`,
    ) => {
      providerRepo.upsertMany(
        [{ uuid, role: PROVIDER_ROLE_NURSE, given_name: given, family_name: 'Thapa', useruuid }],
        ctx.db,
      );
      const attribute = (type: string, value: string) =>
        ctx.db
          .insert(providerAttribute)
          .values({
            uuid: `attr-${uuid}-${type}`,
            provideruuid: uuid,
            attributetypeuuid: type,
            value,
          })
          .run();
      attribute(FACILITY, location);
      if (ward) attribute(PROVIDER_WARD, ward);
    };

    const loggedInAs = (providerUuid: string, creatorUuid: string, location = 'location-a') => {
      mockSecureGet.mockImplementation((key: string) =>
        Promise.resolve(key === 'locationUuid' ? location : null),
      );
      mockIdentity.mockResolvedValue({ providerUuid, creatorUuid });
    };

    it('leaves out the other ward: Post Natal for a Labor nurse, Labor for a Post Natal one', () => {
      expect(excludedWard(WARD_LABOR)).toBe(WARD_POST_NATAL);
      expect(excludedWard(WARD_POST_NATAL)).toBe(WARD_LABOR);
      expect(excludedWard(null)).toBeNull();
      expect(excludedWard('Some Other Ward')).toBeNull();
    });

    it('lists the nurses at this facility, never this nurse, by first and last name', async () => {
      seedNurse('me', 'Meena', 'location-a', WARD_LABOR);
      // A second provider row for the same user: the legacy drops it by user uuid.
      seedNurse('me-old', 'Mira', 'location-a', WARD_LABOR, 'user-me');
      seedNurse('asha', 'Asha', 'location-a', WARD_LABOR);
      seedNurse('sunita', 'Sunita', 'location-a', WARD_POST_NATAL);
      seedNurse('rita', 'Rita', 'location-a', null);
      seedNurse('far', 'Farah', 'location-b', WARD_LABOR);
      loggedInAs('me', 'user-me');

      const nurses = await listTransferNurses(ctx.db);

      expect(nurses).toEqual([
        { id: 'asha', name: 'Asha Thapa', userUuid: 'user-asha' },
        { id: 'rita', name: 'Rita Thapa', userUuid: 'user-rita' },
      ]);
    });

    // The legacy matches the user uuid only; a nurse row without one is still this nurse.
    it('leaves out this nurse by her provider uuid too', async () => {
      seedNurse('me', 'Meena', 'location-a', null, null);
      seedNurse('asha', 'Asha', 'location-a', null);
      loggedInAs('me', 'user-me');

      expect(ids(await listTransferNurses(ctx.db))).toEqual(['asha']);
    });

    it('is empty with no setup location, or with no session', async () => {
      seedNurse('asha', 'Asha', 'location-a', null);

      mockSecureGet.mockResolvedValue(null);
      mockIdentity.mockResolvedValue({ providerUuid: 'me', creatorUuid: 'user-me' });
      expect(await listTransferNurses(ctx.db)).toEqual([]);

      loggedInAs('me', 'user-me');
      mockIdentity.mockResolvedValue(null);
      expect(await listTransferNurses(ctx.db)).toEqual([]);
    });
  });
});
