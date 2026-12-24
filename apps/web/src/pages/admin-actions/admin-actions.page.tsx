import { AdminActionsComponent } from '../../modules/admin-actions/admin-actions.component';
import { AdminPageLayoutComponent } from '../../modules/admin-actions/admin-page-layout.component';

/** Route target for /admin-actions: system administrators only (routes/admin.route.tsx). */
export default function AdminActionsPage() {
  return (
    <AdminPageLayoutComponent>
      <AdminActionsComponent />
    </AdminPageLayoutComponent>
  );
}
