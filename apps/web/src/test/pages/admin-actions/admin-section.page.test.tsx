import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AdminSectionPage from '../../../pages/admin-actions/admin-section.page';

/* The page only picks the screen and the header style; each has its own suite. */
vi.mock('../../../modules/admin-actions/admin-page-layout.component', () => ({
  AdminPageLayoutComponent: ({
    withTitle,
    children,
  }: {
    withTitle?: boolean;
    children: ReactNode;
  }) => (
    <div data-testid="layout" data-with-title={String(withTitle)}>
      {children}
    </div>
  ),
}));
vi.mock('../../../modules/admin-actions/white-labelling.component', () => ({
  WhiteLabellingComponent: () => <p>White Labelling screen</p>,
}));
vi.mock('../../../modules/admin-actions/field-section.component', () => ({
  FieldSectionComponent: ({ section }: { section: { title: string } }) => (
    <p>{section.title} fields</p>
  ),
}));

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin-actions" element={<p>Admin Actions cards</p>} />
        <Route
          path="/admin-actions/:sectionId"
          element={<AdminSectionPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminSectionPage', () => {
  it('shows White Labelling under the breadcrumb, without the page title', () => {
    renderAt('/admin-actions/white-labelling');
    expect(screen.getByText('White Labelling screen')).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toHaveAttribute(
      'data-with-title',
      'false'
    );
  });

  it('shows a field section', () => {
    renderAt('/admin-actions/stage-3');
    expect(screen.getByText(/Stage 3.* fields/)).toBeInTheDocument();
  });

  it('goes back to the cards for an unknown section', () => {
    renderAt('/admin-actions/nope');
    expect(screen.getByText('Admin Actions cards')).toBeInTheDocument();
  });
});
