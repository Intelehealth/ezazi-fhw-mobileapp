import { DEFAULT_CLIENT_CONFIG } from '../default';

describe('DEFAULT_CLIENT_CONFIG', () => {

  // ── Identity ─────────────────────────────────────────────────────────────

  describe('identity', () => {
    it('has id "default"', () => {
      expect(DEFAULT_CLIENT_CONFIG.id).toBe('default');
    });

    it('targets India (countryCode IN)', () => {
      expect(DEFAULT_CLIENT_CONFIG.countryCode).toBe('IN');
    });

    it('uses AD (Gregorian) calendar', () => {
      expect(DEFAULT_CLIENT_CONFIG.calendar).toBe('AD');
    });

    it('uses English locale', () => {
      expect(DEFAULT_CLIENT_CONFIG.locale).toBe('en');
    });
  });

  // ── Address ──────────────────────────────────────────────────────────────

  describe('address', () => {
    it('country name is India', () => {
      expect(DEFAULT_CLIENT_CONFIG.countryName).toBe('India');
    });

    it('postal code length is 6 digits', () => {
      expect(DEFAULT_CLIENT_CONFIG.postalCodeLength).toBe(6);
    });

    it('postal code length is a positive integer', () => {
      expect(DEFAULT_CLIENT_CONFIG.postalCodeLength).toBeGreaterThan(0);
      expect(Number.isInteger(DEFAULT_CLIENT_CONFIG.postalCodeLength)).toBe(true);
    });

    // Guards the paste that would otherwise go unnoticed: countryCode is two
    // characters and sits one line above, so 'IN' lands here too easily.
    it('country name is a name, not an ISO code', () => {
      expect(DEFAULT_CLIENT_CONFIG.countryName.trim()).not.toBe('');
      expect(DEFAULT_CLIENT_CONFIG.countryName.length).toBeGreaterThan(2);
    });
  });

  // ── Phone ────────────────────────────────────────────────────────────────

  describe('phone', () => {
    it('dial code is +91', () => {
      expect(DEFAULT_CLIENT_CONFIG.phone.dialCode).toBe('+91');
    });

    it('dial code starts with +', () => {
      expect(DEFAULT_CLIENT_CONFIG.phone.dialCode).toMatch(/^\+/);
    });

    it('flag is Indian flag emoji', () => {
      expect(DEFAULT_CLIENT_CONFIG.phone.flag).toBe('🇮🇳');
    });

    it('national number length is 10 digits', () => {
      expect(DEFAULT_CLIENT_CONFIG.phone.numberLength).toBe(10);
    });

    it('number length is a positive integer', () => {
      expect(DEFAULT_CLIENT_CONFIG.phone.numberLength).toBeGreaterThan(0);
      expect(Number.isInteger(DEFAULT_CLIENT_CONFIG.phone.numberLength)).toBe(true);
    });
  });

  // ── Theme ─────────────────────────────────────────────────────────────────

  describe('theme', () => {
    const HEX = /^#[0-9A-Fa-f]{6}$/;

    it('primary color is a valid 6-digit hex', () => {
      expect(DEFAULT_CLIENT_CONFIG.theme.primary).toMatch(HEX);
    });

    it('primaryDark color is a valid 6-digit hex', () => {
      expect(DEFAULT_CLIENT_CONFIG.theme.primaryDark).toMatch(HEX);
    });

    it('secondary color is a valid 6-digit hex', () => {
      expect(DEFAULT_CLIENT_CONFIG.theme.secondary).toMatch(HEX);
    });

    it('primary color is the eZAZI purple', () => {
      expect(DEFAULT_CLIENT_CONFIG.theme.primary).toBe('#2E1E91');
    });

    it('call-to-action gradient is Figma "Main CTA", left to right', () => {
      expect(DEFAULT_CLIENT_CONFIG.theme.ctaGradient).toEqual({ start: '#2E1E91', end: '#3922CF' });
    });

    it('primaryDark is darker than primary (lower numeric value)', () => {
      const primary = parseInt(DEFAULT_CLIENT_CONFIG.theme.primary.slice(1), 16);
      const dark    = parseInt(DEFAULT_CLIENT_CONFIG.theme.primaryDark.slice(1), 16);
      expect(dark).toBeLessThan(primary);
    });
  });

  // ── Assets ────────────────────────────────────────────────────────────────

  describe('assets', () => {
    it('logo asset is defined', () => {
      expect(DEFAULT_CLIENT_CONFIG.assets.logo).toBeDefined();
    });

    it('splashLogo asset is defined (used on app launcher screen)', () => {
      expect(DEFAULT_CLIENT_CONFIG.assets.splashLogo).toBeDefined();
    });

    it('loginIcon asset is defined', () => {
      expect(DEFAULT_CLIENT_CONFIG.assets.loginIcon).toBeDefined();
    });

    it('logoSize config is defined', () => {
      expect(DEFAULT_CLIENT_CONFIG.assets.logoSize).toBeDefined();
    });

    describe('logoSize — splash', () => {
      const splash = () => DEFAULT_CLIENT_CONFIG.assets.logoSize!.splash;

      it('phone dimensions are positive', () => {
        expect(splash().phone.width).toBeGreaterThan(0);
        expect(splash().phone.height).toBeGreaterThan(0);
      });

      it('tablet dimensions are positive', () => {
        expect(splash().tablet.width).toBeGreaterThan(0);
        expect(splash().tablet.height).toBeGreaterThan(0);
      });

      it('tablet size is larger than phone size', () => {
        expect(splash().tablet.width).toBeGreaterThan(splash().phone.width);
        expect(splash().tablet.height).toBeGreaterThan(splash().phone.height);
      });
    });

    describe('logoSize — login', () => {
      const login = () => DEFAULT_CLIENT_CONFIG.assets.logoSize!.login;

      it('phone dimensions are positive', () => {
        expect(login().phone.width).toBeGreaterThan(0);
        expect(login().phone.height).toBeGreaterThan(0);
      });

      it('tablet dimensions are positive', () => {
        expect(login().tablet.width).toBeGreaterThan(0);
        expect(login().tablet.height).toBeGreaterThan(0);
      });

      it('tablet size is larger than phone size', () => {
        expect(login().tablet.width).toBeGreaterThan(login().phone.width);
        expect(login().tablet.height).toBeGreaterThan(login().phone.height);
      });

      it('phone marginTop is non-negative when defined', () => {
        const mt = login().phone.marginTop;
        if (mt !== undefined) expect(mt).toBeGreaterThanOrEqual(0);
      });

      it('phone gapBelowIcon is non-negative when defined', () => {
        const gap = login().phone.gapBelowIcon;
        if (gap !== undefined) expect(gap).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // ── Branding ─────────────────────────────────────────────────────────────

  describe('branding', () => {
    it('shows the powered-by logo on the splash screen', () => {
      expect(DEFAULT_CLIENT_CONFIG.branding.showPoweredByLogo).toBe(true);
    });
  });

  // ── Servers ───────────────────────────────────────────────────────────────

  describe('servers', () => {
    const URL_PATTERN = /^https?:\/\/.+/;
    const ENVS = ['development', 'preview', 'production'] as const;
    const URL_KEYS = ['authGatewayUrl', 'portalUrl', 'webrtcUrl', 'configUrl', 'serverUrl', 'socketUrl'] as const;

    it('all three environment tiers are present', () => {
      ENVS.forEach(env => {
        expect(DEFAULT_CLIENT_CONFIG.servers[env]).toBeDefined();
      });
    });

    it('every environment has all six URL keys', () => {
      ENVS.forEach(env => {
        URL_KEYS.forEach(key => {
          expect(DEFAULT_CLIENT_CONFIG.servers[env][key]).toBeDefined();
        });
      });
    });

    it('every URL follows the http(s)://... pattern', () => {
      ENVS.forEach(env => {
        URL_KEYS.forEach(key => {
          expect(DEFAULT_CLIENT_CONFIG.servers[env][key]).toMatch(URL_PATTERN);
        });
      });
    });

    it('development authGatewayUrl points to the shared eRevamp staging gateway', () => {
      expect(DEFAULT_CLIENT_CONFIG.servers.development.authGatewayUrl)
        .toBe('https://erevamp.intelehealth.org:3030');
    });

    it('serverUrl points at the revamp backend, not the legacy host', () => {
      // Confirmed against the request that produced our archive. The legacy's
      // endpoint.properties says testezazi here; that is the Java app's
      // backend, not ours. Typed wrong, every sync call reaches another
      // deployment's data and nothing else here would catch it.
      expect(DEFAULT_CLIENT_CONFIG.servers.development.serverUrl)
        .toBe('https://erevamp.intelehealth.org');
      expect(DEFAULT_CLIENT_CONFIG.servers.preview.serverUrl)
        .toBe('https://erevamp.intelehealth.org');
    });

    it('serverUrl carries no port and no trailing slash', () => {
      // Paths are appended directly, so a trailing slash doubles the separator,
      // and the port is the auth gateway's alone — the sync routes are on 443.
      Object.values(DEFAULT_CLIENT_CONFIG.servers).forEach(({ serverUrl }) => {
        expect(serverUrl).not.toMatch(/:\d+$/);
        expect(serverUrl).not.toMatch(/\/$/);
      });
    });

    // The legacy builds the socket / user-settings address as {serverUrl}:3004 (klivekit Constants.java).
    it("socketUrl is this tier's server on port 3004, as the legacy builds it", () => {
      Object.values(DEFAULT_CLIENT_CONFIG.servers).forEach(({ serverUrl, socketUrl }) => {
        expect(socketUrl).toBe(`${serverUrl}:3004`);
      });
    });

    it('development portal/webrtc URLs point to localhost', () => {
      (['portalUrl', 'webrtcUrl'] as const).forEach(key => {
        expect(DEFAULT_CLIENT_CONFIG.servers.development[key]).toMatch(/^http:\/\/localhost/);
      });
    });

    // A phone cannot reach localhost: a fresh install would stop at Splash's config Retry.
    it('development configUrl points to the revamp backend, reachable from a real phone', () => {
      expect(DEFAULT_CLIENT_CONFIG.servers.development.configUrl).toBe('https://erevamp.intelehealth.org:3004');
    });

    it('preview and production URLs use HTTPS', () => {
      (['preview', 'production'] as const).forEach(env => {
        URL_KEYS.forEach(key => {
          expect(DEFAULT_CLIENT_CONFIG.servers[env][key]).toMatch(/^https:/);
        });
      });
    });
  });

});
