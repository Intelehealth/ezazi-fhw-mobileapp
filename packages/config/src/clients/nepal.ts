import type { ClientProfile } from '../client-config.types';

/** Nepal: the eLCG client. */
export const NEPAL_CLIENT: ClientProfile = {
  id: 'nepal',
  countryCode: 'NP',
  countryName: 'Nepal',
  calendar: 'BS',
  locale: 'en',
  postalCodeLength: 5,
  phone: {
    dialCode: '+977',
    flag: '🇳🇵',
    numberLength: 10,
  },
  theme: {
    primary: '#1F6F78',
    primaryDark: '#15565D',
    secondary: '#FD8C3E',
  },
  branding: {
    showPoweredByLogo: false,
  },
};
