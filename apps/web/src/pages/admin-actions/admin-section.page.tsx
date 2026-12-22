import { Navigate, useParams } from 'react-router-dom';
import { AdminPageLayoutComponent } from '../../modules/admin-actions/admin-page-layout.component';
import { findAdminSection } from '../../modules/admin-actions/admin-sections';
import { FieldSectionComponent } from '../../modules/admin-actions/field-section.component';
import { WhiteLabellingComponent } from '../../modules/admin-actions/white-labelling.component';
import { ROUTES } from '../../routes/paths';

/**
 * Route target for /admin-actions/:sectionId: White Labelling, or a field
 * section. An unknown section goes back to the cards.
 */
export default function AdminSectionPage() {
  const { sectionId } = useParams();
  const section = findAdminSection(sectionId);
  if (!section) {
    return <Navigate to={ROUTES.ADMIN_ACTIONS} replace />;
  }

  return (
    <AdminPageLayoutComponent withTitle={false}>
      {section.kind === 'branding' ? (
        <WhiteLabellingComponent section={section} />
      ) : (
        /* Keyed so a different section starts on its own first tab. */
        <FieldSectionComponent key={section.id} section={section} />
      )}
    </AdminPageLayoutComponent>
  );
}
