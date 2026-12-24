import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useIsNurse } from '../../../hooks/useIsNurse';
import { useHelpTour } from '../../../hooks/queries/useHelpTour';
import { SidebarNavComponent } from '../../../components/layout/sidebar-nav.component';

function renderSidebar(pathname = '/dashboard', collapsed = false) {
  const onToggleCollapsed = vi.fn();
  const onLogout = vi.fn();
  const utils = render(
    <MemoryRouter initialEntries={[pathname]}>
      <SidebarNavComponent
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
        onLogout={onLogout}
      />
    </MemoryRouter>
  );
  return { ...utils, onToggleCollapsed, onLogout };
}

/*
 * Mocked rather than a real react-redux Provider — same dual-React-hoisting
 * reason as dashboard.page.test.tsx.
 */
vi.mock('../../../hooks/useIsNurse', () => ({ useIsNurse: vi.fn() }));
/* The sidebar's Help row reads the published help tour. */
vi.mock('../../../hooks/queries/useHelpTour', () => ({
  useHelpTour: vi.fn(() => ({ data: [] })),
}));
vi.mock('../../../hooks/useIsAdmin', () => ({
  useIsAdmin: vi.fn(() => false),
}));

beforeEach(() => {
  vi.mocked(useHelpTour).mockReturnValue({ data: [] } as never);
  vi.mocked(useIsNurse).mockReturnValue(false);
  vi.mocked(useIsAdmin).mockReturnValue(false);
});

describe('SidebarNavComponent', () => {
  it('renders every nav item plus Log-out', () => {
    renderSidebar();

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('My Profile')).toBeInTheDocument();
    expect(screen.getByText('Change Password')).toBeInTheDocument();
    expect(screen.getByText('Help')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log-out' })).toBeInTheDocument();
  });

  it('shows a system administrator only Admin Actions and a Logout button, highlighted on its section pages', () => {
    vi.mocked(useIsAdmin).mockReturnValue(true);
    renderSidebar('/admin-actions/stage-3');

    expect(screen.getAllByRole('link')).toHaveLength(1);
    const adminActions = screen.getByText('Admin Actions').closest('a');
    expect(adminActions).toHaveAttribute('href', '/admin-actions');
    expect(adminActions).toHaveClass('bg-[#450094]');
    expect(screen.queryByText('Change Password')).not.toBeInTheDocument();
    const logout = screen.getByRole('button', { name: 'Logout' });
    expect(logout).toHaveClass('bg-[#450094]');
    fireEvent.click(logout);
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Are you sure you want to logout?'
    );
  });

  it("collapses an administrator's sidebar to icons, Admin Actions only on hover elsewhere", () => {
    vi.mocked(useIsAdmin).mockReturnValue(true);
    renderSidebar('/my-profile', true);
    const adminActions = screen.getByRole('link');
    expect(adminActions).toHaveClass('hover:bg-[#450094]', 'justify-center');
    expect(adminActions).not.toHaveClass('bg-[#450094]');
    expect(screen.queryByText('Admin Actions')).not.toBeInTheDocument();
    const logout = screen.getByRole('button', { name: 'Logout' });
    expect(logout).toHaveClass('justify-center');
    expect(logout).not.toHaveTextContent('Logout');
  });

  it('does not show Admin Actions to doctors', () => {
    renderSidebar();
    expect(screen.queryByText('Admin Actions')).not.toBeInTheDocument();
  });

  it('shows nurses only My Profile (to hw-profile) and Change Password', () => {
    vi.mocked(useIsNurse).mockReturnValue(true);
    renderSidebar('/dashboard/hw-profile');

    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText('Help')).not.toBeInTheDocument();
    expect(screen.getByText('Change Password')).toBeInTheDocument();
    expect(screen.getByText('My Profile').closest('a')).toHaveAttribute(
      'href',
      '/dashboard/hw-profile'
    );
    expect(screen.getByRole('button', { name: 'Log-out' })).toBeInTheDocument();
  });

  it('highlights the nav item matching the current route', () => {
    renderSidebar('/dashboard');

    const dashboardLink = screen.getByText('Dashboard').closest('a');
    const profileLink = screen.getByText('My Profile').closest('a');
    // `hover:bg-[#4B39B7]` (present on every row) also contains the bare
    // "bg-[#4B39B7]" substring, so this checks for the *unprefixed* active
    // class specifically, not just any occurrence of the color.
    expect(dashboardLink?.className.split(' ')).toContain('bg-[#4B39B7]');
    expect(profileLink?.className.split(' ')).not.toContain('bg-[#4B39B7]');
  });

  it('calls onToggleCollapsed when the collapse arrow is clicked', () => {
    const { onToggleCollapsed } = renderSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);
  });

  it('asks for confirmation when Log-out is clicked, without logging out yet', () => {
    const { onLogout } = renderSidebar();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Log-out' }));

    expect(screen.getByRole('dialog', { name: 'Confirm' })).toBeInTheDocument();
    expect(
      screen.getByText('Are you sure you want to logout?')
    ).toBeInTheDocument();
    expect(onLogout).not.toHaveBeenCalled();
  });

  it('calls onLogout and closes the dialog when "Yes" is pressed', () => {
    const { onLogout } = renderSidebar();

    fireEvent.click(screen.getByRole('button', { name: 'Log-out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['"No"', () => fireEvent.click(screen.getByRole('button', { name: 'No' }))],
    [
      'the Close button',
      () => fireEvent.click(screen.getByRole('button', { name: 'Close' })),
    ],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
  ])(
    'stays logged in and closes the dialog when dismissed with %s',
    (_how, dismiss) => {
      const { onLogout } = renderSidebar();

      fireEvent.click(screen.getByRole('button', { name: 'Log-out' }));
      dismiss();

      expect(onLogout).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }
  );

  it('swaps to the small logo and an "Expand sidebar" label when collapsed', () => {
    renderSidebar('/dashboard', true);

    expect(
      screen.getByRole('button', { name: 'Expand sidebar' })
    ).toBeInTheDocument();
    expect(screen.queryByText('My Profile')).not.toBeInTheDocument();
  });

  describe('Help', () => {
    const steps = [
      { content: 'Welcome to the Doctor portal.' },
      { target: '#priority-cases', content: 'These are priority visits.' },
    ];

    it('is shown on the dashboard only, as in the eZazi Angular sidebar', () => {
      renderSidebar('/dashboard/profile');
      expect(screen.queryByText('Help')).not.toBeInTheDocument();
      expect(useHelpTour).toHaveBeenLastCalledWith({ enabled: false });
    });

    it('is disabled until a help tour has been published', () => {
      renderSidebar('/dashboard');
      expect(useHelpTour).toHaveBeenLastCalledWith({ enabled: true });
      expect(screen.getByRole('button', { name: 'Help' })).toBeDisabled();
    });

    it('starts the published help tour', () => {
      vi.mocked(useHelpTour).mockReturnValue({ data: steps } as never);
      renderSidebar('/dashboard');

      fireEvent.click(screen.getByRole('button', { name: 'Help' }));
      const tour = screen.getByRole('dialog', { name: 'Help tour' });
      expect(tour).toHaveTextContent('1/2');
      expect(tour).toHaveTextContent('Welcome to the Doctor portal.');

      fireEvent.click(screen.getByRole('button', { name: 'Close help tour' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
