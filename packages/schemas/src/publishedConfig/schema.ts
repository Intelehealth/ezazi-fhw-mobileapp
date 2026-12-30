import { z } from 'zod';

/** Most options one field or input may list; a longer list belongs in a master-data catalogue. */
export const MAX_OPTIONS = 200;
/** Most medicines the document may carry; a longer list belongs in a master-data catalogue. */
export const MAX_MEDICINES = 2000;

/** Document shapes this package can read. A higher `schemaVersion` needs an app update. */
export const SUPPORTED_SCHEMA_VERSIONS = [1] as const;

/** A label's language key: `en`, `hi`, `ne`, or a region form such as `en-IN`. */
export const LANGUAGE_KEY_PATTERN = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

/** Language code → text. Optional everywhere: the app's translation is the default label. */
const labelSchema = z.record(z.string().regex(LANGUAGE_KEY_PATTERN), z.string());

const optionSchema = z.object({
  value: z.string().min(1),
  label: labelSchema.optional(),
  isEnabled: z.boolean(),
  isAlert: z.boolean().optional(),
  /** Fields that show when this option is picked (for example Other, then its text box). Same field shape. */
  get children() {
    return z.array(fieldSchema).optional();
  },
});

/**
 * What a text field accepts. `Number`: digits only. `Alphanumeric`: letters and digits (A-Z, 0-9).
 * `Text`: any characters. `allowedSymbols` adds extra characters to `Number` and `Alphanumeric`.
 * A fixed rule of the app (for example, letters only in a name) stays in the app, not in the document.
 */
export const INPUT_TYPES = ['Text', 'Number', 'Alphanumeric'] as const;

/**
 * What a field holds (its data type, not the widget the app draws for it). `Integer` and `Decimal` are numbers,
 * `Option` is one or many choices (`multiSelect`), `Photo` is a picture.
 */
export const DATA_TYPES = ['Text', 'Number', 'Integer', 'Decimal', 'Alphanumeric', 'Date', 'Time', 'Option', 'Photo'] as const;

/** Units of a date or time limit. */
export const LIMIT_UNITS = ['minutes', 'hours', 'days', 'weeks', 'months', 'years'] as const;

/**
 * One end of a date or time range.
 *   { value: -10, unit: 'days' }                 10 days ago (a negative value is the past; 0 is now)
 *   { field: 'visitDetails.activeLabourDate' }   that field's own value
 *   { field: 'visitDetails.edd', value: -4, unit: 'weeks' }   4 weeks before that field
 */
const limitSchema = z
  .object({
    field: z.string().min(1).optional(),
    value: z.number().optional(),
    unit: z.enum(LIMIT_UNITS).optional(),
  })
  .refine((limit) => (limit.value === undefined) === (limit.unit === undefined), {
    message: 'value and unit go together',
  })
  .refine((limit) => limit.field !== undefined || limit.value !== undefined, {
    message: 'a limit needs a field or a value',
  });

/** The time from another field to this one, in minutes: over `maxMinutes` blocks, over `warnAfterMinutes` warns. */
const intervalSchema = z.object({
  from: z.string().min(1),
  maxMinutes: z.number().positive().optional(),
  warnAfterMinutes: z.number().positive().optional(),
});

const validationSchema = z.object({
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
  unit: z.string().optional(),
  decimals: z.number().int().min(0).optional(),
  minLength: z.number().int().min(0).optional(),
  maxLength: z.number().int().min(1).nullable().optional(),
  inputType: z.enum(INPUT_TYPES).optional(),
  allowedSymbols: z.string().optional(),
  pattern: z.string().nullable().optional(),
  callingCode: z.string().optional(),
  /** Under the minimum age (the latest allowed date of birth): block the save, or only warn. */
  belowMinAge: z.enum(['block', 'softWarning']).optional(),
  minDate: limitSchema.optional(),
  maxDate: limitSchema.optional(),
  minTime: limitSchema.optional(),
  maxTime: limitSchema.optional(),
  interval: intervalSchema.optional(),
});

/**
 * The normal range of a field; a value outside it raises the alert (the three-layer rule: a number here wins over
 * the client profile and the Android base in `@ezazi/clinical-rules`, only for a bound the field already has).
 * `min` is where the normal range starts, `max` where it ends; `minInclusive` / `maxInclusive` say whether that
 * number itself is normal (`{ min: 60, minInclusive: true, max: 120, maxInclusive: false }`: 60 is normal, 120 alerts).
 * A side that is not sent has no alert.
 */
const alertSchema = z.object({
  min: z.number().optional(),
  minInclusive: z.boolean().optional(),
  max: z.number().optional(),
  maxInclusive: z.boolean().optional(),
});

const inputSchema = z.object({
  key: z.string().min(1),
  label: labelSchema.optional(),
  validation: validationSchema.optional(),
  options: z.array(optionSchema).max(MAX_OPTIONS).optional(),
});

export const fieldSchema = z.object({
  key: z.string().min(1),
  label: labelSchema.optional(),
  isEnabled: z.boolean(),
  isMandatory: z.boolean(),
  isEditable: z.boolean().default(true), // absent: editable, as Android
  validation: validationSchema.optional(),
  alert: alertSchema.optional(),
  options: z.array(optionSchema).max(MAX_OPTIONS).optional(),
  inputs: z.array(inputSchema).optional(),
  multiSelect: z.boolean().optional(),
  source: z.enum(['freeText', 'masterData']).optional(),
  catalogue: z.string().optional(),
  entryMode: z.string().optional(),
  captureMode: z.enum(['dob', 'age', 'dobOrAge']).optional(),
  derivedFrom: z.string().optional(),
  /** Not sent: the resolver writes it from `options[].children`. The field shows when any of these options is picked. */
  shownWhen: z.array(z.object({ field: z.string().min(1), option: z.string().min(1) })).optional(),
  /** What the field holds; see `DATA_TYPES`. The app picks the widget. */
  inputType: z.enum(DATA_TYPES).optional(),
  /** A value the app works out from other fields, for example `totalBirth + totalAbortion + 1`. */
  formula: z.string().optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).nullable().optional(),
  defaultFromUserProfile: z.boolean().optional(),
  appliesTo: z.array(z.string()).optional(),
  classificationStandard: z.string().nullable().optional(),
  codingStandard: z.string().nullable().optional(),
  viabilityThresholdWeeks: z.number().nullable().optional(),
});

const addressLevelSchema = z.object({
  key: z.string().min(1),
  label: labelSchema.optional(),
  isEnabled: z.boolean(),
  isMandatory: z.boolean(),
  source: z.enum(['freeText', 'masterData']),
  defaultValue: z.string().nullable().optional(),
  hideWhenSingleOption: z.boolean().optional(),
  inputType: z.enum(DATA_TYPES).optional(),
  isEditable: z.boolean().optional(),
  multiSelect: z.boolean().optional(),
});

const sectionSchema = z.object({
  key: z.string().min(1),
  label: labelSchema.optional(),
  isEnabled: z.boolean(),
  fields: z.array(fieldSchema),
  repeat: z.object({ maxCount: z.number().int().min(1) }).optional(),
  addressHierarchy: z.object({ levels: z.array(addressLevelSchema).min(1) }).optional(),
});

/** Care team: 0 to `maxSlots` clinicians, each with a label, one eligible role, mandatory or not, and an order. */
const careTeamSchema = z.object({
  maxSlots: z.number().int().min(1),
  slots: z.array(
    z.object({
      key: z.string().min(1),
      label: labelSchema.optional(),
      eligibleRole: z.string().min(1),
      isMandatory: z.boolean(),
      displayOrder: z.number().int().min(1),
    }),
  ),
});

/** Parity vs age (soft warning only): on or off, and the two numbers it uses. */
const parityRuleSchema = z.object({
  isEnabled: z.boolean(),
  enforcement: z.enum(['softWarning', 'hardBlock']).optional(),
  /** The warning condition in words, for the admin screen; the app applies its own fixed formula. */
  warnWhen: z.string().optional(),
  minAgeOfFirstPregnancyYears: z.number().int().min(0),
  minIntervalBetweenPregnanciesMonths: z.number().int().min(1),
});

const fieldScreen = z.object({ fields: z.array(fieldSchema) });
const sectionScreen = z.object({ sections: z.array(sectionSchema) });

const switchSchema = z.object({ isEnabled: z.boolean() });
const rolesSchema = z.array(z.string());

const jsonParamSchema = z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]);

export const publishedConfigSchema = z.object({
  schemaVersion: z.number().int(),
  configVersion: z.number().int().min(0),
  profile: z.object({
    id: z.string().min(1),
    clientName: z.string(),
    countryCode: z.string().nullable(),
    updatedAt: z.string().nullable(),
  }),
  locale: z.object({
    languages: z
      .array(z.object({ code: z.string().min(2), name: z.string(), enName: z.string(), isDefault: z.boolean() }))
      .min(1),
    calendar: z.enum(['AD', 'BS']).nullable(),
    dateFormat: z.string().nullable(),
    timeFormat: z.enum(['12h', '24h']),
    temperatureUnit: z.enum(['degC', 'degF']).optional(),
  }),
  /** The admin's look and name as a key/value list (primaryColor, secondaryColor, appName, logo ...). */
  themeConfig: z.array(z.object({ key: z.string().min(1), value: z.unknown().optional(), defaultValue: z.unknown().optional() })).optional(),
  publishedAt: z.string().optional(),
  publishedBy: z.string().optional(),
  branding: z.object({
    appName: z.string().nullable(),
    logos: z.array(
      z.object({
        slot: z.enum(['primary', 'partner', 'ministry', 'donor']),
        url: z.string().min(1),
        placement: z.array(z.enum(['splash', 'login', 'header', 'print'])),
      }),
    ),
    theme: z
      .object({
        primary: z.string(),
        primaryDark: z.string(),
        secondary: z.string(),
        fontFamily: z.string().optional(),
        colorScheme: z.enum(['light', 'dark', 'system']).optional(),
      })
      .nullable(),
    print: z.object({ paperSize: z.string(), header: z.string().nullable(), footer: z.string().nullable() }),
  }),
  auth: z.object({
    passwordPolicy: z.object({
      minLength: z.number().int().min(1),
      requireDigit: z.boolean(),
      requireLowercase: z.boolean(),
      requireUppercase: z.boolean(),
      requireSymbol: z.boolean(),
      symbols: z.string(),
      expiryDays: z.number().int().min(1).nullable(),
    }),
    forgotPassword: z.object({ isEnabled: z.boolean(), channels: z.array(z.string()) }),
  }),
  // Stage 3 (the delivery form) is always on: only its fields are configurable. Stage 4 can be switched off.
  features: z.object({
    stage4: switchSchema,
    chat: switchSchema.extend({ roles: rolesSchema, retentionDays: z.number().int().min(1).nullable() }),
    videoCall: switchSchema.extend({ roles: rolesSchema, bandwidthProfile: z.string() }),
    viewLcg: switchSchema.extend({ paperSize: z.string(), exportRoles: rolesSchema }),
    postpartumReport: switchSchema.extend({
      exportRoles: rolesSchema,
      indicators: z.union([z.literal('all'), z.array(z.string())]),
    }),
  }),
  screens: z.object({
    setup: fieldScreen,
    registration: sectionScreen,
    visitDetails: sectionScreen.extend({ careTeam: careTeamSchema, parityVsAge: parityRuleSchema }),
    stage1: fieldScreen,
    stage1End: fieldScreen,
    stage2: fieldScreen,
    stage2End: fieldScreen,
    stage3: sectionScreen,
    stage4: sectionScreen,
    stage4End: fieldScreen,
  }),
  /** Deprecated: rules now sit on their field or screen. Read and ignored; removed in a later version. */
  crossFieldRules: z
    .array(
      z.object({
        key: z.string().min(1),
        isEnabled: z.boolean(),
        enforcement: z.enum(['softWarning', 'hardBlock', 'derived']),
        params: z.record(z.string(), jsonParamSchema),
      }),
    )
    .optional(),
  /**
   * Risk score numbers (the three-layer rule: a value here wins over the client profile and the
   * Android base in `@ezazi/clinical-rules`). Null or absent: the app's own numbers.
   */
  riskScore: z
    .object({
      redObs: z.number().nullable().optional(),
      cervixStalled: z.number().nullable().optional(),
      highAbove: z.number().nullable().optional(),
      mediumFrom: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  masterData: z.object({
    medicines: z.array(
      z.object({
        name: z.string().min(1),
        form: z.string(),
        strength: z.string(),
        dosageUnit: z.string(),
        route: z.string(),
        isEnabled: z.boolean(),
      }),
    ).max(MAX_MEDICINES),
  }),
});

/**
 * The document as the server must send it: the same shape, plus the version rules the app applies
 * to every server document (`schemaVersion` one this package reads, `configVersion` a whole number
 * of 1 or more). `publishedConfigSchema` also reads the app's own fallback, which is version 0.
 */
export const publishedConfigResponseSchema = publishedConfigSchema.extend({
  schemaVersion: z.literal(SUPPORTED_SCHEMA_VERSIONS),
  configVersion: z.number().int().min(1),
});

export type PublishedConfig = z.infer<typeof publishedConfigSchema>;
export type FieldConfig = z.infer<typeof fieldSchema>;
export type OptionConfig = z.infer<typeof optionSchema>;
export type FieldValidation = z.infer<typeof validationSchema>;
export type SectionConfig = z.infer<typeof sectionSchema>;
export type FeatureName = keyof PublishedConfig['features'];
export type ScreenName = keyof PublishedConfig['screens'];
