import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BreadcrumbComponent } from '../../../components/layout/breadcrumb.component';

function renderCrumbs(crumbs: { label: string; url: string }[]) {
  return render(
    <MemoryRouter>
      <BreadcrumbComponent crumbs={crumbs} />
    </MemoryRouter>
  );
}

describe('BreadcrumbComponent', () => {
  it('links every crumb but the last, which is the current page', () => {
    renderCrumbs([
      { label: 'Dashboard', url: '/dashboard' },
      { label: 'LCG View', url: '/dashboard/elcg/visit-42' },
    ]);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(
      screen.queryByRole('link', { name: 'LCG View' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('LCG View')).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('puts a chevron between crumbs, hidden from screen readers', () => {
    const { container } = renderCrumbs([
      { label: 'Dashboard', url: '/dashboard' },
      { label: 'Profile', url: '/dashboard/profile' },
    ]);

    const dividers = container.querySelectorAll('li[aria-hidden="true"]');
    expect(dividers).toHaveLength(1);
    expect(dividers[0].querySelector('img')).toHaveAttribute('alt', '');
  });

  it('shows a lone crumb as the current page, with no chevron', () => {
    const { container } = renderCrumbs([
      { label: 'Dashboard', url: '/dashboard' },
    ]);

    expect(screen.getByText('Dashboard')).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(container.querySelector('li[aria-hidden="true"]')).toBeNull();
  });

  it('renders nothing without crumbs', () => {
    const { container } = renderCrumbs([]);

    expect(container).toBeEmptyDOMElement();
  });
});
