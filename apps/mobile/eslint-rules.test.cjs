// Run by `npm run lint` (node --test). ESLint replaces a rule in an override instead of merging it, so a new override
// can silently switch an older rule off. This lints small samples at real file paths and checks every rule still
// fires where it should. Plain Node, not jest: the Expo jest setup replaces a global ESLint needs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

const eslint = new ESLint({ cwd: __dirname });

const LABOUR_SCREEN = 'src/features/labour-care-guide/screens/TimelineScreen.tsx';
const LABOUR_DOMAIN = 'src/features/labour-care-guide/domain/timelineModel.ts';
const LABOUR_REPOSITORY = 'src/features/labour-care-guide/data/labourRepository.ts';
const CARD_WRITER = 'src/core/db/card.ts';
const CARD_SCAN = 'src/core/services/cardGeneration/scan.ts';
const OUTSIDE_LABOUR = 'src/core/utils/jwt.ts';

async function ruleIds(code, file) {
  const [result] = await eslint.lintText(code, { filePath: path.join(__dirname, file) });
  return result.messages.map((m) => m.ruleId);
}

const PROPS = 'no-restricted-properties';
const SYNTAX = 'no-restricted-syntax';
const LABOUR_TEST = 'src/features/labour-care-guide/stores/__tests__/useCaptureFormViewModel.test.tsx';
const NOTIFICATION_EVENTS = 'src/core/services/notifications/events.ts';

/** ruleIds, but first checks the sample parsed: a failed parse reports no rule and would pass an "allowed" check. */
async function parsedRuleIds(code, file) {
  const [result] = await eslint.lintText(code, { filePath: path.join(__dirname, file) });
  const fatal = result.messages.filter((m) => m.fatal);
  assert.equal(fatal.length, 0, `${file}: ${fatal.map((m) => m.message).join('; ')}`);
  return result.messages.map((m) => m.ruleId);
}

const NOTIFY_KIT_BAN = '@typescript-eslint/no-restricted-imports';

test('only src/core/services/notifications imports react-native-notify-kit, types included', async () => {
  const value = "import notifee from 'react-native-notify-kit';\nexport { notifee };\n";
  const typeOnly = "import type { AndroidChannel } from 'react-native-notify-kit';\nexport type { AndroidChannel };\n";
  for (const code of [value, typeOnly]) {
    for (const file of [OUTSIDE_LABOUR, CARD_SCAN, LABOUR_SCREEN, LABOUR_TEST, 'App.tsx']) {
      assert.ok((await parsedRuleIds(code, file)).includes(NOTIFY_KIT_BAN), file);
    }
    for (const file of [
      'src/core/services/notifications/notifications.ts',
      'src/core/services/notifications/__tests__/notifications.test.ts',
    ]) {
      assert.ok(!(await parsedRuleIds(code, file)).includes(NOTIFY_KIT_BAN), file);
    }
  }
});

// At least one file for each no-restricted-syntax list in .eslintrc.cjs: an override replaces the list, so each must
// carry the rules every list shares.
const EVERY_SYNTAX_LIST = [
  OUTSIDE_LABOUR, // src/** (SRC_SYNTAX)
  CARD_SCAN, // src/core/services/** (SRC_SYNTAX + NO_NEW_DATE_NOW)
  NOTIFICATION_EVENTS, // events.ts (SRC_SYNTAX without ONE_BACKGROUND_EVENT, + NO_NEW_DATE_NOW)
  'src/core/services/notifications/notifications.ts', // the module itself: plain imports only
  'src/core/api/config.api.ts', // SRC_SYNTAX without ONE_CONFIG_CALLER
  'src/core/db/repositories/encounter.ts', // SRC_SYNTAX + NO_GETDB_IN_REPOSITORIES
  'src/core/db/schema/app.ts', // SRC_SYNTAX without ONE_NURSE_UUID_SOURCE
  'src/core/sync/syncUtils.ts', // SRC_SYNTAX + NO_GLOBAL_FETCH_UNDER_SYNC
  CARD_WRITER, // its own list
  LABOUR_REPOSITORY, // its own list
  'src/core/db/teardown.ts', // its own list
  'src/core/db/tx.ts', // its own list
  LABOUR_TEST, // tests: the top-level list
  'App.tsx', // the top-level list
];

test('require(), import() and inline type imports of react-native-notify-kit are refused in every list, the module too', async () => {
  const samples = [
    "const notifee = require('react-native-notify-kit');\nexport { notifee };\n",
    "export const load = () => import('react-native-notify-kit');\n",
    "const mock = require('react-native-notify-kit/jest-mock');\nexport { mock };\n",
    'const notifee = require(`react-native-notify-kit`);\nexport { notifee };\n',
    'export const load = () => import(`react-native-notify-kit`);\n',
    "export type Channel = import('react-native-notify-kit').AndroidChannel;\n",
    "export type Notifee = typeof import('react-native-notify-kit');\n",
  ];
  for (const code of samples) {
    for (const file of EVERY_SYNTAX_LIST) {
      assert.ok((await parsedRuleIds(code, file)).includes(SYNTAX), `${file}: ${code}`);
    }
  }
  // An asset require is not this rule's business, with quotes or backticks.
  for (const asset of ["const img = require('./img.png');\nexport { img };\n", 'const img = require(`./img.png`);\nexport { img };\n']) {
    assert.ok(!(await parsedRuleIds(asset, OUTSIDE_LABOUR)).includes(SYNTAX), asset);
  }
});

test('onBackgroundEvent is refused in every list but the one listener in notifications/events.ts, however it is written', async () => {
  const declared = 'declare const notifee: { onBackgroundEvent(listener: () => Promise<void>): void };\n';
  const forms = [
    declared + 'notifee.onBackgroundEvent(async () => {});\n',
    declared + 'const { onBackgroundEvent } = notifee;\nonBackgroundEvent(async () => {});\n',
    declared + "notifee['onBackgroundEvent'](async () => {});\n",
    declared + 'const register = notifee.onBackgroundEvent;\nregister(async () => {});\n',
  ];
  for (const code of forms) {
    for (const file of EVERY_SYNTAX_LIST.filter((listFile) => listFile !== NOTIFICATION_EVENTS)) {
      assert.ok((await parsedRuleIds(code, file)).includes(SYNTAX), `${file}: ${code}`);
    }
    assert.ok(!(await parsedRuleIds(code, NOTIFICATION_EVENTS)).includes(SYNTAX), code);
  }
});

test('Date.now() is refused in labour and the card services, allowed elsewhere', async () => {
  const code = 'export const at = Date.now();\n';
  assert.ok((await ruleIds(code, LABOUR_DOMAIN)).includes(PROPS));
  assert.ok((await ruleIds(code, CARD_SCAN)).includes(PROPS));
  assert.ok(!(await ruleIds(code, OUTSIDE_LABOUR)).includes(PROPS));
});

test('new Date() with no argument is refused in labour and the card services; new Date(ms) and other code are not', async () => {
  const code = 'export const at = new Date();\n';
  assert.ok((await ruleIds(code, LABOUR_DOMAIN)).includes(SYNTAX));
  assert.ok((await ruleIds(code, CARD_SCAN)).includes(SYNTAX));
  assert.ok((await ruleIds(code, CARD_WRITER)).includes(SYNTAX));
  assert.ok((await ruleIds(code, LABOUR_REPOSITORY)).includes(SYNTAX));
  assert.ok((await ruleIds(code, NOTIFICATION_EVENTS)).includes(SYNTAX));
  assert.ok(!(await ruleIds('export const at = new Date(0);\n', LABOUR_DOMAIN)).includes(SYNTAX));
  assert.ok(!(await ruleIds(code, OUTSIDE_LABOUR)).includes(SYNTAX));
  assert.ok(!(await ruleIds(code, LABOUR_TEST)).includes(SYNTAX));
});

test('only core/db/card.ts writes a card: by call, named import or destructuring, anywhere in src', async () => {
  const call = 'declare const encounterRepo: { insertCard(): void };\nencounterRepo.insertCard();\n';
  const imported = "import { insertCard } from '@/core/db/repositories/encounter';\nexport { insertCard };\n";
  const destructured = 'declare const repo: { insertCard(): void };\nconst { insertCard } = repo;\nexport { insertCard };\n';
  for (const code of [call, imported, destructured]) {
    assert.ok((await ruleIds(code, LABOUR_REPOSITORY)).includes(SYNTAX));
    assert.ok((await ruleIds(code, OUTSIDE_LABOUR)).includes(SYNTAX));
  }
  assert.ok(!(await ruleIds(call, CARD_WRITER)).includes(SYNTAX));
  assert.ok(!(await ruleIds(imported, LABOUR_TEST)).includes(SYNTAX));
});

test('only the labour repository writes an SOS card: by call, named import or destructuring', async () => {
  const call = 'declare const encounterRepo: { insertSos(): void };\nencounterRepo.insertSos();\n';
  const imported = "import { insertSos } from '@/core/db/repositories/encounter';\nexport { insertSos };\n";
  for (const code of [call, imported]) {
    assert.ok((await ruleIds(code, CARD_SCAN)).includes(SYNTAX));
    assert.ok((await ruleIds(code, CARD_WRITER)).includes(SYNTAX));
  }
  assert.ok(!(await ruleIds(call, LABOUR_REPOSITORY)).includes(SYNTAX));
});

// 2026-12-01: the Text / Modal / ToastAndroid tests were removed with their rules; the UI conventions are guidance.

test('the database rules still fire where the new overrides apply', async () => {
  const code = 'declare const db: { transaction(f: () => void): void };\ndb.transaction(() => undefined);\n';
  assert.ok((await ruleIds(code, LABOUR_REPOSITORY)).includes('no-restricted-syntax'));
  assert.ok((await ruleIds(code, CARD_WRITER)).includes('no-restricted-syntax'));
});

// 2026-12-01: the date-library test was removed with its rule (to be checked again later).

// ── CONFIG_CONVENTIONS (server-driven config) ──
const BOUNDARIES = 'boundaries/dependencies';
const CONFIG_API = 'src/core/api/config.api.ts';
const AUTH_STORE = 'src/core/session/auth.store.ts';

test('features read config through @/core/config/published, never the runtime', async () => {
  const runtime = "import { usePublishedConfigStore } from '@/core/config/published/runtime/configStore';\nexport const s = usePublishedConfigStore;\n";
  const publicApi = "import { useFeature } from '@/core/config/published';\nexport const f = useFeature;\n";
  assert.ok((await ruleIds(runtime, LABOUR_SCREEN)).includes(BOUNDARIES));
  assert.ok((await ruleIds(runtime, LABOUR_DOMAIN)).includes(BOUNDARIES));
  assert.ok(!(await ruleIds(publicApi, LABOUR_SCREEN)).includes(BOUNDARIES));
  assert.ok(!(await ruleIds(runtime, AUTH_STORE)).includes(BOUNDARIES));
});

test('services read config with the loader, never the hooks', async () => {
  const hooks = "import { useFeature } from '@/core/config/published';\nexport const f = useFeature;\n";
  const loader = "import { loadConfigSnapshot } from '@/core/config/published/runtime/loader';\nexport const l = loadConfigSnapshot;\n";
  assert.ok((await ruleIds(hooks, CARD_SCAN)).includes(BOUNDARIES));
  assert.ok(!(await ruleIds(loader, CARD_SCAN)).includes(BOUNDARIES));
});

test('only config.api.ts names the published-config endpoint', async () => {
  const code = "export const path = '/api/config/getPublishedConfig';\n";
  assert.ok((await ruleIds(code, LABOUR_DOMAIN)).includes(SYNTAX));
  assert.ok((await ruleIds(code, OUTSIDE_LABOUR)).includes(SYNTAX));
  assert.ok((await ruleIds(code, LABOUR_REPOSITORY)).includes(SYNTAX));
  assert.ok(!(await ruleIds(code, CONFIG_API)).includes(SYNTAX));
  // The endpoint exemption keeps every other src rule.
  assert.ok((await ruleIds("import { z } from 'zod';\nexport const id = z.uuid();\n", CONFIG_API)).includes(SYNTAX));
});

test('no ?? / || fallback on a config read', async () => {
  const header = "import { useFeature, useField } from '@/core/config/published';\n";
  for (const read of ["useFeature('stage4') ?? true", "useField('setup.location').visible ?? false", "useFeature('chat') || true"]) {
    assert.ok((await ruleIds(`${header}export const x = () => ${read};\n`, LABOUR_SCREEN)).includes(SYNTAX), read);
  }
  assert.ok(!(await ruleIds(`${header}export const x = () => useFeature('stage4');\n`, LABOUR_SCREEN)).includes(SYNTAX));
});

// The two shared packages this app's config work added are linted by the root config.
const rootEslint = new ESLint({ cwd: path.join(__dirname, '../..') });
const RESTRICTED_IMPORTS = 'no-restricted-imports';
const SCHEMAS_FILE = 'packages/schemas/src/publishedConfig/schema.ts';
const SERVICES_FILE = 'packages/services/src/config/resolve.ts';

async function rootRuleIds(code, file) {
  const [result] = await rootEslint.lintText(code, { filePath: path.join(__dirname, '../..', file) });
  return result.messages.map((m) => m.ruleId);
}

test('@ezazi/schemas imports zod only: no clinical-rules, services, UI, native, network, Node, config or types', async () => {
  for (const from of ['@ezazi/clinical-rules', '@ezazi/services', 'react', 'expo-sqlite', 'axios', '@ezazi/api-client', 'node:fs', '@ezazi/config', '@ezazi/types']) {
    assert.ok((await rootRuleIds(`import x from '${from}';\nexport { x };\n`, SCHEMAS_FILE)).includes(RESTRICTED_IMPORTS), from);
  }
  assert.ok(!(await rootRuleIds("import { z } from 'zod';\nexport { z };\n", SCHEMAS_FILE)).includes(RESTRICTED_IMPORTS));
  assert.ok((await rootRuleIds("import { z } from 'zod';\nexport const id = z.uuid();\n", SCHEMAS_FILE)).includes(SYNTAX));
});

test('@ezazi/services may use schemas and clinical-rules, never UI, native, network, Node, config or types', async () => {
  for (const from of ['react', 'expo-sqlite', 'drizzle-orm', 'axios', '@ezazi/api-client', 'node:fs', '@ezazi/config', '@ezazi/types']) {
    assert.ok((await rootRuleIds(`import x from '${from}';\nexport { x };\n`, SERVICES_FILE)).includes(RESTRICTED_IMPORTS), from);
  }
  for (const from of ['@ezazi/schemas', '@ezazi/clinical-rules']) {
    assert.ok(!(await rootRuleIds(`import * as x from '${from}';\nexport { x };\n`, SERVICES_FILE)).includes(RESTRICTED_IMPORTS), from);
  }
});
