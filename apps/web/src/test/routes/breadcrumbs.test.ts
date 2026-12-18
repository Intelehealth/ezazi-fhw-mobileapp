import { describe, expect, it } from 'vitest';
import { buildBreadcrumbs } from '../../routes/breadcrumbs';

describe('buildBreadcrumbs', () => {
  it.each([
    ['/dashboard', [{ label: 'Dashboard', url: '/dashboard' }]],
    [
      '/dashboard/profile',
      [
        { label: 'Dashboard', url: '/dashboard' },
        { label: 'Profile', url: '/dashboard/profile' },
      ],
    ],
    [
      '/dashboard/hw-profile',
      [
        { label: 'Dashboard', url: '/dashboard' },
        { label: 'Profile', url: '/dashboard/hw-profile' },
      ],
    ],
    [
      '/dashboard/change-password',
      [
        { label: 'Dashboard', url: '/dashboard' },
        { label: 'Change Password', url: '/dashboard/change-password' },
      ],
    ],
  ])("gives %s the Angular routes' trail", (pathname, trail) => {
    expect(buildBreadcrumbs(pathname)).toEqual(trail);
  });

  it('links the LCG View to its own visit, skipping the label-less /dashboard/elcg', () => {
    expect(buildBreadcrumbs('/dashboard/elcg/visit-42')).toEqual([
      { label: 'Dashboard', url: '/dashboard' },
      { label: 'LCG View', url: '/dashboard/elcg/visit-42' },
    ]);
  });

  it('ignores a trailing slash', () => {
    expect(buildBreadcrumbs('/dashboard/profile/')).toEqual(
      buildBreadcrumbs('/dashboard/profile')
    );
  });

  it('gives no crumbs where no route has a label', () => {
    expect(buildBreadcrumbs('/')).toEqual([]);
    expect(buildBreadcrumbs('/auth/login')).toEqual([]);
  });
});
