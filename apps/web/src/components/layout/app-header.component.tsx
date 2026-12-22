import { Link, matchPath, useLocation } from 'react-router-dom';
import userIcon from '../../assets/svgs/user.svg';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useIsNurse } from '../../hooks/useIsNurse';
import { buildBreadcrumbs, type Breadcrumb } from '../../routes/breadcrumbs';
import { ROUTES } from '../../routes/paths';
import { BreadcrumbComponent } from './breadcrumb.component';
import { PatientSearchComponent } from './patient-search.component';

/** A page's own title in the header, as the Admin Actions design has it. */
export interface PageTitle {
  icon: string;
  text: string;
}

interface AppHeaderComponentProps {
  userName: string;
  avatarUrl?: string;
  /**
   * Shown on the left instead of the search box / breadcrumb: the icon and
   * title, under a small breadcrumb when the page is below another.
   */
  pageTitle?: PageTitle;
}

/**
 * Ports main-container.component.html's sticky top bar — on the left the
 * "Search by patient name or ID" box on the Dashboard, the breadcrumb on
 * every other page; on the right the "Hello, {name} 👋" greeting. As in
 * Angular, where only the Dashboard sets a page title (the search bar) and
 * every untitled page shows its breadcrumb instead. The search box is live
 * (see patient-search.component.tsx). The Angular notification bell is left
 * out until this app has the notification service its menu depends on.
 */
export function AppHeaderComponent({
  userName,
  avatarUrl,
  pageTitle,
}: AppHeaderComponentProps) {
  const isNurse = useIsNurse();
  const isAdmin = useIsAdmin();
  const { pathname } = useLocation();
  const crumbs = buildBreadcrumbs(pathname, { isAdmin });
  const isDashboard = matchPath(ROUTES.DASHBOARD, pathname) !== null;

  const greeting = (
    <>
      <img
        src={avatarUrl ?? userIcon}
        onError={e => {
          e.currentTarget.src = userIcon;
        }}
        alt=""
        className="h-11 w-11 rounded-full object-cover"
      />
      <h6 className="mb-0 text-base font-bold whitespace-nowrap">
        Hello, {userName} 👋
      </h6>
    </>
  );

  return (
    // px-5 matches dashboard-layout.component.tsx's content wrapper
    // (`p-5`) so the search box's left edge lines up with the Priority
    // cases chip below it, instead of the p-4 this had before leaving it
    // 4px further left than the content underneath.
    <nav className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white px-10 py-4">
      {/* Nurses don't get the global patient search (the Angular header only
          renders it on the doctor Dashboard page). */}
      {pageTitle ? (
        <PageTitleBlock pageTitle={pageTitle} crumbs={crumbs} />
      ) : isDashboard ? (
        !isNurse && <PatientSearchComponent />
      ) : (
        <BreadcrumbComponent crumbs={crumbs} />
      )}

      <div className="ml-auto flex shrink-0 items-center gap-3">
        {/* Ports main-container.component.html's greeting-links-to-profile
            behavior — the avatar + "Hello, {name}" both route to My Profile,
            same destination as the sidebar's own profile row. The same for a
            system administrator, as in the Angular app. */}
        {/* user-info-wrap: the Angular class the help tour points at. */}
        <Link
          to={ROUTES.DASHBOARD_PROFILE}
          className="user-info-wrap flex items-center gap-3"
        >
          {greeting}
        </Link>
      </div>
    </nav>
  );
}

function PageTitleBlock({
  pageTitle,
  crumbs,
}: {
  pageTitle: PageTitle;
  crumbs: Breadcrumb[];
}) {
  return (
    <div className="flex flex-col gap-1">
      {crumbs.length > 1 && <BreadcrumbComponent crumbs={crumbs} compact />}
      <div className="flex items-center gap-3">
        <img src={pageTitle.icon} alt="" className="h-11 w-11" />
        <h1 className="text-2xl font-bold text-[#21053B]">{pageTitle.text}</h1>
      </div>
    </div>
  );
}
