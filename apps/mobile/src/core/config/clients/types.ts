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
export type ServerUrls = SharedServerUrls;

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
