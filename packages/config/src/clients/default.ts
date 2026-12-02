import type { ClientProfile } from '../client-config.types';

/** India: the eZAZI client, and the fallback when no client id is set. */
export const DEFAULT_CLIENT: ClientProfile = {
  id: 'default',
  countryCode: 'IN',
  countryName: 'India',
  calendar: 'AD',
  locale: 'en',
  postalCodeLength: 6,
  phone: {
    dialCode: '+91',
    flag: '🇮🇳',
    numberLength: 10,
  },
  theme: {
    primary: '#2E1E91',
    primaryDark: '#241871',
    secondary: '#FD8C3E',
    // Figma "Main CTA" fill (Next, Record Now, End First Stage): left to right.
    ctaGradient: { start: '#2E1E91', end: '#3922CF' },
  },
  branding: {
    showPoweredByLogo: true,
  },
};
