import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkHelpTour,
  checkLogoFile,
  contrastWithWhite,
  isDefaultImage,
  themeImageUrl,
  toThemeSettings,
} from '../../utils/theme-config';

vi.mock('../../config/env', () => ({
  env: { CONFIG_URL: 'http://localhost:4004/' },
}));

function file(type: string, size = 10) {
  return new File([new Uint8Array(size)], 'logo', { type });
}

/* jsdom never loads images: stand in for the browser's measurement. */
function stubImageSize(
  width: number,
  height: number,
  { fails = false }: { fails?: boolean } = {}
) {
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: () => 'blob:logo',
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = width;
      naturalHeight = height;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_url: string) {
        queueMicrotask(() => (fails ? this.onerror : this.onload)?.());
      }
    }
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('toThemeSettings', () => {
  it("reads the screen's keys; a missing key is empty and the help tour stays text", () => {
    expect(
      toThemeSettings([
        { key: 'appName', value: 'Ezazi' },
        { key: 'logo', value: 'assets/images/default-logo.png' },
        { key: 'primaryColor', value: '#2E1E91' },
        { key: 'helpTourConfig', value: '[{"title":"Welcome"}]' },
        { key: 'imagesWithText', value: [] },
      ])
    ).toEqual({
      appName: 'Ezazi',
      logo: 'assets/images/default-logo.png',
      thumbnailLogo: '',
      primaryColor: '#2E1E91',
      secondaryColor: '',
      helpTourConfig: '[{"title":"Welcome"}]',
    });
  });

  it('gives a stored JSON value as its text, and a null as empty', () => {
    expect(
      toThemeSettings([
        { key: 'helpTourConfig', value: [{ title: 'Welcome' }] },
        { key: 'appName', value: null },
      ])
    ).toMatchObject({ helpTourConfig: '[{"title":"Welcome"}]', appName: '' });
  });
});

describe('contrastWithWhite', () => {
  it("gives the design's ratios", () => {
    expect(contrastWithWhite('#2E1E91').toFixed(1)).toBe('12.3');
    expect(contrastWithWhite('#5B47D6').toFixed(1)).toBe('6.3');
    expect(contrastWithWhite('#FFFFFF').toFixed(1)).toBe('1.0');
  });
});

describe('checkHelpTour', () => {
  it('accepts a JSON array', () => {
    expect(checkHelpTour('[{"title":"Help"}]')).toEqual({
      valid: true,
      value: [{ title: 'Help' }],
    });
  });

  it('refuses broken JSON and JSON that is not an array', () => {
    expect(checkHelpTour('[{').valid).toBe(false);
    expect(checkHelpTour('{"title":"Help"}')).toEqual({
      valid: false,
      message: 'The help tour must be a JSON array',
    });
  });
});

describe('images', () => {
  it('builds the URL from the configuration service', () => {
    expect(themeImageUrl('assets/images/logo-1.png')).toBe(
      'http://localhost:4004/assets/images/logo-1.png'
    );
    expect(themeImageUrl('')).toBe('');
  });

  it("tells the seeded images from uploads by their 'default' name", () => {
    expect(isDefaultImage('assets/images/default-logo.png')).toBe(true);
    expect(isDefaultImage('assets/images/logo-1733.png')).toBe(false);
    expect(isDefaultImage('default-logo.png')).toBe(true);
    expect(isDefaultImage('assets/default/logo.png')).toBe(false);
  });
});

describe('checkLogoFile', () => {
  it('refuses other types and files over 1 MB', async () => {
    expect(await checkLogoFile(file('image/webp'))).toBe(
      'Choose a PNG, JPG or SVG image.'
    );
    expect(await checkLogoFile(file('image/png', 1024 * 1024 + 1))).toBe(
      'The image must be 1 MB or smaller.'
    );
  });

  it('refuses a PNG or JPG smaller than 240 × 60 px', async () => {
    stubImageSize(200, 60);
    expect(await checkLogoFile(file('image/jpeg'))).toBe(
      'The image must be at least 240 × 60 px (this one is 200 × 60 px).'
    );
  });

  it('refuses an image the browser cannot read', async () => {
    stubImageSize(0, 0, { fails: true });
    expect(await checkLogoFile(file('image/png'))).toBe(
      "The image couldn't be read."
    );
  });

  it('accepts a large enough PNG, and any SVG', async () => {
    stubImageSize(512, 512);
    expect(await checkLogoFile(file('image/png'))).toBeNull();
    expect(await checkLogoFile(file('image/svg+xml'))).toBeNull();
  });
});
