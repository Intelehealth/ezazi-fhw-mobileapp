import type { AdminFieldSource } from '../modules/admin-actions/admin-sections';
import type {
  AdminApiField,
  AdminApiSection,
  AdminFieldRow,
  AdminFieldTab,
} from '../types/admin-config.types';

/*
 * Turns each module's GET /all response into the same tabs of rows, so the
 * table never needs to know which section it shows.
 */

function titleOf(field: AdminApiField): string {
  return field.label?.en || field.name;
}

/**
 * One row. A locked field cannot be hidden or made optional; a field that
 * follows another (a parent answer, or the field it is worked out from) can
 * only be renamed, as the design's note on child fields says.
 */
function toRow(
  field: AdminApiField,
  number: string,
  parentTitle: string | null
): AdminFieldRow {
  const follows = parentTitle !== null;
  const isEditable = field.isEditable ?? null;
  return {
    id: field.id,
    key: field.key,
    title: titleOf(field),
    label: field.label ?? { en: field.name },
    typeLabel: field.inputType,
    platform: field.platform,
    updatedAt: field.updatedAt,
    number,
    isEnabled: field.isEnabled,
    isMandatory: field.isMandatory,
    isEditable,
    isLocked: field.isLocked,
    parentTitle,
    canToggle: {
      isEnabled: !field.isLocked && !follows,
      isMandatory: !(field.isMandatoryLocked ?? field.isLocked) && !follows,
      isEditable: isEditable !== null && !follows,
    },
  };
}

interface ParentRow {
  number: string;
  title: string;
  children: number;
}

/**
 * Rows numbered 1, 2, … with every dependent field right under its parent:
 * the fields nested in a parent option's `children` (visit details, Stage 3,
 * Stage 4) are numbered 4.1, 4.2 (4.1.1 a level further down) and named after
 * the parent. A `followsParent` field still sent at the top level is numbered
 * under the row above it, which is its parent in seed order. A patient
 * registration field `derivedFrom` another (age ← date of birth) keeps its own
 * number and names that field.
 */
function toRows(
  fields: AdminApiField[],
  all: AdminApiField[]
): AdminFieldRow[] {
  const rows: AdminFieldRow[] = [];
  let count = 0;
  let previousTop: ParentRow | null = null;

  const visit = (field: AdminApiField, parent: ParentRow | null): void => {
    const under = parent ?? (field.followsParent ? previousTop : null);
    let number: string;
    let parentTitle: string | null;
    if (under) {
      under.children += 1;
      number = `${under.number}.${under.children}`;
      parentTitle = under.title;
    } else {
      count += 1;
      number = String(count);
      const derivedFrom = field.derivedFrom
        ? all.find(other => other.key === field.derivedFrom)
        : undefined;
      parentTitle = derivedFrom ? titleOf(derivedFrom) : null;
    }
    rows.push(toRow(field, number, parentTitle));

    const self: ParentRow = { number, title: titleOf(field), children: 0 };
    if (!under) previousTop = self;
    for (const option of field.options ?? []) {
      for (const child of option.children ?? []) visit(child, self);
    }
  };

  for (const field of fields) visit(field, null);
  return rows;
}

function sectionsToTabs(sections: AdminApiSection[]): AdminFieldTab[] {
  const all = sections.flatMap(section => [
    ...(section.addressHierarchy?.levels ?? []),
    ...section.fields,
  ]);
  return sections.map(section => {
    const fields = [
      ...(section.addressHierarchy?.levels ?? []),
      ...section.fields,
    ];
    return {
      key: section.key,
      label: section.label?.en || section.key,
      fields: toRows(fields, all),
    };
  });
}

/** The tabs of a section from its GET /all body; throws on a body of another shape. */
export function toAdminFieldTabs(
  source: AdminFieldSource,
  body: unknown
): AdminFieldTab[] {
  const data = body as Record<string, { sections?: AdminApiSection[] }>;
  switch (source) {
    case 'patientRegistration':
      return sectionsToTabs(expectArray(data.registration?.sections));
    case 'stage3':
      return sectionsToTabs(expectArray(data.stage3?.sections));
    case 'stage4':
      return sectionsToTabs(expectArray(data.stage4?.sections));
    case 'visitDetails':
      return sectionsToTabs(expectArray(data.visitDetails?.sections));
  }
}

function expectArray<T>(value: T[] | undefined): T[] {
  if (!Array.isArray(value))
    throw new Error('Unexpected response from the server.');
  return value;
}
