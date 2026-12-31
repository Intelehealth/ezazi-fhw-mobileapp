import { endRegistrationIfOffStack, hasAnyRoute } from '../registrationWatch';

// The store is mocked so only the call is checked.
const mockEndIfScreensGone = jest.fn();
jest.mock('@/features/patient/stores/registrationDraft.store', () => ({
  useRegistrationDraftStore: { getState: () => ({ endIfScreensGone: mockEndIfScreensGone }) },
}));

const STEP_NAMES = ['AddPatientPersonal', 'AddPatientAddress'];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('hasAnyRoute', () => {
  it('is true when a step route is in the stack', () => {
    const state = { routes: [{ name: 'Home' }, { name: 'AddPatientAddress' }] };

    expect(hasAnyRoute(state, STEP_NAMES)).toBe(true);
  });

  it('is false when no step route is in the stack', () => {
    const state = { routes: [{ name: 'Home' }, { name: 'SearchPatient' }] };

    expect(hasAnyRoute(state, STEP_NAMES)).toBe(false);
  });

  it('is true when the step sits only in a nested state', () => {
    const state = { routes: [{ name: 'Outer', state: { routes: [{ name: 'AddPatientPersonal' }] } }] };

    expect(hasAnyRoute(state, STEP_NAMES)).toBe(true);
  });
});

describe('endRegistrationIfOffStack', () => {
  it('does not end the draft while a step route is in the stack', () => {
    endRegistrationIfOffStack({ routes: [{ name: 'Home' }, { name: 'AddPatientPersonal' }] });

    expect(mockEndIfScreensGone).not.toHaveBeenCalled();
  });

  // An address-only edit opens step 2 on its own, from the popup or the profile.
  it('does not end the draft while only the address step is in the stack', () => {
    endRegistrationIfOffStack({
      routes: [{ name: 'Home' }, { name: 'PatientProfile' }, { name: 'AddPatientAddress' }],
    });

    expect(mockEndIfScreensGone).not.toHaveBeenCalled();
  });

  it('ends the draft once when no step route is in the stack', () => {
    endRegistrationIfOffStack({ routes: [{ name: 'Home' }, { name: 'SearchPatient' }] });

    expect(mockEndIfScreensGone).toHaveBeenCalledTimes(1);
  });

  it('ends the draft once when there is no navigation state', () => {
    endRegistrationIfOffStack(undefined);

    expect(mockEndIfScreensGone).toHaveBeenCalledTimes(1);
  });
});
