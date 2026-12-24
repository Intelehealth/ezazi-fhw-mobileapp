import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPageLayoutComponent } from '../../../modules/admin-actions/admin-page-layout.component';
import { useProviderProfile } from '../../../hooks/queries/useProviderProfile';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';

/* The shell itself has its own suite; this one checks what the admin pages hand it. */
vi.mock('../../../components/layout/dashboard-layout.component', () => ({
  DashboardLayoutComponent: ({
    userName,
    avatarUrl,
    pageTitle,
    onLogout,
    children,
  }: {
    userName: string;
    avatarUrl?: string;
    pageTitle?: { text: string };
    onLogout: () => void;
    children: ReactNode;
  }) => (
    <div>
      <p>user: {userName}</p>
      <p>avatar: {avatarUrl ?? 'none'}</p>
      <p>title: {pageTitle?.text ?? 'none'}</p>
      <button type="button" onClick={onLogout}>
        Logout
      </button>
      {children}
    </div>
  ),
}));
vi.mock('../../../hooks/queries/useProviderProfile', () => ({
  useProviderProfile: vi.fn(() => ({ data: undefined })),
}));
vi.mock('../../../store/hooks', () => ({
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(useAppSelector).mockImplementation(selector =>
    selector({
      auth: { user: { displayName: 'System Admin' } },
    } as never)
  );
  vi.mocked(useAppDispatch).mockReturnValue(vi.fn());
});

describe('AdminPageLayoutComponent', () => {
  it('titles the landing page Admin Actions', () => {
    render(<AdminPageLayoutComponent>cards</AdminPageLayoutComponent>);
    expect(screen.getByText('title: Admin Actions')).toBeInTheDocument();
    expect(screen.getByText('user: System Admin')).toBeInTheDocument();
  });

  it('leaves a section page to its breadcrumb', () => {
    render(
      <AdminPageLayoutComponent withTitle={false}>
        section
      </AdminPageLayoutComponent>
    );
    expect(screen.getByText('title: none')).toBeInTheDocument();
  });

  it.each([
    [{ username: 'sysadmin' }, 'user: sysadmin'],
    [null, 'user: unknown user'],
  ])('names the user by username, else as unknown (%o)', (user, text) => {
    vi.mocked(useAppSelector).mockImplementation(selector =>
      selector({ auth: { user } } as never)
    );
    render(<AdminPageLayoutComponent>cards</AdminPageLayoutComponent>);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('logs out from the header', () => {
    const dispatch = vi.fn();
    vi.mocked(useAppDispatch).mockReturnValue(dispatch);
    render(<AdminPageLayoutComponent>cards</AdminPageLayoutComponent>);
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("shows the provider's photo in the header, when the account has one", () => {
    vi.mocked(useProviderProfile).mockReturnValueOnce({
      data: { profile: { photoUrl: 'data:image/png;base64,AAA' } },
    } as never);
    render(<AdminPageLayoutComponent>cards</AdminPageLayoutComponent>);
    expect(
      screen.getByText('avatar: data:image/png;base64,AAA')
    ).toBeInTheDocument();
  });
});
