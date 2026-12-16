import { and, eq, ne, sql } from 'drizzle-orm';

import { FACILITY, PROVIDER_SPECIALITY, PROVIDER_WARD } from '../constants/provider';
import { drSpeciality, providerAttribute } from '../schema';
import type { DrSpeciality, ProviderAttribute } from '../schema';
import { VOIDED_NO } from '../syncFlags';
import type { DbHandle } from '../tx';

/**
 * `tbl_provider_attribute` AND `tbl_dr_speciality`. Both live here because the
 * pull sends them down one list and the attribute type decides which table a
 * row lands in — but they are never written by one shared function, because
 * they do not behave alike (see `upsertSpeciality`).
 * PULL-ONLY, like `provider`: no local writes, no dirty flag, no push path.
 */

export type DrSpecialityRow = typeof drSpeciality.$inferInsert;

/**
 * A `tbl_provider_attribute` row. The pull's provider-attribute list uses the
 * same shape, before `upsertManyFromPull` routes a speciality to its own table.
 */
export type ProviderAttributeRow = {
  uuid: string;
  provideruuid: string;
  attributetypeuuid: string;
  value: string | null;
  voided?: number;
};

/** Insertion order. `tbl_provider_attribute` has no timestamp — see `provider.ts`. */
const latestFirst = sql`rowid desc`;

/** The legacy compared this uuid with `equalsIgnoreCase`; keep that. */
const isSpeciality = (typeUuid: string) =>
  typeUuid.toLowerCase() === PROVIDER_SPECIALITY.toLowerCase();

/** Ward and facility, the two types `tbl_provider_attribute` keeps; matched the same way. */
const isWardOrFacility = (typeUuid: string) =>
  [PROVIDER_WARD, FACILITY].some((type) => typeUuid.toLowerCase() === type.toLowerCase());

// ── writes ────────────────────────────────────────────────────────────────

export function upsertProviderAttribute(row: ProviderAttributeRow, on: DbHandle): void {
  on.insert(providerAttribute)
    .values(row)
    .onConflictDoUpdate({ target: providerAttribute.uuid, set: row })
    .run();
}

/**
 * The legacy's `tbl_dr_speciality.value` was `TEXT UNIQUE`, written with REPLACE, so a
 * row with the same name, from any provider, went first. Done here with a delete, since
 * our schema has no UNIQUE. The table is a list of names, not one row per provider.
 */
export function upsertSpeciality(row: DrSpecialityRow, on: DbHandle): void {
  if (row.value != null) {
    on.delete(drSpeciality)
      .where(and(eq(drSpeciality.value, row.value), ne(drSpeciality.uuid, row.uuid)))
      .run();
  }
  on.insert(drSpeciality)
    .values(row)
    .onConflictDoUpdate({ target: drSpeciality.uuid, set: row })
    .run();
}

/**
 * As the legacy (`ProviderAttributeLIstDAO.java:60-75`): only a row whose `voided` is 0;
 * a speciality to `tbl_dr_speciality`, a ward or facility to `tbl_provider_attribute`,
 * and the rest dropped with no log. So a ward the server voids stays live here.
 */
export function upsertManyFromPull(rows: ProviderAttributeRow[], on: DbHandle): void {
  for (const row of rows) {
    // A missing voided counts as 0, as it does for any new row.
    if ((row.voided ?? VOIDED_NO) !== VOIDED_NO) continue;
    if (isSpeciality(row.attributetypeuuid)) {
      upsertSpeciality(row, on);
    } else if (isWardOrFacility(row.attributetypeuuid)) {
      upsertProviderAttribute(row, on);
    }
  }
}

// ── reads ─────────────────────────────────────────────────────────────────

/** Live attribute rows for one provider, newest first. */
export function listByProvider(providerUuid: string, on: DbHandle): ProviderAttribute[] {
  return on
    .select()
    .from(providerAttribute)
    .where(
      and(
        eq(providerAttribute.provideruuid, providerUuid),
        eq(providerAttribute.voided, VOIDED_NO),
      ),
    )
    .orderBy(latestFirst)
    .all();
}

/**
 * The newest live value of one attribute type. `provider.ts` has a named
 * wrapper over this shape for the ward, which is the only hot caller.
 */
export function findValue(
  providerUuid: string,
  attributeTypeUuid: string,
  on: DbHandle,
): string | null {
  const row = on
    .select({ value: providerAttribute.value })
    .from(providerAttribute)
    .where(
      and(
        eq(providerAttribute.provideruuid, providerUuid),
        eq(providerAttribute.attributetypeuuid, attributeTypeUuid),
        eq(providerAttribute.voided, VOIDED_NO),
      ),
    )
    .orderBy(latestFirst)
    .limit(1)
    .get();

  return row?.value ?? null;
}

/** The one speciality read with a live caller — an existence check on the name. */
export function specialityExists(value: string, on: DbHandle): boolean {
  const row = on
    .select({ uuid: drSpeciality.uuid })
    .from(drSpeciality)
    .where(and(eq(drSpeciality.value, value), eq(drSpeciality.voided, VOIDED_NO)))
    .limit(1)
    .get();

  return row !== undefined;
}

/** Live specialities for one provider, A-Z. The legacy had no ordering at all. */
export function listSpecialitiesByProvider(
  providerUuid: string,
  on: DbHandle,
): DrSpeciality[] {
  return on
    .select()
    .from(drSpeciality)
    .where(
      and(eq(drSpeciality.provideruuid, providerUuid), eq(drSpeciality.voided, VOIDED_NO)),
    )
    .orderBy(drSpeciality.value)
    .all();
}
