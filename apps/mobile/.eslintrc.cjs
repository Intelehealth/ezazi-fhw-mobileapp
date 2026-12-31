/**
 * core/db invariants — D16a. Each compiles, lints and typechecks clean on its
 * own; the cost of getting one wrong is silent and clinical.
 *
 * These are composed explicitly into every `overrides` entry below, NOT
 * inherited. ESLint REPLACES `no-restricted-syntax` in an override rather than
 * merging it, so an override that lists one selector silently disables the
 * rest for those files — which is exactly what the first draft of this did.
 */
const NO_ZOD_UUID = {
  selector: "CallExpression[callee.object.name='z'][callee.property.name='uuid']",
  message:
    "z.uuid() REJECTS OpenMRS uuids - zod v4 enforces RFC 4122 variant bits the server's ids do not carry, so every uuid field silently fails validation. Use z.guid(). (CLAUDE.md tripwire 1.)",
};

const NO_DB_CLOSE = {
  selector: "CallExpression[callee.property.name='close'][callee.object.name=/^(db|database|handle|on)$/]",
  message:
    'Never close the database outside teardown.ts - the handle is shared and memoised, so closing it breaks every later call. The legacy getAllVisits did exactly this. (DB_CONVENTIONS section 4.)',
};

const NO_DIRECT_TRANSACTION = {
  selector: "CallExpression[callee.property.name='transaction']",
  message:
    'Use transact() from core/db/tx, never .transaction() directly - transact carries the synchronous-callback guard. An async callback commits before its awaits run, a rejection never rolls back, and the caller still sees the rejection. (DB_CONVENTIONS section 2.)',
};

const NO_RAW_UUID = {
  selector:
    'Literal[value=/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/]',
  message:
    'Raw uuid literal. Import the named constant from core/db/constants instead - an inline uuid cannot be reviewed, cannot be grepped, and a transposed character typechecks clean (one reached our seed data and was caught only by comparing against Android).',
};

const NO_GETDB_IN_REPOSITORIES = {
  selector: "ImportSpecifier[imported.name='getDb']",
  message:
    'Repositories must not import getDb - take the handle as the last, required parameter instead. Importing it lets a function write outside the caller transaction and still compile. (DB_CONVENTIONS section 1.)',
};

const DB_RULES = [NO_ZOD_UUID, NO_DB_CLOSE, NO_DIRECT_TRANSACTION];

/**
 * Rejected dependencies — ARCHITECTURE_RULES §9, "DO NOT re-propose".
 *
 * Extracted into a constant for the same reason DB_RULES was: ESLint REPLACES
 * `no-restricted-imports` in an override rather than merging it, so the one
 * file that is allowed to call createApiClient has to re-list everything else.
 * Nothing here changed when that entry was added — only where it lives.
 */
const REJECTED_DEPENDENCIES = [
  {
    group: ['@nozbe/watermelondb', '@nozbe/watermelondb/*'],
    message:
      'WatermelonDB is rejected and was removed in the SDK 57 migration — it has no New-Arch support (ARCHITECTURE_RULES §9). Use expo-sqlite + Drizzle.',
  },
  {
    group: ['redux', 'redux/*', '@reduxjs/toolkit', '@reduxjs/toolkit/*', 'react-redux', 'react-redux/*'],
    message:
      "Redux/RTK is rejected (ARCHITECTURE_RULES §9) — its server-cache model fights the local-DB-first design. Session/UI state goes in zustand; clinical data lives in the DB.",
  },
  {
    group: ['realm', 'realm/*', '@realm/*', '@powersync/*'],
    message:
      'Realm and PowerSync are rejected (ARCHITECTURE_RULES §9). The offline store is expo-sqlite + Drizzle; sync is our own single-seam engine.',
  },
];

/**
 * Not a rejected dependency: we use @ezazi/clinical-rules. Its index.ts is the public API
 * mobile and web share, so only the package root may be imported (ARCHITECTURE_RULES §9).
 * Its own constant so REJECTED_DEPENDENCIES means only what its name says.
 */
const PACKAGE_ROOT_ONLY = [
  {
    group: ['@ezazi/clinical-rules/*'],
    message:
      "Import '@ezazi/clinical-rules' from the package root only — its index.ts is the public API that mobile and web share; internal files may move (ARCHITECTURE_RULES §9).",
  },
];

/**
 * One factory owns every axios instance, so a new `*.api.ts` inherits the
 * progress spinner and the debug traffic log by construction. Without this a
 * client created directly is silently invisible to both, and nothing fails.
 */
const NO_DIRECT_API_CLIENT = {
  name: '@ezazi/api-client',
  importNames: ['createApiClient'],
  message:
    'Use createAppApiClient() from core/api — it is the one place an axios instance is made, so every client gets trackApiActivity and the debug traffic log. Importing createApiClient directly produces a client invisible to both, and nothing fails (ARCHITECTURE_RULES §9).',
};

/**
 * No network code under src/core/sync/ — SYNC_PLAN spec 3.0.
 *
 * This is the replacement for the deleted transport.ts, which tried to state
 * the same boundary as a TypeScript type with one member: 34 lines, 33 of them
 * comment, and a type cannot stop anyone. Four lines here fail the build.
 *
 * The sync module orchestrates; the endpoints live in core/api/sync.api.ts and
 * core/api/syncArchive.api.ts. Composed into the src/core/sync override below,
 * which must also re-list REJECTED_DEPENDENCIES — an override REPLACES
 * no-restricted-imports rather than merging it.
 */
const NO_NETWORK_UNDER_SYNC = [
  {
    group: ['axios', 'axios/*'],
    message:
      'No HTTP client under core/sync — the sync module orchestrates, it does not call the network. Endpoints belong in core/api/sync.api.ts (SYNC_PLAN Part 0.3). This replaces the deleted transport.ts.',
  },
  {
    group: ['expo-file-system', 'expo-file-system/*'],
    message:
      'No expo-file-system under core/sync — the archive download streams to disk in core/api/syncArchive.api.ts and hands back a PATH. Open that path with openChunkReader from core/services/files/chunkReader.ts (SYNC_PLAN 9.2).',
  },
];

const NO_GLOBAL_FETCH_UNDER_SYNC = {
  selector:
    "CallExpression[callee.name='fetch'], MemberExpression[object.name=/^(global|globalThis|window|self)$/][property.name='fetch']",
  message:
    'No global fetch under core/sync — the sync module orchestrates, it does not call the network. Endpoints belong in core/api/sync.api.ts (SYNC_PLAN Part 0.3).',
};

// ARCHITECTURE_RULES §11. Composed into every no-restricted-syntax entry below, except the one for
// notifications/events.ts, which holds the app's one registration: a second 'no-restricted-syntax' key in `rules`
// silently replaced this rule (fixed 2026-10-14). The call, a bracket call, destructuring and an alias are all refused
// (2026-12-31). One object, because the events.ts entry removes it by identity.
const ONE_BACKGROUND_EVENT = {
  selector:
    "CallExpression[callee.property.name='onBackgroundEvent'], CallExpression[callee.property.value='onBackgroundEvent'], ObjectPattern > Property[key.name='onBackgroundEvent'], VariableDeclarator > MemberExpression.init[property.name='onBackgroundEvent']",
  message:
    'onBackgroundEvent may only be registered once, in src/core/services/notifications/events.ts — a second registration replaces the first. Add a branch there (ARCHITECTURE_RULES §11).',
};

// NOTIFICATIONS plan, decision 8 (added 2026-12-31). The import ban below (@typescript-eslint/no-restricted-imports)
// sees only import and export statements, and no-var-requires is off, so require() and import() of notify-kit got
// past it, written with quotes or backticks, and so did an inline type import (import('react-native-notify-kit').X).
// This refuses all of them everywhere: the module itself uses plain imports. Composed into every
// no-restricted-syntax entry below, the events.ts one included.
const NOTIFY_KIT_PLAIN_IMPORT_ONLY = {
  selector:
    "CallExpression[callee.name='require'][arguments.0.value=/^react-native-notify-kit/], CallExpression[callee.name='require'][arguments.0.quasis.0.value.cooked=/^react-native-notify-kit/], ImportExpression[source.value=/^react-native-notify-kit/], ImportExpression[source.quasis.0.value.cooked=/^react-native-notify-kit/], TSImportType[argument.literal.value=/^react-native-notify-kit/]",
  message:
    'Only src/core/services/notifications may use react-native-notify-kit, and only with a plain import. Call the function that module exports for your notification (its README).',
};

// ── LABOUR_CONVENTIONS rules (added 2026-11-24) ──
// On a rule id nothing above uses (`no-restricted-properties`), so it can never replace the rules above. An override
// still REPLACES its own rule id: each override lists the full set. The one-writer rules and `new Date()` need
// selectors, so they are no-restricted-syntax entries composed through SRC_SYNTAX (2026-11-25).
// 2026-12-01: the UI_CONVENTIONS import rules (Text, Modal, ToastAndroid from react-native) were removed. The UI
// conventions are guidance, not lint, so work built before them is never flagged.
// One writer each: every way to reach the function is refused - a call through any object, a named import, and
// destructuring - not only `encounterRepo.insertCard` (closed 2026-11-25, PR #17 review).
const onlyWriter = (name, message) => [
  { selector: `MemberExpression[property.name='${name}']`, message },
  { selector: `ImportSpecifier[imported.name='${name}']`, message },
  { selector: `ObjectPattern > Property[key.name='${name}']`, message },
];
const ONE_CARD_WRITER = onlyWriter(
  'insertCard',
  'Only writeCard (core/db/card.ts) writes a card: it writes the encounter and its marker together (LABOUR_CONVENTIONS section 3).',
);
const ONE_SOS_WRITER = onlyWriter(
  'insertSos',
  'Only captureSos (labourRepository) writes an SOS card (LABOUR_CONVENTIONS section 3).',
);
const NO_DATE_NOW = {
  object: 'Date',
  property: 'now',
  message: "Use nowMs() from '@/core/utils/datetime' and pass `now` down - one clock read per action (LABOUR_CONVENTIONS section 4).",
};
// `new Date()` with no argument reads the clock too (closed 2026-11-25, PR #17 review). `new Date(ms)` is fine.
const NO_NEW_DATE_NOW = {
  selector: "NewExpression[callee.name='Date'][arguments.length=0]",
  message: "Use nowMs() from '@/core/utils/datetime' (`new Date(nowMs())` when a Date is needed) - one clock read per action (LABOUR_CONVENTIONS section 4).",
};

// ── CONFIG_CONVENTIONS (server-driven config, added 2026-11-26) ──
const ONE_CONFIG_CALLER = {
  selector: "Literal[value='/api/config/getPublishedConfig']",
  message:
    'Only core/api/config.api.ts calls the published-config endpoint. Read config through the hooks in @/core/config/published (CONFIG_CONVENTIONS section 2).',
};
const configFallback = (operator) => [
  `LogicalExpression[operator='${operator}'][left.type='CallExpression'][left.callee.name=/^use(Feature|Field)$/]`,
  `LogicalExpression[operator='${operator}'][left.type='MemberExpression'][left.object.callee.name=/^use(Feature|Field)$/]`,
];
const NO_CONFIG_FALLBACK = [...configFallback('??'), ...configFallback('||')].map((selector) => ({
  selector,
  message:
    'No fallback on a config read: a missing key already means the bundled default, so `?? true` / `|| false` can only hide a bug (CONFIG_CONVENTIONS section 3).',
}));
const CONFIG_SYNTAX = [ONE_CONFIG_CALLER, ...NO_CONFIG_FALLBACK];

// The no-restricted-syntax set for every non-test file under src/; each override below starts from it.

/**
 * The logged-in nurse's uuid has ONE source: the keystore, read through readWriterIdentity()
 * (ARCHITECTURE_RULES §6, decided 2026-12-18). `tbl_user_credentials.creator_uuid_cred` is still
 * written at login and read by nothing; only the files that declare or write it may name it.
 */
const ONE_NURSE_UUID_SOURCE = {
  selector: "Identifier[name='creator_uuid_cred']",
  message:
    "Read the nurse's uuid through readWriterIdentity() from core/session/writerIdentity - the keystore is the one source (ARCHITECTURE_RULES section 6). tbl_user_credentials.creator_uuid_cred is written at login and read by nothing.",
};

const SRC_SYNTAX = [ONE_BACKGROUND_EVENT, NOTIFY_KIT_PLAIN_IMPORT_ONLY, ...DB_RULES, NO_RAW_UUID, ...ONE_CARD_WRITER, ...ONE_SOS_WRITER, ...CONFIG_SYNTAX, ONE_NURSE_UUID_SOURCE];

/** @type {import("eslint").Linter.Config} */
// Rejected dependencies; composed into the no-restricted-imports rule and its date-utils override.
// 2026-12-01: the date-library rule (dayjs / nepali-date-converter only in core/utils/datetime.ts and calendar.ts,
// added 2026-10-28) was removed, to be checked again later. The helpers stay; using them is guidance (ADR-0010).

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint', 'react', 'react-hooks', 'boundaries'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'prettier',
  ],
  settings: {
    react: { version: 'detect' },

    // Resolve the `@/*` -> `src/*` alias (and relative imports) so boundary
    // rules see real file paths — a plain string-pattern rule would miss
    // bypasses like `../../db`.
    'import/resolver': {
      typescript: { project: './tsconfig.json' },
      node: { extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'] },
    },

    // Architecture layers for the feature-modular layout (restructure Phase 4).
    // NOTE: order matters - first match wins, so specific before general.
    'boundaries/elements': [
      // Features. `capture: ['feature']` binds the * to a name, which the
      // isolation policy below compares against - that is what makes
      // "a feature may import itself but no sibling" expressible at all.
      { type: 'feature-screens', pattern: 'src/features/*/screens/**', capture: ['feature'] },
      { type: 'feature-components', pattern: 'src/features/*/components/**', capture: ['feature'] },
      { type: 'feature-stores', pattern: 'src/features/*/stores/**', capture: ['feature'] },
      { type: 'feature-data', pattern: 'src/features/*/data/**', capture: ['feature'] },
      { type: 'feature-domain', pattern: 'src/features/*/domain/**', capture: ['feature'] },
      // Core spine.
      { type: 'core-session', pattern: 'src/core/session/**' },
      { type: 'core-api', pattern: 'src/core/api/**' },
      { type: 'core-db', pattern: 'src/core/db/**' },
      // Sync is its own element, NOT part of core-db. It moved out of
      // src/core/db/sync on 2026-12-02 - syncing uses the database, it is not
      // part of it. Every policy that named core-db to reach sync has to name
      // core-sync too now; the data-layer policy below is the one that matters.
      { type: 'core-sync', pattern: 'src/core/sync/**' },
      { type: 'core-services', pattern: 'src/core/services/**' },
      // Server-driven config: runtime internals, then the public hooks (CONFIG_CONVENTIONS).
      { type: 'core-config-runtime', pattern: 'src/core/config/published/runtime/**' },
      { type: 'core-config-hooks', pattern: 'src/core/config/published/**' },
      { type: 'core-config', pattern: 'src/core/config/**' },
      { type: 'core-ui', pattern: 'src/core/ui/**' },
      { type: 'core-i18n', pattern: 'src/core/i18n/**' },
      { type: 'core-utils', pattern: 'src/core/utils/**' },
      { type: 'navigation', pattern: 'src/navigation/**' },
      { type: 'types', pattern: 'src/types/**' },
    ],
  },
  env: { node: true, es2022: true, jest: true },
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'warn',
    // RN static assets are loaded with require('./img.png') by design
    '@typescript-eslint/no-var-requires': 'off',
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',

    // ── Rejected dependencies (ARCHITECTURE_RULES §9 — "DO NOT re-propose") ──
    // These four were evaluated and rejected. WatermelonDB in particular was
    // fully removed in the SDK 57 migration (no New-Architecture support) and
    // must not come back. Prose in a doc stops nobody; this does.
    'no-restricted-imports': [
      'error',
      { paths: [NO_DIRECT_API_CLIENT], patterns: [...REJECTED_DEPENDENCIES, ...PACKAGE_ROOT_ONLY] },
    ],

    // ── notify-kit: only src/core/services/notifications may import it (NOTIFICATIONS plan, decision 8) ──
    // On its own rule id (the @typescript-eslint copy of no-restricted-imports): the overrides below that set
    // no-restricted-imports replace those lists for their files, and can never drop this one. Types included.
    '@typescript-eslint/no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['react-native-notify-kit', 'react-native-notify-kit/*'],
            message:
              'Only src/core/services/notifications may import react-native-notify-kit. Call the function that module exports for your notification.',
          },
        ],
      },
    ],

    // ── Background services: one onBackgroundEvent, app-wide (ARCHITECTURE_RULES §11) ──
    // notify-kit keeps only ONE onBackgroundEvent handler per app — registering a second silently
    // replaces the first. The single handler is registerNotificationEvents() in
    // src/core/services/notifications/events.ts (index.js calls it); the override for that one file
    // drops ONE_BACKGROUND_EVENT. A new need adds a branch there instead of registering its own.

    // ── Architecture boundaries (ARCHITECTURE_RULES §4 · MOBILE_STACK §3) ──
    // This rule is the enforcement that lets the docs stop describing which
    // layer may import which. `default: 'allow'` keeps it to the high-value
    // policies instead of enumerating every legal pairing.
    'boundaries/dependencies': [
      'error',
      {
        default: 'allow',
        policies: [
          {
            // Feature isolation - the rule that was impossible on the flat layout.
            // A feature may import its OWN folder; never a sibling's internals.
            from: { element: { types: { anyOf: ['feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain'] } } },
            disallow: {
              to: { element: { types: { anyOf: ['feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain'] } } },
            },
            message:
              'Feature isolation: {{ from.captured.feature }} must not import {{ to.captured.feature }} internals. Share via core/* or @ezazi/*, never feature-to-feature. See MOBILE_STACK section 6.',
          },
          {
            // ...but a feature may import its OWN folder. This rule follows the
            // broad disallow above on purpose - the plugin is last-write-wins,
            // so the narrower same-feature carve-out re-permits it.
            from: { element: { types: { anyOf: ['feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain'] } } },
            // `captured` + `from.captured.*` is the plugin's (v7) syntax; the earlier `feature: '{{from.feature}}'`
            // was never resolved, so this carve-out re-allowed every feature (2026-11-06 Kaveri, audit M5).
            allow: {
              to: {
                element: {
                  types: { anyOf: ['feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain'] },
                  captured: { feature: '{{ from.captured.feature }}' },
                },
              },
            },
          },
          {
            // core/ must NOT import features/. This is the in-app twin of the
            // monorepo's "apps -> packages, never the reverse" (ARCHITECTURE.md),
            // and of Gradle refusing a circular :core <-> :feature:x dependency.
            // JS has no module graph to stop it, so this rule is the only guard.
            // Without it, core silently launders cross-feature coupling: anything
            // importing core inherits every feature core touches.
            from: { element: { types: { anyOf: ['core-api', 'core-db', 'core-sync', 'core-services', 'core-config', 'core-config-runtime', 'core-config-hooks', 'core-session', 'core-ui', 'core-i18n', 'core-utils'] } } },
            disallow: { to: { element: { types: { anyOf: ['feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain'] } } } },
            message:
              'core/ must not import features/ ({{from.type}} may not depend on a feature). Dependencies flow features -> core, never back. If core needs it, it belongs in core (move it); if it is genuinely feature-owned, invert - declare the contract in core and let the feature register its implementation at the composition root (App.tsx / navigation).',
          },
          {
            // Presentation must never touch the data layer directly.
            // This `to` list IS the data layer. core-sync is on it: a screen
            // importing the sync engine used to be caught only because sync
            // sat under core/db and inherited core-db. After the move that is
            // no longer true, and without this line the rule would stop
            // applying while lint still passed - silently.
            from: { element: { types: { anyOf: ['feature-screens', 'feature-components'] } } },
            disallow: { to: { element: { types: { anyOf: ['core-db', 'core-api', 'core-sync', 'feature-data'] } } } },
            message:
              'Presentation (screens/components) must not import the data layer (core/db, core/api, core/sync, features/*/data) directly - go through a store or a repository. See CLAUDE.md.',
          },
          {
            // Screens are leaves: only navigation may pull one in.
            from: {
              element: {
                types: {
                  anyOf: [
                    'feature-components', 'feature-stores', 'feature-data', 'feature-domain',
                    'core-api', 'core-db', 'core-sync', 'core-services', 'core-config', 'core-config-runtime', 'core-config-hooks', 'core-session', 'core-ui', 'core-i18n', 'core-utils',
                  ],
                },
              },
            },
            disallow: { to: { element: { type: 'feature-screens' } } },
            message: 'Screens are a leaf layer - only src/navigation may import a screen.',
          },
          {
            // Data and service layers must not depend on UI.
            from: { element: { types: { anyOf: ['core-db', 'core-api', 'core-sync', 'core-services', 'feature-data', 'core-config-runtime'] } } },
            disallow: {
              to: { element: { types: { anyOf: ['core-ui', 'feature-screens', 'feature-components', 'navigation'] } } },
            },
            message: 'The data/service layers must not depend on UI (core/ui, feature screens/components, navigation).',
          },
          {
            // Only core/session (start, refresh) and core/services (loader) reach the config runtime.
            from: {
              element: {
                types: {
                  anyOf: [
                    'feature-screens', 'feature-components', 'feature-stores', 'feature-data', 'feature-domain',
                    'navigation', 'core-ui', 'core-db', 'core-api',
                  ],
                },
              },
            },
            disallow: { to: { element: { type: 'core-config-runtime' } } },
            message:
              "Read config through '@/core/config/published' (useFeature, useField, useRangeTable, ConfigField). The runtime (store, cache, API) belongs to core/session and core/services (CONFIG_CONVENTIONS section 2).",
          },
          {
            // Headless code has no React: it reads the snapshot, never a hook.
            from: { element: { types: { anyOf: ['core-services', 'core-db', 'core-api', 'core-config-runtime'] } } },
            disallow: { to: { element: { type: 'core-config-hooks' } } },
            message:
              "Headless code never uses the config hooks: services read config with loadConfigSnapshot() from '@/core/config/published/runtime/loader'; core/db and core/api take the tables from their caller (CONFIG_CONVENTIONS section 5).",
          },
        ],
      },
    ],
    // ── core/db invariants (DB_CONVENTIONS — D16a) ──
    // Defined at the top of this file and composed per-override below.
    'no-restricted-syntax': ['error', ONE_BACKGROUND_EVENT, NOTIFY_KIT_PLAIN_IMPORT_ONLY, ...DB_RULES],
  },
  overrides: [
    {
      // Everything under src/, plus the raw-uuid ban. constants/ and seeds/
      // are the two places a uuid literal is allowed; tests use fixtures.
      files: ['src/**/*.ts', 'src/**/*.tsx'],
      excludedFiles: ['src/core/db/constants/**', 'src/core/db/seeds/**', 'src/**/__tests__/**'],
      rules: { 'no-restricted-syntax': ['error', ...SRC_SYNTAX] },
    },
    {
      // The one caller of the published-config endpoint.
      files: ['src/core/api/config.api.ts'],
      rules: { 'no-restricted-syntax': ['error', ...SRC_SYNTAX.filter((rule) => rule !== ONE_CONFIG_CALLER)] },
    },
    {
      // A repository reaches the database ONLY through the handle it is given.
      // Must come after the src/** entry — later overrides win outright.
      files: ['src/core/db/repositories/**/*.ts'],
      excludedFiles: ['src/**/__tests__/**'],
      rules: {
        'no-restricted-syntax': ['error', ...SRC_SYNTAX, NO_GETDB_IN_REPOSITORIES],
      },
    },
    {
      // The files that declare or write the column. Everything else reads the keystore.
      // AFTER the repositories/** entry above: a later override replaces, so an earlier
      // exemption would be undone by it.
      files: ['src/core/db/schema/app.ts', 'src/core/db/repositories/userCredentials.ts', 'src/core/session/auth.store.ts'],
      rules: {
        // NO_GETDB_IN_REPOSITORIES is re-listed: this entry comes after the repositories/**
        // one and would otherwise strip it from userCredentials.ts.
        'no-restricted-syntax': [
          'error',
          ...SRC_SYNTAX.filter((rule) => rule !== ONE_NURSE_UUID_SOURCE),
          NO_GETDB_IN_REPOSITORIES,
        ],
      },
    },
    {
      // The one file allowed to close the database.
      files: ['src/core/db/teardown.ts'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ONE_BACKGROUND_EVENT,
          NOTIFY_KIT_PLAIN_IMPORT_ONLY,
          NO_ZOD_UUID,
          NO_DIRECT_TRANSACTION,
          NO_RAW_UUID,
          ...ONE_CARD_WRITER,
          ...ONE_SOS_WRITER,
          ...CONFIG_SYNTAX,
          ONE_NURSE_UUID_SOURCE,
        ],
      },
    },
    {
      // The one file allowed to open a transaction — it IS the guard.
      files: ['src/core/db/tx.ts'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ONE_BACKGROUND_EVENT,
          NOTIFY_KIT_PLAIN_IMPORT_ONLY,
          NO_ZOD_UUID,
          NO_DB_CLOSE,
          NO_RAW_UUID,
          ...ONE_CARD_WRITER,
          ...ONE_SOS_WRITER,
          ...CONFIG_SYNTAX,
          ONE_NURSE_UUID_SOURCE,
        ],
      },
    },

    // ── UI_CONVENTIONS / LABOUR_CONVENTIONS exemptions. General first; later entries win. ──
    {
      // One clock read per action: labour and the card services read the time through nowMs().
      files: ['src/features/labour-care-guide/**', 'src/core/services/**', 'src/core/db/card.ts'],
      excludedFiles: ['src/**/__tests__/**'],
      rules: {
        'no-restricted-properties': ['error', NO_DATE_NOW],
        'no-restricted-syntax': ['error', ...SRC_SYNTAX, NO_NEW_DATE_NOW],
      },
    },
    {
      // The app's one onBackgroundEvent is registered here, so this one file runs the set above without
      // ONE_BACKGROUND_EVENT. After the src/core/services/** entry: an override REPLACES, the later one wins.
      files: ['src/core/services/notifications/events.ts'],
      rules: {
        'no-restricted-syntax': ['error', ...SRC_SYNTAX.filter((rule) => rule !== ONE_BACKGROUND_EVENT), NO_NEW_DATE_NOW],
      },
    },
    {
      // The one card writer.
      files: ['src/core/db/card.ts'],
      rules: {
        'no-restricted-syntax': ['error', ONE_BACKGROUND_EVENT, NOTIFY_KIT_PLAIN_IMPORT_ONLY, ...DB_RULES, NO_RAW_UUID, ...ONE_SOS_WRITER, NO_NEW_DATE_NOW, ...CONFIG_SYNTAX, ONE_NURSE_UUID_SOURCE],
      },
    },
    {
      // The one SOS writer.
      files: ['src/features/labour-care-guide/data/labourRepository.ts'],
      rules: {
        'no-restricted-syntax': ['error', ONE_BACKGROUND_EVENT, NOTIFY_KIT_PLAIN_IMPORT_ONLY, ...DB_RULES, NO_RAW_UUID, ...ONE_CARD_WRITER, NO_NEW_DATE_NOW, ...CONFIG_SYNTAX, ONE_NURSE_UUID_SOURCE],
      },
    },
    {
      // Tests build fixtures with the writers and fake clocks.
      files: ['src/**/__tests__/**'],
      rules: { 'no-restricted-properties': 'off' },
    },
    {
      // No network code under core/sync — the replacement for transport.ts.
      // Both rules are re-listed in full: an override REPLACES
      // no-restricted-imports and no-restricted-syntax rather than merging
      // them, so leaving either short would quietly disable it for these files.
      files: ['src/core/sync/**/*.ts', 'src/core/sync/**/*.tsx'],
      excludedFiles: ['src/**/__tests__/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [NO_DIRECT_API_CLIENT],
            patterns: [...REJECTED_DEPENDENCIES, ...PACKAGE_ROOT_ONLY, ...NO_NETWORK_UNDER_SYNC],
          },
        ],
        // ...SRC_SYNTAX, not a hand-listed subset: an override REPLACES, so anything left out
        // is silently off for this whole folder.
        'no-restricted-syntax': ['error', ...SRC_SYNTAX, NO_GLOBAL_FETCH_UNDER_SYNC],
      },
    },
    {
      // The factory itself, and tests that mock or assert on createApiClient.
      // The rejected-dependency patterns are re-listed because an override
      // REPLACES no-restricted-imports; dropping them here would quietly let
      // these files import WatermelonDB.
      files: ['src/core/api/createAppApiClient.ts', 'src/**/__tests__/**'],
      rules: {
        'no-restricted-imports': ['error', { patterns: [...REJECTED_DEPENDENCIES, ...PACKAGE_ROOT_ONLY] }],
      },
    },
    {
      // The one folder that may import notify-kit, and its own tests.
      files: ['src/core/services/notifications/**'],
      rules: { '@typescript-eslint/no-restricted-imports': 'off' },
    },
  ],
  ignorePatterns: [
    'node_modules/',
    '.expo/',
    'dist/',
    'web-build/',
    'android/',
    'ios/',
    'drizzle/',
    'drizzle-configdb/',
    '*.config.js',
    '*.config.cjs',
    'drizzle.config.ts',
    'drizzle.configdb.ts',
  ],
};
