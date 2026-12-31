import { Platform } from 'react-native';
import { colors } from '@/core/config/theme';

// The shadow under the stat cards and the observations banner.
// Close to the Figma shadow: y 4, blur 16, #1B163A at 6%.
export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: colors.successTextDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  default: { elevation: 3 },
});
