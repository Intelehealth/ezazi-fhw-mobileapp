import { useRegistrationDraftStore } from '@/features/patient/stores/registrationDraft.store';
import type { RootStackParamList } from './types';

/**
 * Registration is active while either step screen is anywhere in the stack. After every navigation
 * change, a draft whose screens are all gone is thrown away (the screens can leave without a save
 * or a discard, e.g. a reset to Home from a screen above them).
 */
const REGISTRATION_ROUTES = [
  'AddPatientPersonal',
  'AddPatientAddress',
] as const satisfies ReadonlyArray<keyof RootStackParamList>;

const REGISTRATION_ROUTE_NAMES: ReadonlyArray<string> = REGISTRATION_ROUTES;

/** A navigation state, reduced to what the check reads. */
export interface RouteTree {
  readonly routes: ReadonlyArray<{ readonly name: string; readonly state?: RouteTree }>;
}

/** True when any route in the tree, nested ones included, has one of the names. */
export function hasAnyRoute(state: RouteTree, names: ReadonlyArray<string>): boolean {
  return state.routes.some(
    (route) => names.includes(route.name) || (route.state !== undefined && hasAnyRoute(route.state, names)),
  );
}

/** NavigationContainer's onStateChange and onReady call this. */
export function endRegistrationIfOffStack(state: RouteTree | undefined): void {
  if (state !== undefined && hasAnyRoute(state, REGISTRATION_ROUTE_NAMES)) return;
  useRegistrationDraftStore.getState().endIfScreensGone();
}
