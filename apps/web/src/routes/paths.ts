/**
 * Single source of truth for route paths (migration guide §3). Only the
 * auth + root routes exist so far — extend this table module by module as
 * §7's phases are worked, matching the reference repo's ROUTES shape.
 */
export const ROUTES = {
  ROOT: '/',
  AUTH: {
    BASE: '/auth',
    LOGIN: 'login',
    FORGOT_USERNAME: 'forgot-username',
    FORGOT_PASSWORD: 'forgot-password',
    VERIFICATION_METHOD: 'verification-method',
    OTP_VERIFICATION: 'otp-verification',
    SETUP_NEW_PASSWORD: 'setup-new-password',
  },
  /*
   * login.component.ts's real post-login targets (loginSuccess()): doctors
   * land on the dashboard, nurses on their hw-profile screen.
   */
  DASHBOARD: '/dashboard',
  DASHBOARD_HW_PROFILE: '/dashboard/hw-profile',
  DASHBOARD_PROFILE: '/dashboard/profile',
  DASHBOARD_CHANGE_PASSWORD: '/dashboard/change-password',
  /** WHO LCG view of one visit — `${DASHBOARD_ELCG}/:visitUuid`; the search modal's "View" target. */
  DASHBOARD_ELCG: '/dashboard/elcg',
  /** Stage 4 (early postpartum) report of one visit — `${DASHBOARD_POSTPARTUM_REPORT}/:visitUuid`, opened from the LCG view. */
  DASHBOARD_POSTPARTUM_REPORT: '/dashboard/postpartum-report',
  /**
   * The system administrator's screens (routes/admin.route.tsx): the section
   * cards, then one page per section at `${ADMIN_ACTIONS}/:sectionId`
   * (modules/admin-actions/admin-sections.ts).
   */
  ADMIN_ACTIONS: '/admin-actions',
  NOT_FOUND: '*',
} as const;

/** A section's admin page, e.g. `/admin-actions/patient-registration`. */
export function adminSectionPath(sectionId: string): string {
  return `${ROUTES.ADMIN_ACTIONS}/${sectionId}`;
}

/**
 * Mirrors login.component.ts's loginSuccess() role branch: a system
 * administrator lands on Admin Actions (the Angular app's /admin), a nurse on
 * the hw-profile screen, everyone else on the dashboard.
 */
export function resolvePostLoginPath(
  isNurse: boolean,
  isAdmin = false
): string {
  if (isAdmin) return ROUTES.ADMIN_ACTIONS;
  return isNurse ? ROUTES.DASHBOARD_HW_PROFILE : ROUTES.DASHBOARD;
}
