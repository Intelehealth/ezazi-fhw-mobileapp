import { env } from '../config/env';
import type {
  ThemeConfigItem,
  ThemeSettings,
} from '../types/admin-config.types';

/** A colour the configuration service accepts: `#RRGGBB`. */
export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** The design's limit for the application name. */
export const APP_NAME_MAX_LENGTH = 30;

/** WCAG AA for normal text. */
export const AA_CONTRAST = 4.5;

/** The design's logo rules: PNG, JPG or SVG, at most 1 MB, at least 240 × 60 px. */
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];
export const LOGO_MAX_BYTES = 1024 * 1024;
export const LOGO_MIN_WIDTH = 240;
export const LOGO_MIN_HEIGHT = 60;

/** The service's seeded images are named `default-….png`; uploads never are. */
export function isDefaultImage(path: string): boolean {
  return path.slice(path.lastIndexOf('/') + 1).includes('default');
}

/** An image path as the service stores it, as a URL the browser can load. */
export function themeImageUrl(path: string): string {
  if (!path || /^https?:\/\//.test(path)) return path;
  return `${env.CONFIG_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  return value === undefined || value === null ? '' : JSON.stringify(value);
}

/** The White Labelling screen's keys out of GET /api/themeConfig/all; a missing key is ''. */
export function toThemeSettings(items: ThemeConfigItem[]): ThemeSettings {
  const value = (key: keyof ThemeSettings) =>
    asText(items.find(item => item.key === key)?.value);
  return {
    appName: value('appName'),
    logo: value('logo'),
    thumbnailLogo: value('thumbnailLogo'),
    primaryColor: value('primaryColor'),
    secondaryColor: value('secondaryColor'),
    helpTourConfig: value('helpTourConfig'),
  };
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** The WCAG contrast ratio of white text on `hex` (`#RRGGBB`), e.g. 12.3 for #2E1E91. */
export function contrastWithWhite(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const luminance =
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255);
  return 1.05 / (luminance + 0.05);
}

/** The help tour text, checked as IH checks it: JSON, and an array. */
export type HelpTourCheck =
  { valid: true; value: unknown[] } | { valid: false; message: string };

export function checkHelpTour(text: string): HelpTourCheck {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { valid: false, message: (error as Error).message };
  }
  return Array.isArray(value)
    ? { valid: true, value }
    : { valid: false, message: 'The help tour must be a JSON array' };
}

/** An image's pixel size, or null when the browser cannot read it. */
export function readImageSize(
  file: File
): Promise<{ width: number; height: number } | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

/**
 * Checks a logo against the design's rules before it is uploaded. Returns
 * what is wrong, or null. An SVG scales, so only PNG and JPG are measured.
 */
export async function checkLogoFile(file: File): Promise<string | null> {
  if (!LOGO_TYPES.includes(file.type)) {
    return 'Choose a PNG, JPG or SVG image.';
  }
  if (file.size > LOGO_MAX_BYTES) {
    return 'The image must be 1 MB or smaller.';
  }
  if (file.type === 'image/svg+xml') return null;
  const size = await readImageSize(file);
  if (!size) return "The image couldn't be read.";
  if (size.width < LOGO_MIN_WIDTH || size.height < LOGO_MIN_HEIGHT) {
    return `The image must be at least ${LOGO_MIN_WIDTH} × ${LOGO_MIN_HEIGHT} px (this one is ${size.width} × ${size.height} px).`;
  }
  return null;
}
