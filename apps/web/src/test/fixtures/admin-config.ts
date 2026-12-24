import type {
  AdminApiField,
  AdminFieldRow,
  ConfigStatus,
} from '../../types/admin-config.types';

/** One field as a section's GET /all returns it. */
export function apiField(
  overrides: Partial<AdminApiField> = {}
): AdminApiField {
  const key = overrides.key ?? 'firstName';
  return {
    id: 1,
    key,
    name: key,
    label: { en: key },
    inputType: 'Text',
    isEnabled: true,
    isMandatory: false,
    isEditable: true,
    isLocked: false,
    platform: 'Mobile',
    updatedAt: '2026-02-04T10:00:00.000Z',
    ...overrides,
  };
}

/** One table row, as utils/admin-fields.ts builds it. */
export function fieldRow(
  overrides: Partial<AdminFieldRow> = {}
): AdminFieldRow {
  return {
    id: 1,
    key: 'middleName',
    title: 'Middle Name',
    label: { en: 'Middle Name', hi: 'मध्य नाम' },
    typeLabel: 'Text',
    platform: 'Mobile',
    updatedAt: '2026-02-04T10:00:00.000Z',
    number: '1',
    isEnabled: true,
    isMandatory: false,
    isEditable: true,
    isLocked: false,
    parentTitle: null,
    canToggle: { isEnabled: true, isMandatory: true, isEditable: true },
    ...overrides,
  };
}

export function configStatus(
  keys: ConfigStatus['keys'] = [
    {
      key: 'screens.registration',
      published: false,
      lastPublish: {
        version: 3,
        publishedAt: '2026-10-28T09:00:00.000Z',
        publishedBy: 'Sakshi Patil',
      },
    },
  ]
): ConfigStatus {
  return { latest: keys.find(k => k.lastPublish)?.lastPublish ?? null, keys };
}
