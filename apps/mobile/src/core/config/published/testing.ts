/**
 * Tests only: put a server document in effect, as if the app had fetched it.
 *
 *   beforeEach(() => resetConfigForTests());
 *   setConfigForTests({ screens: { setup: { fields: [{ key: 'location', isEnabled: false }] } } });
 *   render(<SetupScreen />);
 *
 * The document is a partial server document: anything left out comes from the fallback, exactly as in
 * the app. A document the resolver would reject fails the test with the reasons.
 */
import { resetConfigRuntimeForTests, usePublishedConfigStore } from './runtime/configStore';
import { resolveWithFallback } from './runtime/fallback';

export function setConfigForTests(doc: Record<string, unknown>): void {
  const result = resolveWithFallback({ schemaVersion: 1, configVersion: 2, ...doc }, 'default');
  if (result.kind !== 'resolved') throw new Error(`Config rejected: ${JSON.stringify(result.issues)}`);
  usePublishedConfigStore.setState({ config: result.config });
}

export function resetConfigForTests(): void {
  resetConfigRuntimeForTests();
}
