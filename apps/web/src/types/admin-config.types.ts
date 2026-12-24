/*
 * The configuration service's admin API (elcg-backend-service/configuration):
 * publish status, publishing one section, and each section's fields. See that
 * service's src/docs/openapi.yaml.
 */

/** A label per language code, e.g. `{ en: 'First Name', hi: '…' }`. */
export type FieldLabel = Record<string, string>;

/** One publish: the bundle version, when and by whom. */
export interface PublishInfo {
  version: number;
  publishedAt: string;
  /** null for publishes made before the service recorded the publisher. */
  publishedBy: string | null;
}

/** One config key: false `published` means it has changes not yet published. */
export interface ConfigKeyStatus {
  key: string;
  /** False until first published, and after every change since the last publish. */
  published: boolean;
  /**
   * Changes the apps do not have: `!published` once published; before that,
   * whether the section differs from its seeded default. Absent from a
   * server older than Discard Changes.
   */
  hasChanges?: boolean;
  /** The publish that shipped the key's current published value; null until first published. */
  lastPublish: PublishInfo | null;
}

/** GET /api/config/status */
export interface ConfigStatus {
  latest: PublishInfo | null;
  keys: ConfigKeyStatus[];
}

/** POST /api/config/publish */
export interface PublishResult {
  success: true;
  version: number;
  /** The keys this version shipped at a new value. */
  keys: string[];
}

/**
 * One field as a section's GET /all returns it: the published field plus its
 * admin details. Lock flags a module does not have are absent.
 */
export interface AdminApiField {
  id: number;
  key: string;
  name: string;
  label: FieldLabel | null;
  inputType: string;
  isEnabled: boolean;
  isMandatory: boolean;
  /** Absent where the setting does not apply (patient registration's gender and address levels). */
  isEditable?: boolean;
  isLocked: boolean;
  isMandatoryLocked?: boolean;
  followsParent?: boolean;
  /** The key of the section the field is in (visit details, Stage 3, Stage 4). */
  section?: string;
  /**
   * The field's options; a dependent field is nested in the `children` of the
   * option that reveals it (visit details, Stage 3, Stage 4).
   */
  options?: { value: string; children?: AdminApiField[] }[];
  /** The field whose answer reveals this one, and that answer; null at the top level. */
  parentKey?: string | null;
  parentValue?: string | null;
  /** Patient registration: the field this one is worked out from (age ← dateOfBirth). */
  derivedFrom?: string;
  platform: string | null;
  updatedAt: string;
}

export interface AdminApiSection {
  key: string;
  label: FieldLabel | null;
  isEnabled: boolean;
  fields: AdminApiField[];
  /** Patient registration's address section: country, province, district. */
  addressHierarchy?: { levels: AdminApiField[] };
}

/** The switches each row has. */
export type FieldFlag = 'isEnabled' | 'isMandatory' | 'isEditable';

/** One table row, the same for every section (utils/admin-fields.ts builds it). */
export interface AdminFieldRow {
  id: number;
  key: string;
  /** The English label, else the admin name. */
  title: string;
  label: FieldLabel;
  typeLabel: string;
  platform: string | null;
  updatedAt: string;
  /** "4", or "4.1" for a field that follows the one above it. */
  number: string;
  isEnabled: boolean;
  isMandatory: boolean;
  /** null where the field has no editable setting. */
  isEditable: boolean | null;
  isLocked: boolean;
  /** The field this one follows (its parent answer, or the field it is worked out from). */
  parentTitle: string | null;
  canToggle: Record<FieldFlag, boolean>;
}

/** One tab of a section's table. */
export interface AdminFieldTab {
  key: string;
  label: string;
  fields: AdminFieldRow[];
}

/** A change to one field: a switch, or its name. */
export type AdminFieldChange =
  | { kind: 'flag'; flag: FieldFlag; value: boolean }
  | { kind: 'label'; label: FieldLabel };

/** One theme key as GET /api/themeConfig/all returns it (`imagesWithText` comes parsed). */
export interface ThemeConfigItem {
  key: string;
  value: unknown;
}

/**
 * The White Labelling screen's keys, read out of GET /api/themeConfig/all.
 * Images are paths relative to the configuration service (`assets/images/…`);
 * the help tour is the JSON text as the service stores it.
 */
export interface ThemeSettings {
  appName: string;
  logo: string;
  thumbnailLogo: string;
  primaryColor: string;
  secondaryColor: string;
  helpTourConfig: string;
}

export type ThemeImageKey = 'logo' | 'thumbnailLogo';

/**
 * One White Labelling Save, for PUT /api/themeConfig/save: only the keys that
 * changed. The help tour is its JSON text; a logo is the picked file.
 */
export interface ThemeSave {
  appName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  helpTourConfig?: string;
  logo?: File;
  thumbnailLogo?: File;
}
