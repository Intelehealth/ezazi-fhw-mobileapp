import { NEPAL_CLIENT } from '@ezazi/config';
import type { ClientConfig } from './types';

export const NEPAL_CLIENT_CONFIG: ClientConfig = {
  ...NEPAL_CLIENT,
  displayName: 'eLCG Nepal',
  assets: {
    logo: require('../../../../assets/clients/nepal/logo.png'),
    // Client-neutral shield + padlock badge (Figma) — shared with default so
    // the Forgot Password header shows it in Nepal builds (eas.json bakes
    // EXPO_PUBLIC_CLIENT_ID=nepal into every profile).
    forgotPasswordShield: require('../../../../assets/clients/default/forgot_password_shield.png'),
    logoSize: {
      splash: { phone: { width: 240, height: 200 }, tablet: { width: 280, height: 250 } },
      login:  { phone: { width: 300, height: 280 }, tablet: { width: 340, height: 340 } },
    },
  },
  servers: {
    development: {
      authGatewayUrl: 'https://erevamp.intelehealth.org:3030',
      portalUrl: 'http://localhost:3002',
      webrtcUrl: 'http://localhost:3003',
      // getPublishedConfig will be served by the revamp backend; it is not deployed there yet. Until it is,
      // the server answers 404, which the app treats as an answer: it runs on its built-in config.
      configUrl: 'https://erevamp.intelehealth.org:3004',
      serverUrl: 'https://erevamp.intelehealth.org',
      socketUrl: 'https://erevamp.intelehealth.org:3004',
    },
    // Shared eRevamp staging auth-gateway (EZ-1097 login integration testing).
    // portal/webrtc/config still placeholders — replace when those are confirmed.
    preview: {
      authGatewayUrl: 'https://erevamp.intelehealth.org:3030',
      portalUrl: 'https://staging-portal.nepal.example.org',
      webrtcUrl: 'https://staging-webrtc.nepal.example.org',
      configUrl: 'https://staging-config.nepal.example.org',
      serverUrl: 'https://erevamp.intelehealth.org',
      socketUrl: 'https://erevamp.intelehealth.org:3004',
    },
    // Placeholder hosts — replace with the real Nepal production endpoints.
    production: {
      authGatewayUrl: 'https://auth.nepal.example.org',
      portalUrl: 'https://portal.nepal.example.org',
      webrtcUrl: 'https://webrtc.nepal.example.org',
      configUrl: 'https://config.nepal.example.org',
      serverUrl: 'https://nepalezazi.intelehealth.org',
      socketUrl: 'https://nepalezazi.intelehealth.org:3004',
    },
  },
};
