import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DashboardPage from '../../../pages/dashboard/dashboard.page';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import type { AuthUser } from '../../../types/auth.types';

// Mocked rather than wired to a real react-redux Provider: this monorepo
// hoists a second, older React copy to the workspace root (see
// vitest.config.ts's dual-React hazard note), and react-redux's useSelector
// — built on use-sync-external-store — resolves that root copy internally
// when the package itself is only installed at the root. That mismatch
// throws "Cannot read properties of null (reading 'useRef')" from inside
// react-redux, unrelated to anything this component does. Mocking
// store/hooks tests DashboardPage's own logic without depending on that
// still-open tooling gap.
/*
 * The header avatar reads the profile query; its own suite covers the hook.
 */
const providerProfile = vi.hoisted(() => ({
  data: undefined as { profile: { photoUrl: string | null } } | undefined,
}));
/*
 * The real search box needs a QueryClient and has its own suite
 * (patient-search.component.test.tsx); this file only cares that the header
 * hosts it.
 */
vi.mock('../../../components/layout/patient-search.component', () => ({
  PatientSearchComponent: () => (
    <input placeholder="Search by patient name or ID" />
  ),
}));
/* The sidebar's Help row reads the published help tour. */
vi.mock('../../../hooks/queries/useHelpTour', () => ({
  useHelpTour: () => ({ data: [] }),
}));

vi.mock('../../../hooks/queries/useProviderProfile', () => ({
  useProviderProfile: () => providerProfile,
}));

/*
 * The visit lists need a QueryClient and have their own suites; this file
 * only checks that the sections render inside the shell.
 */
vi.mock('../../../hooks/queries/useDashboardVisits', async () => {
  const { buildDashboardVisits, buildVisitListState } =
    await import('../../fixtures/visit-list');
  return {
    useDashboardVisits: () =>
      buildDashboardVisits({
        priority: buildVisitListState({ totalCount: 3 }),
      }),
  };
});

vi.mock('../../../store/hooks', () => ({
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(),
}));

const USER: AuthUser = {
  uuid: 'u-1',
  username: 'doctor1',
  displayName: 'Demo Male Doctor',
  roles: ['ORGANIZATIONAL: DOCTOR'],
  providerUuid: 'p-1',
  personUuid: 'per-1',
};

function mockAuthState(user: AuthUser | null) {
  vi.mocked(useAppSelector).mockImplementation(selector =>
    selector({
      auth: { user, token: null, isAuthenticated: Boolean(user) },
      config: { data: null, error: null, lastFetched: null },
    })
  );
}

function renderDashboardPage() {
  // DashboardLayoutComponent's sidebar uses react-router's Link/useLocation
  // (see components/layout/sidebar-nav.component.tsx), so this page needs a
  // router in scope even though it isn't itself route-parameterized —
  // matching the MemoryRouter convention other page tests already use.
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <DashboardPage />
    </MemoryRouter>
  );
}

describe('DashboardPage', () => {
  it('greets the signed-in user by display name', () => {
    mockAuthState(USER);
    vi.mocked(useAppDispatch).mockReturnValue(vi.fn());

    renderDashboardPage();

    expect(screen.getByText('Hello, Demo Male Doctor 👋')).toBeInTheDocument();
  });

  it('falls back to "unknown user" when there is no signed-in user', () => {
    mockAuthState(null);
    vi.mocked(useAppDispatch).mockReturnValue(vi.fn());

    renderDashboardPage();

    expect(screen.getByText('Hello, unknown user 👋')).toBeInTheDocument();
  });

  it('falls back to the username when the signed-in user has no display name', () => {
    // displayName is typed as required on AuthUser, but the fallback chain
    // exists defensively for data the backend doesn't strictly guarantee —
    // the cast below constructs exactly that "missing at runtime" case.
    mockAuthState({
      ...USER,
      displayName: undefined as unknown as string,
    });
    vi.mocked(useAppDispatch).mockReturnValue(vi.fn());

    renderDashboardPage();

    expect(screen.getByText('Hello, doctor1 👋')).toBeInTheDocument();
  });

  it('dispatches logout() once the sidebar Log-out is confirmed with Yes', async () => {
    mockAuthState(USER);
    const dispatch = vi.fn();
    vi.mocked(useAppDispatch).mockReturnValue(dispatch);

    renderDashboardPage();
    await userEvent.click(screen.getByRole('button', { name: 'Log-out' }));
    expect(dispatch).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));

    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("shows the doctor's photo in the header once the profile has loaded", () => {
    mockAuthState(USER);
    vi.mocked(useAppDispatch).mockReturnValue(vi.fn());
    providerProfile.data = { profile: { photoUrl: '/personimage/per-1' } };

    try {
      const { container } = renderDashboardPage();

      expect(
        container.querySelector('nav img[src="/personimage/per-1"]')
      ).not.toBeNull();
    } finally {
      providerProfile.data = undefined;
    }
  });

  it('renders the dashboard case sections inside the shell', () => {
    mockAuthState(USER);
    vi.mocked(useAppDispatch).mockReturnValue(vi.fn());

    renderDashboardPage();

    expect(screen.getByText('Priority cases (3)')).toBeInTheDocument();
  });
});
