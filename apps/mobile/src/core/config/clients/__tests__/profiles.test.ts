import { DEFAULT_CLIENT, NEPAL_CLIENT } from '@ezazi/config';
import { DEFAULT_CLIENT_CONFIG } from '../default';
import { NEPAL_CLIENT_CONFIG } from '../nepal';

/**
 * Pins every field of both client profiles, so moving the shared values into `@ezazi/config` (or any
 * later refactor) cannot change what the app runs on. A change here must be deliberate.
 */
describe('client profiles: every field, exactly', () => {
  it('India (default)', () => {
    expect(DEFAULT_CLIENT_CONFIG).toEqual({
      id: 'default',
      displayName: 'Ezazi',
      countryCode: 'IN',
      countryName: 'India',
      postalCodeLength: 6,
      calendar: 'AD',
      locale: 'en',
      phone: { dialCode: '+91', flag: '🇮🇳', numberLength: 10 },
      theme: {
        primary: '#2E1E91',
        primaryDark: '#241871',
        secondary: '#FD8C3E',
        ctaGradient: { start: '#2E1E91', end: '#3922CF' },
      },
      assets: {
        logo: require('../../../../../assets/clients/default/logo.png'),
        splashLogo: require('../../../../../assets/clients/default/logo_on_dark.png'),
        loginIcon: require('../../../../../assets/clients/default/login_icon.png'),
        setupLogo: require('../../../../../assets/clients/default/setup_logo.png'),
        forgotPasswordShield: require('../../../../../assets/clients/default/forgot_password_shield.png'),
        logoSize: {
          splash: { phone: { width: 150, height: 150 }, tablet: { width: 280, height: 280 } },
          login: {
            phone: { width: 56, height: 78, marginTop: 60, gapBelowIcon: 32 },
            tablet: { width: 100, height: 140, marginTop: 80, gapBelowIcon: 40 },
          },
        },
      },
      servers: {
        development: {
          authGatewayUrl: 'https://erevamp.intelehealth.org:3030',
          portalUrl: 'http://localhost:3002',
          webrtcUrl: 'http://localhost:3003',
          configUrl: 'https://erevamp.intelehealth.org:3004',
          serverUrl: 'https://erevamp.intelehealth.org',
          socketUrl: 'https://erevamp.intelehealth.org:3004',
        },
        preview: {
          authGatewayUrl: 'https://staging-auth.ezazi.example.org',
          portalUrl: 'https://staging-portal.ezazi.example.org',
          webrtcUrl: 'https://staging-webrtc.ezazi.example.org',
          configUrl: 'https://staging-config.ezazi.example.org',
          serverUrl: 'https://erevamp.intelehealth.org',
          socketUrl: 'https://erevamp.intelehealth.org:3004',
        },
        production: {
          authGatewayUrl: 'https://auth.ezazi.example.org',
          portalUrl: 'https://portal.ezazi.example.org',
          webrtcUrl: 'https://webrtc.ezazi.example.org',
          configUrl: 'https://config.ezazi.example.org',
          serverUrl: 'https://ezazi.intelehealth.org',
          socketUrl: 'https://ezazi.intelehealth.org:3004',
        },
      },
      branding: { showPoweredByLogo: true },
    });
  });

  it('Nepal', () => {
    expect(NEPAL_CLIENT_CONFIG).toEqual({
      id: 'nepal',
      displayName: 'eLCG Nepal',
      countryCode: 'NP',
      countryName: 'Nepal',
      postalCodeLength: 5,
      calendar: 'BS',
      locale: 'en',
      phone: { dialCode: '+977', flag: '🇳🇵', numberLength: 10 },
      theme: { primary: '#1F6F78', primaryDark: '#15565D', secondary: '#FD8C3E' },
      assets: {
        logo: require('../../../../../assets/clients/nepal/logo.png'),
        forgotPasswordShield: require('../../../../../assets/clients/default/forgot_password_shield.png'),
        logoSize: {
          splash: { phone: { width: 240, height: 200 }, tablet: { width: 280, height: 250 } },
          login: { phone: { width: 300, height: 280 }, tablet: { width: 340, height: 340 } },
        },
      },
      servers: {
        development: {
          authGatewayUrl: 'https://erevamp.intelehealth.org:3030',
          portalUrl: 'http://localhost:3002',
          webrtcUrl: 'http://localhost:3003',
          configUrl: 'https://erevamp.intelehealth.org:3004',
          serverUrl: 'https://erevamp.intelehealth.org',
          socketUrl: 'https://erevamp.intelehealth.org:3004',
        },
        preview: {
          authGatewayUrl: 'https://erevamp.intelehealth.org:3030',
          portalUrl: 'https://staging-portal.nepal.example.org',
          webrtcUrl: 'https://staging-webrtc.nepal.example.org',
          configUrl: 'https://staging-config.nepal.example.org',
          serverUrl: 'https://erevamp.intelehealth.org',
          socketUrl: 'https://erevamp.intelehealth.org:3004',
        },
        production: {
          authGatewayUrl: 'https://auth.nepal.example.org',
          portalUrl: 'https://portal.nepal.example.org',
          webrtcUrl: 'https://webrtc.nepal.example.org',
          configUrl: 'https://config.nepal.example.org',
          serverUrl: 'https://nepalezazi.intelehealth.org',
          socketUrl: 'https://nepalezazi.intelehealth.org:3004',
        },
      },
      branding: { showPoweredByLogo: false },
    });
  });
});

describe('client profiles: shared facts come from @ezazi/config, the one source both apps use', () => {
  it.each([
    [DEFAULT_CLIENT_CONFIG, DEFAULT_CLIENT],
    [NEPAL_CLIENT_CONFIG, NEPAL_CLIENT],
  ])('%#: every shared field is the package value', (app, shared) => {
    for (const key of Object.keys(shared) as (keyof typeof shared)[]) {
      expect(app[key]).toBe(shared[key]);
    }
  });
});
