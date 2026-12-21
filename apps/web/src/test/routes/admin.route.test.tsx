import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminRoute, NonAdminRoute } from '../../routes/admin.route';
import { useAppSelector } from '../../store/hooks';
import { ADMIN_ROLE, isAdminRoles } from '../../hooks/useIsAdmin';
import { NURSE_ROLE } from '../../hooks/useIsNurse';

/* Mocked rather than a real react-redux Provider — see protected.route.test.tsx. */
vi.mock('../../store/hooks', () => ({ useAppSelector: vi.fn() }));

function signInAs(roles: string[]) {
  vi.mocked(useAppSelector).mockImplementation(selector =>
    selector({
      auth: {
        user: {
          uuid: 'u-1',
          username: 'someone',
          displayName: 'Someone',
          roles,
          providerUuid: '',
          personUuid: '',
        },
        token: 'tok',
        isAuthenticated: true,
      },
      config: { data: null, error: null, lastFetched: null },
    })
  );
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <NonAdminRoute />,
        children: [
          { path: '/dashboard', element: <p>Dashboard page</p> },
          { path: '/dashboard/hw-profile', element: <p>HW profile page</p> },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          { path: '/admin-actions', element: <p>Admin Actions page</p> },
          {
            path: '/admin-actions/:sectionId',
            element: <p>Admin section page</p>,
          },
        ],
      },
    ],
    { initialEntries: [path] }
  );
  return render(<RouterProvider router={router} />);
}

describe('isAdminRoles', () => {
  it('is true only for the system administrator role', () => {
    expect(isAdminRoles([ADMIN_ROLE])).toBe(true);
    expect(isAdminRoles(['ORGANIZATIONAL: DOCTOR', ADMIN_ROLE])).toBe(true);
    expect(isAdminRoles(['ORGANIZATIONAL: DOCTOR'])).toBe(false);
    expect(isAdminRoles(['ADMIN'])).toBe(false);
    expect(isAdminRoles(undefined)).toBe(false);
  });
});

describe('AdminRoute', () => {
  it('shows the admin screens to a system administrator', async () => {
    signInAs([ADMIN_ROLE]);
    renderAt('/admin-actions/stage-3');
    expect(await screen.findByText('Admin section page')).toBeInTheDocument();
  });

  it('sends a doctor to the dashboard', async () => {
    signInAs(['ORGANIZATIONAL: DOCTOR']);
    renderAt('/admin-actions');
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });

  it('sends a nurse to the hw-profile screen', async () => {
    signInAs([NURSE_ROLE]);
    renderAt('/admin-actions/patient-registration');
    expect(await screen.findByText('HW profile page')).toBeInTheDocument();
  });
});

describe('NonAdminRoute', () => {
  it('sends a system administrator back to Admin Actions, even with a doctor role too', async () => {
    signInAs(['ORGANIZATIONAL: DOCTOR', ADMIN_ROLE]);
    renderAt('/dashboard');
    expect(await screen.findByText('Admin Actions page')).toBeInTheDocument();
  });

  it('lets a doctor through', async () => {
    signInAs(['ORGANIZATIONAL: DOCTOR']);
    renderAt('/dashboard');
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });
});
