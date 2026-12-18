import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { useHomeStore } from '../../stores/home.store';

// HomeScreen pulls in the labour-monitor service, which imports AsyncStorage
// (no native module under Jest), so use the library's official jest mock.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('../../stores/home.store', () => ({
  useHomeStore: jest.fn(),
}));

const mockNavigate = jest.fn();

function renderScreen() {
  const navigation = { navigate: mockNavigate } as never;
  const route = { params: undefined } as never;
  return render(<HomeScreen navigation={navigation} route={route} />);
}

describe('HomeScreen', () => {
  const logout = jest.fn();
  const syncNow = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useDbBootstrapStore.setState({ phase: 'ready' });
    (useAuthStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { logout: () => Promise<void> }) => unknown) => selector({ logout }),
    );
    (useHomeStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { syncNow: () => void }) => unknown) => selector({ syncNow }),
    );
  });

  it('renders the placeholder title and note', () => {
    renderScreen();

    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('Logged in. Active cases will appear here.')).toBeTruthy();
  });

  it('asks before logging out, and does not log out on the first tap', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));

    expect(screen.getByText('Are you sure you want to Logout?')).toBeTruthy();
    expect(logout).not.toHaveBeenCalled();
  });

  it('logs out on Yes and closes the question', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  it('stays logged in on Cancel and closes the question', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(logout).not.toHaveBeenCalled();
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  it.each(['preparing', 'hydrating'] as const)(
    'keeps Log-out off while the bootstrap is %s',
    (phase) => {
      useDbBootstrapStore.setState({ phase });
      renderScreen();

      const button = screen.getByRole('button', { name: 'Log-out' });
      expect(button.props.accessibilityState.disabled).toBe(true);
      fireEvent.press(button);
      expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
    },
  );

  it('offers Log-out once the bootstrap is ready', () => {
    renderScreen();

    const button = screen.getByRole('button', { name: 'Log-out' });
    expect(button.props.accessibilityState.disabled).toBe(false);
  });

  // Was PrivacyNotice. The consent step is skipped for now (settled
  // 2026-11-23) and registration is entered straight from here, so this
  // assertion is what pins that decision - see the comment on the button.
  it('opens patient registration when Add Patient is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Add Patient' }));

    expect(mockNavigate).toHaveBeenCalledWith('AddPatientPersonal');
  });

  // TEMPORARY way into Search Patient — the bottom nav bar replaces this
  // button, and this case goes with it.
  it('opens Search Patient when Search Patients is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Search Patients' }));

    expect(mockNavigate).toHaveBeenCalledWith('SearchPatient');
  });

  it('starts a sync when Refresh is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Refresh' }));

    expect(syncNow).toHaveBeenCalledTimes(1);
  });
});
