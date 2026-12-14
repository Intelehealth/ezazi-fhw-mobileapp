import { createContext, useContext } from 'react';

/**
 * Which look the capture controls draw. `default` is the original look; `labour` is the Stage 1 / 2 capture screen's
 * Figma sizes on the tablet ("Record 8 / 14 / 24": 80 fields, 18 captions and text, 1.333 border, 40 stepper glyph;
 * colours stay the default's, 2026-12-11); `delivery` is the Stage 3 form's Figma look (taller fields, 18 text, indigo
 * chips, Solar icons). A screen opts in by wrapping its content in the provider, so the shared controls change nowhere else.
 */
export type ControlSkin = 'default' | 'labour' | 'delivery';

const ControlSkinContext = createContext<ControlSkin>('default');

export const ControlSkinProvider = ControlSkinContext.Provider;

export function useControlSkin(): ControlSkin {
  return useContext(ControlSkinContext);
}
