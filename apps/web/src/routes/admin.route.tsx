import { Navigate, Outlet } from 'react-router-dom';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { useIsNurse } from '../hooks/useIsNurse';
import { ROUTES, resolvePostLoginPath } from './paths';

/*
 * Role gates for the signed-in area, both inside ProtectedRoute (which already
 * sends a signed-out visitor to login). They only decide what each user sees:
 * the configuration service refuses every admin write from anyone else (403).
 */

/**
 * The Admin Actions screens: system administrators only, as the Angular
 * app's `/admin` route (NgxPermissionsGuard, `only: ['ORGANIZATIONAL: SYSTEM
 * ADMINISTRATOR']`). Anyone else goes to their own home page.
 */
export function AdminRoute() {
  const isAdmin = useIsAdmin();
  const isNurse = useIsNurse();
  if (!isAdmin) return <Navigate to={resolvePostLoginPath(isNurse)} replace />;
  return <Outlet />;
}

/**
 * The doctor and nurse screens: a system administrator is sent back to Admin
 * Actions, as the Angular DashboardGuard sends them to `/admin`. My Profile is
 * outside it (app.routes.tsx): the header links every user there.
 */
export function NonAdminRoute() {
  const isAdmin = useIsAdmin();
  if (isAdmin) return <Navigate to={ROUTES.ADMIN_ACTIONS} replace />;
  return <Outlet />;
}
