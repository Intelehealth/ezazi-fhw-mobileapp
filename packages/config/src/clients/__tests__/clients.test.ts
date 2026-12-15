import { describe, expect, it } from 'vitest';
import { DEFAULT_CLIENT, NEPAL_CLIENT, buildClientRegistry, type ClientBrandConfig, type ClientProfile } from '../../index';

const PROFILES: readonly ClientProfile[] = [DEFAULT_CLIENT, NEPAL_CLIENT];
const HEX = /^#[0-9A-F]{6}$/i;

describe('shared client profiles', () => {
  it('have unique ids, the keys both apps select a client by', () => {
    expect(PROFILES.map((profile) => profile.id)).toEqual(['default', 'nepal']);
  });

  it('carry only the shared facts: no display name, images or server URLs (each app adds its own)', () => {
    for (const profile of PROFILES) {
      expect(Object.keys(profile).sort()).toEqual(
        ['branding', 'calendar', 'countryCode', 'countryName', 'id', 'locale', 'phone', 'postalCodeLength', 'theme'].sort(),
      );
    }
  });

  it.each(PROFILES)('$id: country, calendar and language are well formed', (profile) => {
    expect(profile.countryCode).toMatch(/^[A-Z]{2}$/);
    // A name, not the ISO code pasted one line up.
    expect(profile.countryName.length).toBeGreaterThan(2);
    expect(['AD', 'BS']).toContain(profile.calendar);
    expect(profile.locale).toMatch(/^[a-z]{2}(-[A-Z]{2})?$/);
  });

  it.each(PROFILES)('$id: phone and postal code are well formed', (profile) => {
    expect(profile.phone.dialCode).toMatch(/^\+\d{1,4}$/);
    expect(Number.isInteger(profile.phone.numberLength) && profile.phone.numberLength > 0).toBe(true);
    expect(profile.phone.flag.length).toBeGreaterThan(0);
    expect(Number.isInteger(profile.postalCodeLength) && profile.postalCodeLength > 0).toBe(true);
  });

  it.each(PROFILES)('$id: brand colours are hex colours', (profile) => {
    const { primary, primaryDark, secondary, ctaGradient } = profile.theme;
    for (const colour of [primary, primaryDark, secondary, ctaGradient?.start, ctaGradient?.end].filter(Boolean)) {
      expect(colour).toMatch(HEX);
    }
  });

  it('keep each country its own values', () => {
    expect(DEFAULT_CLIENT).toMatchObject({ countryCode: 'IN', countryName: 'India', calendar: 'AD', postalCodeLength: 6 });
    expect(DEFAULT_CLIENT.phone).toMatchObject({ dialCode: '+91', numberLength: 10 });
    expect(NEPAL_CLIENT).toMatchObject({ countryCode: 'NP', countryName: 'Nepal', calendar: 'BS', postalCodeLength: 5 });
    expect(NEPAL_CLIENT.phone).toMatchObject({ dialCode: '+977', numberLength: 10 });
  });

  it('make a full app config with only the app parts added, which buildClientRegistry accepts', () => {
    const web: ClientBrandConfig<string> = {
      ...NEPAL_CLIENT,
      displayName: 'eLCG Nepal',
      assets: { logo: 'nepal.png' },
      servers: {
        development: { authGatewayUrl: 'a', portalUrl: 'p', webrtcUrl: 'w', configUrl: 'c' },
        preview: { authGatewayUrl: 'a', portalUrl: 'p', webrtcUrl: 'w', configUrl: 'c' },
        production: { authGatewayUrl: 'a', portalUrl: 'p', webrtcUrl: 'w', configUrl: 'c' },
      },
    };
    expect(buildClientRegistry([web]).nepal).toBe(web);
    expect(web.postalCodeLength).toBe(5);
  });
});
