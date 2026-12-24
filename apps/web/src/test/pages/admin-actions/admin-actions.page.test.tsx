import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AdminActionsPage from '../../../pages/admin-actions/admin-actions.page';

/* The page only puts the cards in the shell; each has its own suite. */
vi.mock('../../../modules/admin-actions/admin-page-layout.component', () => ({
  AdminPageLayoutComponent: ({ children }: { children: ReactNode }) => (
    <div data-testid="layout">{children}</div>
  ),
}));
vi.mock('../../../modules/admin-actions/admin-actions.component', () => ({
  AdminActionsComponent: () => <p>Admin Actions cards</p>,
}));

describe('AdminActionsPage', () => {
  it('shows the section cards in the admin shell', () => {
    render(<AdminActionsPage />);
    expect(screen.getByTestId('layout')).toHaveTextContent(
      'Admin Actions cards'
    );
  });
});
