import patientRegIcon from '../../assets/svgs/admin/patient-reg.svg';
import pregnancyDetailsIcon from '../../assets/svgs/admin/pregnancy-details.svg';
import stage3Icon from '../../assets/svgs/admin/stage3.svg';
import stage4Icon from '../../assets/svgs/admin/stage4.svg';
import whiteLabellingIcon from '../../assets/svgs/admin/white-labelling.svg';

/**
 * Where a field section's rows come from: the module's GET /all response key
 * and shape (utils/admin-fields.ts reads each).
 */
export type AdminFieldSource =
  'patientRegistration' | 'visitDetails' | 'stage3' | 'stage4';

interface AdminSectionBase {
  /** The URL segment: `/admin-actions/{id}`. */
  id: string;
  title: string;
  description: string;
  icon: string;
  /** The config key the section publishes (POST /api/config/publish `{ keys }`). */
  configKey: string;
  /** The module's API base in the configuration service (`{apiBase}/discardChanges`, …). */
  apiBase: string;
}

export interface AdminFieldSection extends AdminSectionBase {
  kind: 'fields';
  source: AdminFieldSource;
}

export interface AdminBrandingSection extends AdminSectionBase {
  kind: 'branding';
}

export type AdminSection = AdminFieldSection | AdminBrandingSection;

/**
 * The Admin Actions cards, in the design's order. One entry drives a card, its
 * route, its breadcrumb, its Publish call and its toast.
 */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    id: 'patient-registration',
    kind: 'fields',
    title: 'Patient Registration',
    description: 'Configure the fields displayed during patient registration.',
    icon: patientRegIcon,
    configKey: 'screens.registration',
    apiBase: '/api/pr',
    source: 'patientRegistration',
  },
  {
    id: 'white-labelling',
    kind: 'branding',
    title: 'White Labelling',
    description: 'Manage the eZazi app logo, branding and colors.',
    icon: whiteLabellingIcon,
    configKey: 'themeConfig',
    apiBase: '/api/themeConfig',
  },
  {
    id: 'pregnancy-details',
    kind: 'fields',
    title: 'Pregnancy Details',
    description:
      'Configure all pregnancy-related registration fields in one place.',
    icon: pregnancyDetailsIcon,
    configKey: 'screens.visitDetails',
    apiBase: '/api/visitDetails',
    source: 'visitDetails',
  },
  {
    id: 'stage-3',
    kind: 'fields',
    title: 'Stage 3 - Delivery Details',
    description:
      "Configure fields related to women's delivery, placenta and membrane delivery, and newborn details.",
    icon: stage3Icon,
    configKey: 'screens.stage3',
    apiBase: '/api/stage3',
    source: 'stage3',
  },
  {
    id: 'stage-4',
    kind: 'fields',
    title: 'Stage 4 - Postpartum Monitoring',
    description:
      'Configure fields for monitoring maternal health and newborn wellbeing after delivery.',
    icon: stage4Icon,
    configKey: 'screens.stage4',
    apiBase: '/api/stage4',
    source: 'stage4',
  },
];

export function findAdminSection(
  id: string | undefined
): AdminSection | undefined {
  return ADMIN_SECTIONS.find(section => section.id === id);
}
