import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useIsNurse } from '../../../hooks/useIsNurse';
import { AppHeaderComponent } from '../../../components/layout/app-header.component';

/*
 * Mocked rather than a real react-redux Provider — same dual-React-hoisting
 * reason as dashboard.page.test.tsx.
 */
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

vi.mock('../../../hooks/useIsNurse', () => ({ useIsNurse: vi.fn() }));
vi.mock('../../../hooks/useIsAdmin', () => ({
  useIsAdmin: vi.fn(() => false),
}));

beforeEach(() => {
  vi.mocked(useIsNurse).mockReturnValue(false);
});

describe('AppHeaderComponent', () => {
  it('greets the user by name', () => {
    render(
      <MemoryRouter>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(screen.getByText('Hello, Demo Doctor 👋')).toBeInTheDocument();
  });

  it('shows the patient search for doctors but hides it for nurses', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );
    expect(
      screen.getByPlaceholderText('Search by patient name or ID')
    ).toBeInTheDocument();

    vi.mocked(useIsNurse).mockReturnValue(true);
    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeaderComponent userName="Demo Nurse" />
      </MemoryRouter>
    );
    expect(
      screen.queryByPlaceholderText('Search by patient name or ID')
    ).not.toBeInTheDocument();
    expect(screen.getByText('Hello, Demo Nurse 👋')).toBeInTheDocument();
  });

  it('shows the breadcrumb instead of the search off the Dashboard, keeping the greeting', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard/elcg/visit-42']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(
      screen.queryByPlaceholderText('Search by patient name or ID')
    ).not.toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Dashboard' })
    ).toHaveAttribute('href', '/dashboard');
    expect(within(breadcrumb).getByText('LCG View')).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Hello, Demo Doctor 👋')).toBeInTheDocument();
  });

  it('shows the breadcrumb to nurses too', () => {
    vi.mocked(useIsNurse).mockReturnValue(true);
    render(
      <MemoryRouter initialEntries={['/dashboard/hw-profile']}>
        <AppHeaderComponent userName="Demo Nurse" />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('navigation', { name: 'breadcrumb' })
    ).toHaveTextContent('DashboardProfile');
  });

  it('shows neither on a page without a breadcrumb', () => {
    render(
      <MemoryRouter initialEntries={['/somewhere-else']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(
      screen.queryByPlaceholderText('Search by patient name or ID')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'breadcrumb' })
    ).not.toBeInTheDocument();
  });

  it('links the avatar/greeting to the profile page', () => {
    render(
      <MemoryRouter>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('link', { name: /hello, demo doctor/i })
    ).toHaveAttribute('href', '/dashboard/profile');
  });

  it("shows a page's own title instead of the breadcrumb on the top page", () => {
    render(
      <MemoryRouter initialEntries={['/admin-actions']}>
        <AppHeaderComponent
          userName="System Admin"
          pageTitle={{ icon: 'icon.svg', text: 'Admin Actions' }}
        />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Admin Actions' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'breadcrumb' })
    ).not.toBeInTheDocument();
  });

  it('puts a small trail above the page title below the top page', () => {
    render(
      <MemoryRouter initialEntries={['/admin-actions/stage-3']}>
        <AppHeaderComponent
          userName="System Admin"
          pageTitle={{ icon: 'icon.svg', text: 'Admin Actions' }}
        />
      </MemoryRouter>
    );
    const trail = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(trail).toHaveTextContent('Admin Actions');
    expect(trail).toHaveTextContent('Stage 3 - Delivery Details');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Admin Actions' })
    ).toBeInTheDocument();
  });

  it("shows an admin section's trail as the doctor's pages show theirs", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/dashboard/profile']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );
    const doctorList = screen.getByRole('list');
    const doctorClasses = doctorList.className;
    expect(doctorList).toHaveTextContent('DashboardProfile');
    unmount();

    vi.mocked(useIsAdmin).mockReturnValueOnce(true);
    render(
      <MemoryRouter initialEntries={['/admin-actions/white-labelling']}>
        <AppHeaderComponent userName="System Admin" />
      </MemoryRouter>
    );
    const adminList = screen.getByRole('list');
    expect(adminList.className).toBe(doctorClasses);
    expect(
      within(adminList).getByRole('link', { name: 'Admin Actions' })
    ).toHaveAttribute('href', '/admin-actions');
    expect(within(adminList).getByText('White Labelling')).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it("starts a system administrator's profile trail at Admin Actions, still linking the greeting to the profile", () => {
    vi.mocked(useIsAdmin).mockReturnValueOnce(true);
    render(
      <MemoryRouter initialEntries={['/dashboard/profile']}>
        <AppHeaderComponent userName="Super v User" />
      </MemoryRouter>
    );

    const trail = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(
      within(trail).getByRole('link', { name: 'Admin Actions' })
    ).toHaveAttribute('href', '/admin-actions');
    expect(trail).toHaveTextContent('Profile');
    expect(trail).not.toHaveTextContent('Dashboard');
    expect(
      screen.getByRole('link', { name: /hello, super v user/i })
    ).toHaveAttribute('href', '/dashboard/profile');
  });

  it('does not render a sidebar toggle button (the sidebar has its own)', () => {
    render(
      <MemoryRouter>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(
      screen.queryByRole('button', { name: 'Toggle sidebar' })
    ).not.toBeInTheDocument();
  });

  it('renders the patient search box', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    expect(
      screen.getByPlaceholderText('Search by patient name or ID')
    ).toBeInTheDocument();
  });

  it('updates the search box value as the user types (visual only — no wiring yet)', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeaderComponent userName="Demo Doctor" />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(
      'Search by patient name or ID'
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Asha' } });

    expect(input.value).toBe('Asha');
  });

  it('falls back to the placeholder avatar when the provided image fails to load', () => {
    // alt="" gives the avatar an empty accessible name, which strips it out
    // of the "img" role entirely (treated as decorative) — queried by its
    // (distinctive) src instead of role for that reason. There are two
    // <img>s in this header (the search icon is the other), so a bare tag
    // selector would grab whichever renders first instead of the avatar.
    const { container } = render(
      <MemoryRouter>
        <AppHeaderComponent userName="Demo Doctor" avatarUrl="broken.jpg" />
      </MemoryRouter>
    );

    const avatar = container.querySelector(
      'img[src="broken.jpg"]'
    ) as HTMLImageElement;
    expect(avatar.src).toContain('broken.jpg');

    // user.svg is small enough that Vite inlines it as a data URI rather
    // than a "user.svg" path — asserting the src actually changed off the
    // broken one is what this test can portably check.
    fireEvent.error(avatar);
    expect(avatar.src).not.toContain('broken.jpg');
  });
});
