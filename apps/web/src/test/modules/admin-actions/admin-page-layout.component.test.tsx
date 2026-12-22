import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPageLayoutComponent } from '../../../modules/admin-actions/admin-page-layout.component';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';

/* The shell itself has its own suite; this one checks what the admin pages hand it. */
vi.mock('../../../components/layout/dashboard-layout.component', () => ({
  DashboardLayoutComponent: ({
    userName,
    pageTitle,
    children,
  }: {
    userName: string;
    pageTitle?: { text: string };
    children: ReactNode;
  }) => (
    <div>
      <p>user: {userName}</p>
      <p>title: {pageTitle?.text ?? 'none'}</p>
      {children}
    </div>
  ),
}));
vi.mock('../../../hooks/queries/useProviderProfile', () => ({
  useProviderProfile: () => ({ data: undefined }),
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
});
