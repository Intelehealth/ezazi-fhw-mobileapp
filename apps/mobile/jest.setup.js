/**
 * Global mocks for native modules that have no implementation under Node.
 *
 * Wired through `setupFilesAfterEnv` (jest.config.js). Jest CONCATENATES the
 * preset's setup entries with the project's rather than replacing them
 * (jest-config/normalize.js), so the jest-expo preset's own setup still runs
 * either way — `setupFilesAfterEnv` is chosen because it runs after the test
 * framework is installed, which keeps `expect`/`beforeEach` usable here.
 */

/**
 * Under Jest `expo-crypto.randomUUID()` does not return a usable id, so every
 * uuid-minting write dies on the TEXT PRIMARY KEY. Repositories reach it only
 * through `core/db/uuid.ts`, so mocking the module covers all of them.
 * Sequential ids keep repository assertions readable; a suite that cares about
 * the seam itself re-mocks this locally.
 */
let uuidSequence = 0;

jest.mock('expo-crypto', () => ({
  randomUUID: () => `00000000-0000-4000-8000-${String((uuidSequence += 1)).padStart(12, '0')}`,
  // config.db checks each stored document's sha256; Node's crypto gives the same hex digest.
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: (_algorithm, text) =>
    Promise.resolve(require('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex')),
}));

// @react-native-async-storage/async-storage isn't an Expo package, so
// jest-expo's preset doesn't auto-mock it the way it does expo-* modules —
// any test whose import graph reaches it (backboneTrigger.ts, batteryGuard.ts)
// fails at require() time with "NativeModule: AsyncStorage is null" otherwise.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// No native module under Node. The component renders a View carrying its props, so a
// test can fire 'valueChange' on it; the imperative Android API is two spies.
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  const DateTimePicker = (props) =>
    React.createElement(View, { testID: 'dateTimePicker', ...props });
  return {
    __esModule: true,
    default: DateTimePicker,
    DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn(async () => true) },
  };
});
// No test reaches the real config server: login and app start ask for a newer published config.
// The config's own tests replace this with their own answers.
jest.mock('@/core/api/config.api', () => ({
  fetchPublishedConfig: jest.fn(() => Promise.resolve({ ok: false, error: new Error('offline in tests') })),
}));

// Screens read insets via useSafeAreaInsets() (core/ui/ScreenLayout), which
// throws without a SafeAreaProvider — use the library's official zero-inset mock.
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// Online by default; a suite that needs offline overrides the next result.
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));

// The local Expo module has no native side under Node. Suites that use it
// set each result themselves, as with expo-network above.
jest.mock('./modules/ezazi-native', () => ({
  hasEzaziNative: jest.fn(() => true),
  downloadFile: jest.fn(async () => undefined),
  endProcess: jest.fn(async () => undefined),
}));
// react-native-pager-view is a native view; under Node it renders its pages in a plain View
// and records setPage calls, so TabPager tests can assert on both.
jest.mock('react-native-pager-view', () => {
  const React = require('react');
  const { View } = require('react-native');
  const PagerView = React.forwardRef(({ children, onPageSelected, ...props }, ref) => {
    React.useImperativeHandle(ref, () => ({
      setPage: (position) => PagerView.setPageCalls.push(position),
    }));
    return React.createElement(View, { ...props, testID: 'pager-view', onPageSelected }, children);
  });
  PagerView.setPageCalls = [];
  return { __esModule: true, default: PagerView };
});
