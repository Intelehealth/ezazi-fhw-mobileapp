import { useAppSelector } from '../store/hooks';

/**
 * The system administrator role, uppercased as AuthUser stores it (see
 * hooks/mutations/useLogin.ts). OpenMRS names it 'Organizational: System
 * Administrator'; the Angular app gates /admin on the same role
 * (app-routing.module.ts's `permissions: { only: [...] }`).
 */
export const ADMIN_ROLE = 'ORGANIZATIONAL: SYSTEM ADMINISTRATOR';

export function isAdminRoles(roles: readonly string[] | undefined): boolean {
  return roles?.includes(ADMIN_ROLE) ?? false;
}

/**
 * Whether the signed-in user is a system administrator: they get the Admin
 * Actions screens and nothing else (routes/admin.route.tsx).
 */
export function useIsAdmin(): boolean {
  return useAppSelector(state => isAdminRoles(state.auth.user?.roles));
}
