import {
  appStateRepo,
  encounterRepo,
  locationRepo,
  obsRepo,
  patientRepo,
  providerAttributeRepo,
  providerRepo,
  visitAttributeRepo,
  visitRepo,
} from '@/core/db/repositories';
import { VOIDED_YES } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import {
  toEncounterRow,
  toLocationRow,
  toObsRow,
  toPatientAttributeRow,
  toPatientRow,
  toProviderAttributeRow,
  toProviderRow,
  toVisitAttributeRow,
  toVisitRow,
} from '@/core/sync/mappers/dtoToRow';
import { toEncounterDTO } from '@/core/sync/models/pull/encounterDto';
import { toLocationDTO } from '@/core/sync/models/pull/locationDto';
import { toObsDTO } from '@/core/sync/models/pull/obsDto';
import { toPatientAttributesDTO } from '@/core/sync/models/pull/patientAttributesDto';
import { toPatientDTO } from '@/core/sync/models/pull/patientDto';
import { toProviderAttributeListDTO } from '@/core/sync/models/pull/providerAttributeListDto';
import { toProviderDTO } from '@/core/sync/models/pull/providerDto';
import type { PullData, RawRow } from '@/core/sync/models/pull/pullDto';
import { toVisitAttributeDTO } from '@/core/sync/models/pull/visitAttributeDto';
import { toVisitDTO } from '@/core/sync/models/pull/visitDto';
import { logger } from '@/core/utils/logger';

/**
 * Writes one pulled page into the database. The legacy's `SyncDAO.SyncData()`.
 *
 * ONE transaction: every list lands or none does, and the cursor commits with
 * the rows it describes. The legacy had no transaction around this at all.
 *
 * The cursor is a parameter, never read off `data`. Every page of a run repeats
 * the same `pullexecutedtime`, so only the caller knows which page is the last.
 * Pass `null` for every other page and the cursor does not move.
 *
 * Lists are written parents before children. An absent list is a no-op. A
 * failure throws and rolls the whole page back.
 *
 * Rows are written straight through, clean, with no conflict guard, on purpose:
 * the pull is a delta of server changes, so a row whose only change is an unsent
 * local edit is not in it. The one skip: voided obs on the first sync (below).
 */
export function savePullData(data: PullData, cursor: string | null, on: DbHandle): void {
  transact((tx) => {
    const firstSync = appStateRepo.hasNeverPulled(tx);

    if (data.locationlist) {
      locationRepo.replaceAllFromPull(
        mapDroppingNulls('locationlist', data.locationlist, toLocationDTO, toLocationRow),
        tx,
      );
    }

    if (data.providerlist) {
      providerRepo.upsertMany(
        mapDroppingNulls('providerlist', data.providerlist, toProviderDTO, toProviderRow),
        tx,
      );
    }

    if (data.providerAttributeList) {
      providerAttributeRepo.upsertManyFromPull(
        mapDroppingNulls(
          'providerAttributeList',
          data.providerAttributeList,
          toProviderAttributeListDTO,
          toProviderAttributeRow,
        ),
        tx,
      );
    }

    if (data.patientlist) {
      patientRepo.upsertPatients(
        mapDroppingNulls('patientlist', data.patientlist, toPatientDTO, toPatientRow),
        tx,
      );
    }

    if (data.patientAttributesList) {
      patientRepo.upsertPatientAttributesFromServer(
        mapDroppingNulls(
          'patientAttributesList',
          data.patientAttributesList,
          toPatientAttributesDTO,
          toPatientAttributeRow,
        ),
        tx,
      );
    }

    if (data.visitlist) {
      visitRepo.upsertManyFromServer(
        mapDroppingNulls('visitlist', data.visitlist, toVisitDTO, toVisitRow),
        tx,
      );
    }

    if (data.visitAttributeList) {
      const { skipped } = visitAttributeRepo.upsertManyFromPull(
        mapDroppingNulls(
          'visitAttributeList',
          data.visitAttributeList,
          toVisitAttributeDTO,
          toVisitAttributeRow,
        ),
        tx,
      );
      if (skipped.length > 0) {
        logger.info('[sync] pull: visitAttributeList types not stored', skipped);
      }
    }

    if (data.encounterlist) {
      encounterRepo.upsertMany(
        mapDroppingNulls('encounterlist', data.encounterlist, toEncounterDTO, toEncounterRow),
        tx,
      );
    }

    if (data.obslist) {
      const rows = mapDroppingNulls('obslist', data.obslist, toObsDTO, toObsRow);
      // The first sync does not store voided obs; later pulls do. The legacy's rule
      // (ObsDAO.java:71-72), kept by Arpan on 2026-12-08.
      obsRepo.upsertManyFromServer(
        firstSync ? rows.filter((row) => row.voided !== VOIDED_YES) : rows,
        tx,
      );
    }

    if (cursor !== null) appStateRepo.setPullCursor(cursor, tx);
  }, on);
}

/** Reads and maps one list, dropping the rows its mapper returned `null` for. */
function mapDroppingNulls<D, R>(
  list: string,
  raw: RawRow[],
  read: (row: RawRow) => D,
  toRow: (dto: D) => R | null,
): R[] {
  const rows: R[] = [];
  for (const item of raw) {
    const row = toRow(read(item));
    if (row !== null) rows.push(row);
  }

  const dropped = raw.length - rows.length;
  if (dropped > 0) {
    logger.info(
      `[sync] pull: ${list} rows dropped, a required uuid or value was missing or blank`,
      dropped,
    );
  }
  return rows;
}
