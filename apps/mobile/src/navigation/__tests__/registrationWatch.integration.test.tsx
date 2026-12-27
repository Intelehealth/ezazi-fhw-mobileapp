import { Text } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import {
  NavigationContainer,
  StackActions,
  createNavigationContainerRef,
  type NavigationContainerRefWithCurrent,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { newUuid } from '@/core/db/uuid';
import { loadRegistrationDraft } from '@/features/patient/data/patientSummary.repository';
import {
  useRegistrationDraftStore,
  type AddressDraft,
  type PersonalDraft,
} from '@/features/patient/stores/registrationDraft.store';

import { endRegistrationIfOffStack } from '../registrationWatch';
import type { RootStackParamList } from '../types';

// The same mocks as the store test, so the REAL store runs and nothing reaches the disk.
jest.mock('@/core/services/photo', () => ({
  commitPhoto: jest.fn(),
  deletePatientPhoto: jest.fn().mockResolvedValue(undefined),
  discardCapturedPhoto: jest.fn().mockResolvedValue(undefined),
  isCapturedPhoto: jest.fn(),
}));

jest.mock('@/core/db/uuid', () => ({
  newUuid: jest.fn(),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('@/features/patient/data/registration.repository', () => ({
  saveRegistration: jest.fn(),
}));

jest.mock('@/features/patient/data/patientSummary.repository', () => ({
  loadRegistrationDraft: jest.fn(),
}));

jest.mock('@/core/sync/syncUtils', () => ({
  syncForeground: jest.fn(),
}));

const mintedUuid = newUuid as jest.MockedFunction<typeof newUuid>;
const loadDraft = loadRegistrationDraft as jest.MockedFunction<typeof loadRegistrationDraft>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const DRAFT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const EXISTING = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

const PERSONAL: PersonalDraft = {
  firstName: 'Asha',
  middleName: '',
  lastName: 'Patil',
  dateOfBirth: '1998-04-28',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '',
  photoPath: 'file:///document/patient-photos/x.jpg',
};

const ADDRESS: AddressDraft = {
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  addressLine1: '12 Market Road',
  addressLine2: '',
  postalCode: '411038',
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Every screen shows only its route name. */
function RouteName({ route }: { route: { name: string } }) {
  return <Text>{route.name}</Text>;
}

type TestRef = NavigationContainerRefWithCurrent<RootStackParamList>;

async function renderStack(testRef: TestRef) {
  render(
    <NavigationContainer ref={testRef} onStateChange={endRegistrationIfOffStack}>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={RouteName} />
        <Stack.Screen name="PatientProfile" component={RouteName} />
        <Stack.Screen name="AddPatientPersonal" component={RouteName} />
        <Stack.Screen name="SearchPatient" component={RouteName} />
      </Stack.Navigator>
    </NavigationContainer>,
  );
  await waitFor(() => expect(testRef.isReady()).toBe(true));
}

const draft = () => useRegistrationDraftStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  mintedUuid.mockReturnValue(DRAFT_UUID);
  // Zustand state is module-global and survives between tests.
  useRegistrationDraftStore.setState({
    mode: 'create',
    patientUuid: null,
    personal: null,
    address: null,
    editOrigin: null,
    startedAt: null,
    isSaving: false,
    endAfterSave: false,
  });
});

describe('the registration watcher on a real navigation container', () => {
  it('ends an edit draft whose screen was removed without a save or a discard', async () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    const testRef = createNavigationContainerRef<RootStackParamList>();
    await renderStack(testRef);

    act(() => testRef.navigate('PatientProfile', { patientUuid: EXISTING }));
    act(() => {
      useRegistrationDraftStore.getState().startEditing(EXISTING, 'PatientProfile');
      testRef.navigate('AddPatientPersonal');
    });
    act(() => testRef.navigate('SearchPatient'));

    // A step is still in the stack, under SearchPatient.
    expect(draft().patientUuid).toBe(EXISTING);

    act(() => testRef.dispatch(StackActions.popTo('Home')));

    await waitFor(() => expect(draft().patientUuid).toBeNull());
    expect(draft().mode).toBe('create');
  });

  it('keeps the draft while a step is in the stack', async () => {
    const testRef = createNavigationContainerRef<RootStackParamList>();
    await renderStack(testRef);

    useRegistrationDraftStore.getState().startRegistration({ mode: 'create' });
    act(() => testRef.navigate('AddPatientPersonal'));
    act(() => testRef.navigate('SearchPatient'));
    act(() => testRef.goBack());

    expect(draft().patientUuid).toBe(DRAFT_UUID);
  });
});
