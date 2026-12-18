/**
 * Platform-agnostic half of apps/mobile/src/config/clients/types.ts.
 * The mobile ClientConfig also carries `assets: { logo: ImageSourcePropType, ... }`,
 * which has no equivalent on web — so `assets` is generic here (`TAsset`) and
 * each app supplies its own concrete asset type:
 *   - apps/mobile: `ClientBrandConfig<ImageSourcePropType>`
 *   - apps/web:    `ClientBrandConfig<string>` (an image URL/import path)
 */
export type AppEnvironment = 'development' | 'preview' | 'production';

export interface ServerUrls {
  authGatewayUrl: string;
  portalUrl: string;
  webrtcUrl: string;
  configUrl: string;
}

export interface ClientBrandConfig<TAsset> {
  /** Matches EXPO_PUBLIC_CLIENT_ID / VITE_CLIENT_ID and the registry key. */
  id: string;
  /** For logs/debug screens only — never shown to end users. */
  displayName: string;
  /** ISO 3166-1 alpha-2, e.g. 'NP' — deployment/locale identity. */
  countryCode: string;
  /** Country name as OpenMRS stores it, e.g. 'Nepal'. Optional here; every `ClientProfile` has it. */
  countryName?: string;
  /** Exact postal-code length (India 6, Nepal 5). Optional here; every `ClientProfile` has it. */
  postalCodeLength?: number;
  /** Default calendar system for date entry and display. */
  calendar: 'BS' | 'AD';
  /** Default i18n language, used before device/browser-locale detection. */
  locale: string;
  phone: {
    dialCode: string;
    flag: string;
    numberLength: number;
  };
  theme: {
    primary: string;
    primaryDark: string;
    secondary: string;
    /** Main call-to-action gradient, left to right. Absent: a flat `primary` button. */
    ctaGradient?: { start: string; end: string };
  };
  assets: {
    logo: TAsset;
    splashLogo?: TAsset;
    loginIcon?: TAsset;
  };
  /** This client's backend URLs, one set per environment tier. */
  servers: Record<AppEnvironment, ServerUrls>;
  branding: {
    showPoweredByLogo: boolean;
  };
}

/**
 * The facts of one client that every app shares: identity, country, calendar, language, phone,
 * postal code, brand colours and the "powered by" mark. Each app adds only its own parts on top:
 * `displayName`, `assets` (its image type) and `servers` (web reads them from env, mobile from its
 * build profile). One per client in `clients/`; an app writes `{ ...NEPAL_CLIENT, displayName, assets, servers }`.
 */
export interface ClientProfile {
  id: string;
  countryCode: string;
  countryName: string;
  calendar: ClientBrandConfig<never>['calendar'];
  locale: string;
  postalCodeLength: number;
  phone: ClientBrandConfig<never>['phone'];
  theme: ClientBrandConfig<never>['theme'];
  branding: ClientBrandConfig<never>['branding'];
}

/** Build a lookup registry from a list of configs, keyed by `id`. */
export function buildClientRegistry<TAsset>(
  configs: Array<ClientBrandConfig<TAsset>>,
): Record<string, ClientBrandConfig<TAsset>> {
  return Object.fromEntries(configs.map((c) => [c.id, c]));
}
