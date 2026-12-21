import { matchPath } from 'react-router-dom';
import { ADMIN_SECTIONS } from '../modules/admin-actions/admin-sections';
import { adminSectionPath, ROUTES } from './paths';

export interface Breadcrumb {
  label: string;
  /* Where the crumb links to — the URL up to and including its route. */
  url: string;
}

/*
 * Each route's breadcrumb label — the Angular routes' `data.breadcrumb`
 * (app-routing.module.ts, dashboard-routing.module.ts). A route without a
 * label adds no crumb, as there.
 */
export const BREADCRUMB_ROUTES: readonly { path: string; label: string }[] = [
  { path: ROUTES.DASHBOARD, label: 'Dashboard' },
  { path: ROUTES.DASHBOARD_PROFILE, label: 'Profile' },
  { path: ROUTES.DASHBOARD_HW_PROFILE, label: 'Profile' },
  { path: ROUTES.DASHBOARD_CHANGE_PASSWORD, label: 'Change Password' },
  { path: `${ROUTES.DASHBOARD_ELCG}/:visitUuid`, label: 'LCG View' },
  { path: ROUTES.ADMIN_ACTIONS, label: 'Admin Actions' },
  ...ADMIN_SECTIONS.map(section => ({
    path: adminSectionPath(section.id),
    label: section.title,
  })),
];

/*
 * The trail to `pathname` — main-container.component.ts's buildBreadCrumb():
 * one crumb per labelled route along the URL, each linking to the URL up to
 * it. `/dashboard/elcg/abc` gives Dashboard (/dashboard) › LCG View
 * (/dashboard/elcg/abc); `/dashboard/elcg` alone is no route, so no crumb.
 * For a system administrator (`isAdmin`) the leading Dashboard crumb is
 * Admin Actions.
 */
export function buildBreadcrumbs(
  pathname: string,
  { isAdmin = false }: { isAdmin?: boolean } = {}
): Breadcrumb[] {
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: Breadcrumb[] = [];
  for (let end = 1; end <= segments.length; end++) {
    const url = `/${segments.slice(0, end).join('/')}`;
    const route = BREADCRUMB_ROUTES.find(({ path }) =>
      matchPath({ path, end: true }, url)
    );
    if (route) crumbs.push({ label: route.label, url });
  }
  /*
   * A system administrator's home is Admin Actions, not the dashboard (which
   * sends them there anyway): their My Profile trail is Admin Actions › Profile.
   */
  if (isAdmin && crumbs[0]?.url === ROUTES.DASHBOARD) {
    crumbs[0] = { label: 'Admin Actions', url: ROUTES.ADMIN_ACTIONS };
  }
  return crumbs;
}
