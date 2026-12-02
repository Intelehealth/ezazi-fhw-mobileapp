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
});

const validationSchema = z.object({
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
  unit: z.string().optional(),
  decimals: z.number().int().min(0).optional(),
  minLength: z.number().int().min(0).optional(),
  maxLength: z.number().int().min(1).nullable().optional(),
  charset: z.enum(['any', 'digits', 'alphanumeric', 'latinLetters', 'unicodeLetters']).optional(),
  allowedSymbols: z.string().optional(),
  pattern: z.string().nullable().optional(),
  callingCode: z.string().optional(),
  minAgeYears: z.number().int().min(0).nullable().optional(),
  maxAgeYears: z.number().int().min(0).nullable().optional(),
  belowMinAge: z.enum(['block', 'softWarning']).optional(),
  allowFuture: z.boolean().optional(),
  backEntryWindow: z
    .object({ value: z.number().positive(), unit: z.enum(['hours', 'days', 'weeks']) })
    .nullable()
    .optional(),
});

/**
 * Alert thresholds for a field (the three-layer rule: a number here wins over the client profile and
 * the Android base in `@ezazi/clinical-rules`, only for a bound the field already has).
 */
const alertSchema = z.object({
  below: z.number().optional(),
  atOrBelow: z.number().optional(),
  above: z.number().optional(),
  atOrAbove: z.number().optional(),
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
  derivedBy: z.string().optional(),
  derivedFrom: z.string().optional(),
  derivation: z.object({ method: z.string(), allowManualOverride: z.boolean() }).optional(),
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
});

const sectionSchema = z.object({
  key: z.string().min(1),
  label: labelSchema.optional(),
  isEnabled: z.boolean(),
  fields: z.array(fieldSchema),
  repeat: z.object({ maxCount: z.number().int().min(1) }).optional(),
  addressHierarchy: z.object({ levels: z.array(addressLevelSchema).min(1) }).optional(),
});

const careTeamSchema = z.object({
  maxSlots: z.number().int().min(1),
  slots: z.array(
    z.object({
      key: z.string().min(1),
      label: labelSchema.optional(),
      eligibleRoles: z.array(z.string()),
      isEnabled: z.boolean(),
      isMandatory: z.boolean(),
      multiSelect: z.boolean(),
      printOnLcg: z.boolean(),
    }),
  ),
  escalation: z.object({ alertSlot: z.string(), fallbackSlot: z.string().nullable(), channel: z.string() }),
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
    name: z.string(),
    countryCode: z.string().nullable(),
    publishedAt: z.string().nullable(),
  }),
  locale: z.object({
    languages: z
      .array(z.object({ code: z.string().min(2), name: z.string(), enName: z.string(), isDefault: z.boolean() }))
      .min(1),
    calendar: z.enum(['AD', 'BS']).nullable(),
    dateFormat: z.string().nullable(),
    timeFormat: z.enum(['12h', '24h']),
  }),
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
    visitDetails: fieldScreen.extend({ careTeam: careTeamSchema }),
    stage1: fieldScreen,
    stage1End: fieldScreen,
    stage2: fieldScreen,
    stage2End: fieldScreen,
    stage3: sectionScreen,
    stage4: sectionScreen,
    stage4End: fieldScreen,
  }),
  crossFieldRules: z.array(
    z.object({
      key: z.string().min(1),
      isEnabled: z.boolean(),
      enforcement: z.enum(['softWarning', 'hardBlock', 'derived']),
      params: z.record(z.string(), jsonParamSchema),
    }),
  ),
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
