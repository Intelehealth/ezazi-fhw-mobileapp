import type { ImageSourcePropType } from 'react-native';
import type {
  AppEnvironment,
  ClientBrandConfig,
  ClientProfile,
  ServerUrls as SharedServerUrls,
} from '@ezazi/config';

/** Backend tier — crossed with client to pick a concrete server set. */
export type { AppEnvironment };

/** This app's backend URLs for one tier. Mobile-only URLs are added here, never in `@ezazi/config`. */
export type ServerUrls = SharedServerUrls & {
  /**
   * The clinical server — OpenMRS and the sync middleware both hang off it by
   * path, exactly as the legacy builds them from one `BuildConfig.SERVER_URL`
   * (`SyncDAO.java:106`, `UrlModifiers.java:10-25`):
   *
   *   {serverUrl}/EMR-Middleware/webapi/pull/pulldata/{locationUuid}/{cursor}
   *   {serverUrl}/EMR-Middleware/webapi/push/pushdata
   *   {serverUrl}/openmrs/ws/rest/v1/...
   *
   * Its own field, not derived from `authGatewayUrl`. On the revamp backend
   * the two happen to share a host and differ only by port (`:3030` for auth),
   * but that is a fact about one deployment, not a rule — the legacy's hosts
   * are unrelated to its auth gateway, and `location.api.ts` already shows
   * what deriving one from the other costs: a regex that strips a port.
   *
   * Development and preview are `erevamp.intelehealth.org`, the revamp's own
   * backend — confirmed by Arpan 2026-11-16 against the request that produced
   * our archive. Production still carries the legacy's host from
   * `endpoint.properties` and is UNVERIFIED, like every other production URL
   * in these files.
   */
  serverUrl: string;
  /**
   * The socket and user-settings server on port 3004: the device's push token is saved there (N6), and the
   * Home plan's socket uses it. The legacy builds it as `{serverUrl}:3004` (klivekit `Constants.java`), so
   * every tier is this tier's serverUrl on port 3004. Production is as UNVERIFIED as every other production URL.
   */
  socketUrl: string;
};

/**
 * Contract every client/country config must satisfy: the shared `ClientProfile` from `@ezazi/config`
 * (identity, country, calendar, language, phone, postal code, brand colours, "powered by" mark),
 * plus this app's own parts. A client file is `{ ...NEPAL_CLIENT, displayName, assets, servers }`.
 *
 * `phone` and `postalCodeLength` are the config fallback's values (`withClientValues`); screens read
 * the phone rule from config (`phoneRuleOf`), never from here.
 */
export interface ClientConfig extends ClientProfile {
  /** For logs/debug screens only — never shown to end users. */
  displayName: string;
  assets: ClientBrandConfig<ImageSourcePropType>['assets'] & {
    /** Tightly-cropped wordmark for the Setup screen header — falls back to
     *  logo if absent. `logo` carries deliberate padding for other contexts
     *  (home header, etc.) that reads as extra dead space above a heading. */
    setupLogo?: ImageSourcePropType;
    /** Shield/padlock badge in the Forgot Password flow's header — falls back
     *  to a hand-authored placeholder icon (core/ui/icons/iconPaths.ts, shieldLock) if absent. */
    forgotPasswordShield?: ImageSourcePropType;
    /** Per-client logo container dimensions (dp). Screens fall back to Nepal values if absent. */
    logoSize?: {
      splash: { phone: { width: number; height: number }; tablet: { width: number; height: number } };
      login:  { phone: { width: number; height: number; marginTop?: number; gapBelowIcon?: number }; tablet: { width: number; height: number; marginTop?: number; gapBelowIcon?: number } };
    };
  };
  /** This client's backend URLs, one set per environment tier. */
  servers: Record<AppEnvironment, ServerUrls>;
}
