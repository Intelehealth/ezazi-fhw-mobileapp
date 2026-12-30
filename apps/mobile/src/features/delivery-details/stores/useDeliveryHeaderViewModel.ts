import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getDb, onTablesChanged } from '@/core/db';
import { obs, patient } from '@/core/db/schema';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { ageInYears, nowMs } from '@/core/utils/datetime';
import { logger } from '@/core/utils/logger';

import { readDeliveryHeader, type DeliveryHeaderRow } from '../data/deliveryHeaderReader';

/** The patient as the form's header shows them. */
export interface DeliveryHeaderPatient {
  name: string;
  /** "EZ-10517 · 28 years · G1", already put together. */
  identityLine: string;
  /** "EZ-10517": the success dialog's PATIENT ID (2026-12-29). */
  patientId: string;
  /** "28 years", the same number as the identity line; null without a date of birth. */
  ageText: string | null;
}

// Gravida is an Admission obs, so a new obs row can change the line.
const WATCHED_TABLES = [patient, obs];

const fullName = (row: DeliveryHeaderRow): string =>
  [row.firstName, row.middleName, row.lastName].filter((part) => part && part.trim()).join(' ');

/** The header's ViewModel: the visit's patient once the database is ready, re-read on any write to its tables. */
export function useDeliveryHeaderViewModel(visitUuid: string): DeliveryHeaderPatient | null {
  const { t } = useTranslation();
  const dbReady = useDbBootstrapStore((state) => state.phase === 'ready');
  const [row, setRow] = useState<DeliveryHeaderRow | null>(null);

  useEffect(() => {
    if (!dbReady) return undefined;
    const load = () => {
      try {
        setRow(readDeliveryHeader(visitUuid, getDb()));
      } catch (error: unknown) {
        logger.error('[deliveryDetails] header read failed', error);
      }
    };
    load();
    return onTablesChanged(WATCHED_TABLES, load);
  }, [visitUuid, dbReady]);

  return useMemo(() => {
    if (!row) return null;
    const ezId = row.openmrsId ?? '';
    const gravida = row.gravida ? t('delivery.header.gravida', { gravida: row.gravida }) : t('delivery.header.gravidaMissing');
    const age = ageInYears(row.dateOfBirth, nowMs()); // null: no date of birth, no age shown
    return {
      name: fullName(row),
      patientId: ezId,
      ageText: age === null ? null : t('deliverySummary.ageYears', { age }),
      identityLine:
        age === null
          ? t('delivery.header.identityLineNoAge', { ezId, gravida })
          : t('delivery.header.identityLine', { ezId, age, gravida }),
    };
  }, [row, t]);
}
