import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface RxIconProps {
  size?: number;
  color?: string;
}

/**
 * Timeline bottom action bar — "Rx". Figma export: Icon.svg (provided
 * 2026-10-05). Stroke-based (not filled), so it doesn't fit AppIcon's
 * single fill+d slot — kept as its own component like NetworkErrorIcon.
 * Native 34×34 viewBox.
 */
export const RxIcon: React.FC<RxIconProps> = ({ size = 34, color = '#2E1E91' }) => (
  <Svg width={size} height={size} viewBox="0 0 34 34" fill="none">
    <Path
      d="M9.9165 28.3333V8.5H15.0165C16.2188 8.5 17.3719 8.97762 18.2221 9.82778C19.0722 10.6779 19.5498 11.831 19.5498 13.0333C19.5498 14.2356 19.0722 15.3887 18.2221 16.2389C17.3719 17.089 16.2188 17.5667 15.0165 17.5667H9.9165"
      stroke={color}
      strokeWidth={2.83333}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M15.0171 17.5654L25.5004 28.3321"
      stroke={color}
      strokeWidth={2.83333}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M25.5 18.4167L17 28.3334"
      stroke={color}
      strokeWidth={2.83333}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

interface SosAlertIconProps {
  size?: number;
  color?: string;
}

/**
 * Timeline bottom action bar — "SOS" warning triangle. Figma export:
 * "Outline/Essentional, UI/Vector.svg" from Ezazi design.zip (provided
 * 2026-10-05). Native 31×28 viewBox, kept as-is rather than forced into
 * AppIcon's 24×24 slot to avoid distorting the triangle's proportions.
 */
export const SosAlertIcon: React.FC<SosAlertIconProps> = ({ size = 28, color = '#FFFFFF' }) => (
  <Svg width={(size * 31) / 28} height={size} viewBox="0 0 31 28" fill="none">
    <Path
      d="M15.2291 7.08333C15.8159 7.08333 16.2916 7.55903 16.2916 8.14583V15.2292C16.2916 15.816 15.8159 16.2917 15.2291 16.2917C14.6423 16.2917 14.1666 15.816 14.1666 15.2292V8.14583C14.1666 7.55903 14.6423 7.08333 15.2291 7.08333Z"
      fill={color}
    />
    <Path
      d="M15.2291 20.8958C16.0115 20.8958 16.6458 20.2616 16.6458 19.4792C16.6458 18.6968 16.0115 18.0625 15.2291 18.0625C14.4467 18.0625 13.8125 18.6968 13.8125 19.4792C13.8125 20.2616 14.4467 20.8958 15.2291 20.8958Z"
      fill={color}
    />
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M9.97957 3.15411C11.4981 1.22531 13.1067 0 15.2291 0C17.3515 0 18.9602 1.22531 20.4787 3.15411C21.9721 5.05104 23.5548 7.85715 25.5797 11.4474L26.1967 12.5413C27.8706 15.5092 29.1927 17.8532 29.8872 19.7347C30.5968 21.6574 30.7654 23.4032 29.6919 24.9432C28.6501 26.4375 26.9119 27.0489 24.7196 27.3375C22.5357 27.625 19.5988 27.625 15.831 27.625H14.6273C10.8595 27.625 7.92255 27.625 5.73866 27.3375C3.54635 27.0489 1.80818 26.4375 0.766402 24.9432C-0.307163 23.4032 -0.138574 21.6574 0.571108 19.7347C1.26556 17.8532 2.58766 15.5092 4.26159 12.5413L4.87845 11.4476C6.90342 7.85725 8.4861 5.05108 9.97957 3.15411ZM11.6492 4.46861C10.2694 6.22126 8.76498 8.88232 6.67951 12.5799L6.16433 13.4933C4.42718 16.5734 3.19271 18.7689 2.56465 20.4705C1.94466 22.1503 2.03062 23.0408 2.5096 23.7279C3.02036 24.4605 3.97903 24.9626 6.016 25.2307C8.04465 25.4978 10.8412 25.5 14.7139 25.5H15.7443C19.6171 25.5 22.4136 25.4978 24.4423 25.2307C26.4792 24.9626 27.4379 24.4605 27.9487 23.7279C28.4277 23.0408 28.5136 22.1503 27.8936 20.4705C27.2656 18.7689 26.0311 16.5734 24.2939 13.4933L23.7788 12.5799C21.6933 8.88232 20.1889 6.22126 18.8091 4.46861C17.442 2.73226 16.3803 2.125 15.2291 2.125C14.078 2.125 13.0162 2.73226 11.6492 4.46861Z"
      fill={color}
    />
  </Svg>
);

/**
 * Central SVG registry — the RN equivalent of Android's drawable/*.xml.
 * Every icon/wave path lives here ONCE; screens must not declare path strings.
 */

// ─── Icons (24×24 viewBox) ────────────────────────────────────────────────────

export const iconPaths = {
  // ic_arrow_next.xml — right arrow with horizontal bar
  arrowNext: 'M12,4l-1.41,1.41L16.17,11H4v2h12.17l-5.58,5.59L12,20l8,-8z',

  // Back arrow (←)
  arrowLeft: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',

  // Visibility on — eye open
  eyeOpen:
    'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',

  // Visibility off — eye closed
  eyeOff:
    'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7z' +
    'M2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27z' +
    'M7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z',

  // Dropdown chevron (▾)
  chevronDown: 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',

  // Thin back chevron (‹) — Forgot Password header's outlined back button (Figma)
  chevronLeft: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',

  // PLACEHOLDER — Material "search", no Figma export yet ("Minimalistic Magnifer").
  search:
    'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',

  // Card chevron (›) — chevronLeft mirrored. PLACEHOLDER until the Figma export.
  chevronRight: 'M8.59 7.41L10 6l6 6-6 6-1.41-1.41L13.17 12z',

  // Checkbox tick (✓)
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',

  // PLACEHOLDER — hand-authored, no Figma export provided yet (BrandAppBar).
  menu: 'M3 6h18v1.5H3V6zm0 5.25h18v1.5H3v-1.5zm0 5.25h18V18H3v-1.5z',

  // Filled heart — splash-screen divider accent
  heart:
    'M12,21.35l-1.45-1.32C5.4,15.36,2,12.28,2,8.5C2,5.42,4.42,3,7.5,3c1.74,0,3.41,0.81,4.5,2.09' +
    'C13.09,3.81,14.76,3,16.5,3C19.58,3,22,5.42,22,8.5c0,3.78-3.4,6.86-8.55,11.54L12,21.35z',

  // Location pin — Setup screen's location field.
  // Figma export: Ezazi Developer File / Text Input / Outline / Map & Location / Map Point.svg
  locationPin: {
    fillRule: 'evenodd',
    d: 'M3.25 10.1433C3.25 5.24427 7.15501 1.25 12 1.25C16.845 1.25 20.75 5.24427 20.75 10.1433C20.75 12.5084 20.076 15.0479 18.8844 17.2419C17.6944 19.4331 15.9556 21.3372 13.7805 22.3539C12.6506 22.882 11.3494 22.882 10.2195 22.3539C8.04437 21.3372 6.30562 19.4331 5.11556 17.2419C3.92403 15.0479 3.25 12.5084 3.25 10.1433ZM12 2.75C8.00843 2.75 4.75 6.04748 4.75 10.1433C4.75 12.2404 5.35263 14.5354 6.4337 16.526C7.51624 18.5192 9.04602 20.1496 10.8546 20.995C11.5821 21.335 12.4179 21.335 13.1454 20.995C14.954 20.1496 16.4838 18.5192 17.5663 16.526C18.6474 14.5354 19.25 12.2404 19.25 10.1433C19.25 6.04748 15.9916 2.75 12 2.75ZM12 7.75C10.7574 7.75 9.75 8.75736 9.75 10C9.75 11.2426 10.7574 12.25 12 12.25C13.2426 12.25 14.25 11.2426 14.25 10C14.25 8.75736 13.2426 7.75 12 7.75ZM8.25 10C8.25 7.92893 9.92893 6.25 12 6.25C14.0711 6.25 15.75 7.92893 15.75 10C15.75 12.0711 14.0711 13.75 12 13.75C9.92893 13.75 8.25 12.0711 8.25 10Z',
  },

  // Username field.
  // Figma export: Ezazi Developer File (3) / Outline / Users / User Rounded.svg (2 subpaths: head + shoulders)
  person: {
    fillRule: 'evenodd',
    d:
      'M12 1.25C9.37665 1.25 7.25 3.37665 7.25 6C7.25 8.62335 9.37665 10.75 12 10.75C14.6234 10.75 16.75 8.62335 16.75 6C16.75 3.37665 14.6234 1.25 12 1.25ZM8.75 6C8.75 4.20507 10.2051 2.75 12 2.75C13.7949 2.75 15.25 4.20507 15.25 6C15.25 7.79493 13.7949 9.25 12 9.25C10.2051 9.25 8.75 7.79493 8.75 6Z ' +
      'M12 12.25C9.96067 12.25 8.07752 12.7208 6.67815 13.5204C5.3 14.3079 4.25 15.5101 4.25 17C4.25 18.4899 5.3 19.6921 6.67815 20.4796C8.07752 21.2792 9.96067 21.75 12 21.75C14.0393 21.75 15.9225 21.2792 17.3219 20.4796C18.7 19.6921 19.75 18.4899 19.75 17C19.75 15.5101 18.7 14.3079 17.3219 13.5204C15.9225 12.7208 14.0393 12.25 12 12.25ZM5.75 17C5.75 16.2807 6.26701 15.483 7.42236 14.8228C8.55649 14.1747 10.1733 13.75 12 13.75C13.8267 13.75 15.4435 14.1747 16.5776 14.8228C17.733 15.483 18.25 16.2807 18.25 17C18.25 17.7193 17.733 18.517 16.5776 19.1772C15.4435 19.8253 13.8267 20.25 12 20.25C10.1733 20.25 8.55649 19.8253 7.42236 19.1772C6.26701 18.517 5.75 17.7193 5.75 17Z',
  },

  // Password field.
  // Figma export: Ezazi Developer File (2) / Outline / Security / Key Minimalistic.svg
  lock: {
    fillRule: 'evenodd',
    d: 'M8.67928 4.49258C11.6694 1.50247 16.5173 1.50247 19.5074 4.49258C22.4975 7.48269 22.4975 12.3306 19.5074 15.3207C17.5214 17.3068 14.716 17.9728 12.1823 17.3221C12.0324 17.2836 11.9181 17.3287 11.8623 17.3845L8.14989 21.0968C7.67087 21.5759 7.00007 21.8112 6.32678 21.7364L4.23819 21.5043C3.84626 21.4607 3.48082 21.2851 3.20197 21.0063L2.99376 20.798C2.71491 20.5192 2.53927 20.1537 2.49572 19.7618L2.26365 17.6732C2.18884 16.9999 2.42415 16.3291 2.90317 15.8501L6.61526 12.138C6.67127 12.082 6.7163 11.9672 6.67789 11.8177C6.02725 9.28401 6.69321 6.47865 8.67928 4.49258ZM18.4468 5.55324C16.0424 3.14892 12.1443 3.14892 9.73994 5.55324C8.14413 7.14906 7.60656 9.4033 8.13075 11.4446C8.28182 12.0329 8.15857 12.716 7.67592 13.1987L3.96383 16.9108C3.80702 17.0676 3.72999 17.2872 3.75448 17.5076L3.98655 19.5962C3.99248 19.6496 4.01642 19.6994 4.05442 19.7374L4.26263 19.9456C4.30063 19.9836 4.35043 20.0075 4.40384 20.0135L6.49243 20.2455C6.71284 20.27 6.93242 20.193 7.08923 20.0362L7.79638 19.329L6.58351 18.1294C6.28901 17.8382 6.2864 17.3633 6.57768 17.0688C6.86896 16.7743 7.34382 16.7717 7.63832 17.063L8.85705 18.2684L10.8016 16.3238C11.2845 15.8409 11.9675 15.7183 12.5554 15.8693C14.5967 16.3934 16.851 15.8559 18.4468 14.2601C20.8511 11.8557 20.8511 7.95756 18.4468 5.55324ZM12.0555 8.05546C13.1294 6.98151 14.8706 6.98151 15.9445 8.05546C17.0185 9.1294 17.0185 10.8706 15.9445 11.9445C14.8706 13.0185 13.1294 13.0185 12.0555 11.9445C10.9815 10.8706 10.9815 9.1294 12.0555 8.05546ZM14.8839 9.11612C14.3957 8.62796 13.6043 8.62796 13.1161 9.11612C12.628 9.60427 12.628 10.3957 13.1161 10.8839C13.6043 11.372 14.3957 11.372 14.8839 10.8839C15.372 10.3957 15.372 9.60427 14.8839 9.11612Z',
  },

  // Forgot-password header badge (shield + keyhole).
  // PLACEHOLDER — hand-authored, no Figma export provided yet. Swap the `d`
  // below for the real "Ezazi Developer File / Shield" SVG export once available;
  // nothing else about this icon (name, usage) needs to change.
  shieldLock: {
    fillRule: 'evenodd',
    d: 'M12 2.1L5 4.6V10.8C5 15.9 7.9 19.8 12 21.5C16.1 19.8 19 15.9 19 10.8V4.6L12 2.1Z M12 9.4a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2Z M11.1 12.5L10.3 16H13.7L12.9 12.5Z',
  },

  // Timeline screen's header "Close" (✕) button.
  // PLACEHOLDER — hand-authored, no Figma export provided yet.
  close: 'M6.4 4.98L4.98 6.4 10.59 12l-5.61 5.6 1.42 1.42L12 13.41l5.6 5.61 1.42-1.42L13.41 12l5.61-5.6-1.42-1.42L12 10.59z',

  // Timeline bottom action bar — "Chat".
  // PLACEHOLDER — hand-authored, no Figma export provided yet.
  chatBubble: {
    fillRule: 'evenodd',
    d: 'M4 4a2 2 0 00-2 2v10a2 2 0 002 2h3v3.5a.75.75 0 001.28.53L12.81 18H18a2 2 0 002-2V6a2 2 0 00-2-2H4zm0 2h14v10h-5.5a1 1 0 00-.68.27L9 18.65V17a1 1 0 00-1-1H4V6z',
  },

  // Timeline bottom action bar — "Video Call".
  // PLACEHOLDER — hand-authored, no Figma export provided yet.
  videoCamera: {
    fillRule: 'evenodd',
    d: 'M3 6a2 2 0 012-2h8a2 2 0 012 2v2.38l3.4-2.1A1 1 0 0120 7.1v9.8a1 1 0 01-1.6.82L15 15.62V18a2 2 0 01-2 2H5a2 2 0 01-2-2V6zm2 0v12h8V6H5zm12 7.98l2 1.24V7.78l-2 1.24v4.96z',
  },

  // Timeline header — "View LCG".
  // PLACEHOLDER — hand-authored, no Figma export provided yet.
  document: {
    fillRule: 'evenodd',
    d: 'M6 2a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8.83a2 2 0 00-.59-1.42l-4.82-4.82A2 2 0 0013.17 2H6zm0 2h7v5a1 1 0 001 1h5v10H6V4zm9 .41L18.59 8H15V4.41zM7 12h10v2H7v-2zm0 4h10v2H7v-2z',
  },

  // Timeline header — "Postpartum Report".
  // PLACEHOLDER — hand-authored, no Figma export provided yet.
  report: {
    fillRule: 'evenodd',
    d: 'M5 3a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2H5zm0 2h14v14H5V5zm2 9h2v3H7v-3zm4-4h2v7h-2V10zm4-3h2v10h-2V7z',
  },

  // ── Patient registration ───────────────────────────────────────────────────
  // All four PLACEHOLDER — hand-authored 24×24 filled outlines like locationPin
  // / person / lock; the Figma file (1:23095, 1:23129) could not be exported.

  // DATE OF BIRTH field — left slot.
  calendar: {
    fillRule: 'evenodd',
    d:
      'M6 4H18A3 3 0 0 1 21 7V19A3 3 0 0 1 18 22H6A3 3 0 0 1 3 19V7A3 3 0 0 1 6 4Z ' +
      'M6.5 5.5H17.5A2 2 0 0 1 19.5 7.5V18.5A2 2 0 0 1 17.5 20.5H6.5A2 2 0 0 1 4.5 18.5V7.5A2 2 0 0 1 6.5 5.5Z ' +
      'M4.5 9.25H19.5V10.75H4.5V9.25Z ' +
      'M7.25 1.75H8.75V4H7.25V1.75Z ' +
      'M15.25 1.75H16.75V4H15.25V1.75Z ' +
      'M7 15A1 1 0 1 0 9 15A1 1 0 1 0 7 15Z ' +
      'M11 15A1 1 0 1 0 13 15A1 1 0 1 0 11 15Z ' +
      'M15 15A1 1 0 1 0 17 15A1 1 0 1 0 15 15Z',
  },

  // Avatar camera badge, and the chooser's "Camera" row.
  camera: {
    fillRule: 'evenodd',
    d:
      'M5 6H19A3 3 0 0 1 22 9V17A3 3 0 0 1 19 20H5A3 3 0 0 1 2 17V9A3 3 0 0 1 5 6Z ' +
      'M5.5 7.5H18.5A2 2 0 0 1 20.5 9.5V16.5A2 2 0 0 1 18.5 18.5H5.5A2 2 0 0 1 3.5 16.5V9.5A2 2 0 0 1 5.5 7.5Z ' +
      'M9.5 3.5H14.5L15.5 6H8.5L9.5 3.5Z ' +
      'M12 9A4 4 0 1 0 12 17A4 4 0 1 0 12 9Z ' +
      'M12 10.5A2.5 2.5 0 1 1 12 15.5A2.5 2.5 0 1 1 12 10.5Z',
  },

  // The chooser's "Gallery" row.
  image: {
    fillRule: 'evenodd',
    d:
      'M6.5 2.5H17.5A4 4 0 0 1 21.5 6.5V17.5A4 4 0 0 1 17.5 21.5H6.5A4 4 0 0 1 2.5 17.5V6.5A4 4 0 0 1 6.5 2.5Z ' +
      'M7 4H17A3 3 0 0 1 20 7V17A3 3 0 0 1 17 20H7A3 3 0 0 1 4 17V7A3 3 0 0 1 7 4Z ' +
      'M9 7.25A1.75 1.75 0 1 0 9 10.75A1.75 1.75 0 1 0 9 7.25Z ' +
      'M5.5 18L10 11.5L13.5 16L15.5 13.5L19 18Z',
  },

  // DiscardRegistrationDialog — the amber glyph in its tinted circle.
  warning: {
    fillRule: 'evenodd',
    d:
      'M12 2.25L22.75 20.75H1.25Z ' +
      'M12 4.96L20.39 19.39H3.61Z ' +
      'M11.25 9.5H12.75V14.75H11.25V9.5Z ' +
      'M11 17A1 1 0 1 0 13 17A1 1 0 1 0 11 17Z',
  },
} as const;

export type IconName = keyof typeof iconPaths;

interface AppIconProps {
  name: IconName;
  color: string;
  size?: number;
}

/** Tiny renderer so screens stop writing raw <Svg><Path/></Svg> blocks. */
export const AppIcon: React.FC<AppIconProps> = ({ name, color, size = 24 }) => {
  const def = iconPaths[name];
  const d = typeof def === 'string' ? def : def.d;
  const fillRule = typeof def === 'string' ? undefined : def.fillRule;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} fill={color} fillRule={fillRule} />
    </Svg>
  );
};

interface NetworkErrorIconProps {
  size?: number;
  color?: string;
}

/**
 * core/ui/ApiErrorBanner's network-error icon.
 * Figma export: Ezazi Developer File / "Outline / Network, IT, Programming /
 * Station" (2026-09-22). Kept as its own component, not an `iconPaths`
 * entry — the last subpath needs `evenodd` to punch its holes while the
 * first four are plain closed loops; forcing all five through AppIcon's one
 * `d`+`fillRule` slot risked the evenodd rule altering their combined fill
 * where two subpaths' bounding boxes get close. Native 21.5×21.5 viewBox —
 * Figma places it in a 24×24 slot but the glyph itself doesn't touch the
 * edges, so centering this (not stretching it) in its parent reproduces the
 * same effective padding.
 */
export const NetworkErrorIcon: React.FC<NetworkErrorIconProps> = ({ size = 21.5, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 21.5 21.5" fill="none">
    <Path
      fill={color}
      d="M4.21583 1.28086C4.50902 0.988257 4.50949 0.513384 4.21689 0.220199C3.92429 -0.0729862 3.44941 -0.0734596 3.15623 0.219141C1.20721 2.16428 0 4.85595 0 7.82816C0 10.8352 1.23564 13.555 3.22497 15.5052C3.52076 15.7951 3.99561 15.7904 4.28557 15.4946C4.57554 15.1988 4.57082 14.724 4.27503 14.434C2.56163 12.7543 1.5 10.4159 1.5 7.82816C1.5 5.2703 2.53722 2.95612 4.21583 1.28086Z"
    />
    <Path
      fill={color}
      d="M18.427 0.303124C18.137 0.00733477 17.6622 0.00261528 17.3664 0.292583C17.0706 0.582551 17.0659 1.0574 17.3559 1.35319C18.9922 3.02243 20 5.30686 20 7.82816C20 10.3793 18.9682 12.6881 17.2973 14.3623C17.0047 14.6555 17.0052 15.1304 17.2984 15.423C17.5915 15.7156 18.0664 15.7151 18.359 15.4219C20.2991 13.478 21.5 10.7926 21.5 7.82816C21.5 4.89855 20.3271 2.24139 18.427 0.303124Z"
    />
    <Path
      fill={color}
      d="M7.02408 4.37574C7.32652 4.09272 7.34226 3.6181 7.05923 3.31566C6.77621 3.01322 6.3016 2.99748 5.99916 3.28051C4.77148 4.42937 4 6.03109 4 7.81033C4 9.61049 4.78967 11.2287 6.04244 12.3803C6.34739 12.6606 6.82185 12.6406 7.10216 12.3357C7.38248 12.0307 7.36251 11.5563 7.05756 11.276C6.08869 10.3854 5.5 9.15781 5.5 7.81033C5.5 6.47833 6.07517 5.26373 7.02408 4.37574Z"
    />
    <Path
      fill={color}
      d="M15.5533 3.33011C15.2539 3.0438 14.7792 3.05435 14.4929 3.35369C14.2066 3.65302 14.2171 4.12777 14.5164 4.41408C15.4411 5.29855 16 6.49727 16 7.81033C16 9.13887 15.4278 10.3506 14.4833 11.2379C14.1815 11.5216 14.1667 11.9962 14.4503 12.2981C14.7339 12.6 15.2086 12.6148 15.5104 12.3311C16.7325 11.1829 17.5 9.5849 17.5 7.81033C17.5 6.05668 16.7505 4.47524 15.5533 3.33011Z"
    />
    <Path
      fill={color}
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12.1742 10.1811C12.969 9.69898 13.5 8.82557 13.5 7.82813C13.5 6.30934 12.2688 5.07813 10.75 5.07813C9.23122 5.07813 8 6.30934 8 7.82813C8 8.82557 8.53103 9.69898 9.32579 10.1811L6.03531 20.5226C5.92688 20.8634 6.07411 21.2333 6.38704 21.4063C6.69997 21.5794 7.09156 21.5074 7.32254 21.2345L10.75 17.1838L14.1775 21.2345C14.4084 21.5074 14.8 21.5794 15.113 21.4063C15.4259 21.2333 15.5731 20.8634 15.4647 20.5226L12.1742 10.1811ZM10.75 6.57813C10.0596 6.57813 9.5 7.13777 9.5 7.82813C9.5 8.36867 9.84311 8.82908 10.3234 9.00345C10.3747 9.00855 10.4263 9.01904 10.4774 9.03531C10.5019 9.04309 10.5257 9.05202 10.5488 9.06201C10.6143 9.07261 10.6815 9.07813 10.75 9.07813C10.8185 9.07813 10.8857 9.07261 10.9512 9.06201C10.9743 9.05202 10.9981 9.04309 11.0226 9.03531C11.0737 9.01904 11.1253 9.00855 11.1766 9.00345C11.6569 8.82908 12 8.36867 12 7.82813C12 7.13777 11.4404 6.57813 10.75 6.57813ZM12.8966 17.3985L11.7325 16.0227L12.2603 15.3989L12.8966 17.3985ZM11.6775 13.7655C11.6925 13.7478 11.7082 13.7309 11.7245 13.7148L10.75 10.6522L9.77551 13.7148C9.7918 13.7309 9.80749 13.7478 9.82254 13.7655L10.75 14.8616L11.6775 13.7655ZM9.76754 16.0227L9.23968 15.3989L8.60345 17.3985L9.76754 16.0227Z"
    />
  </Svg>
);

// ─── Decorative wave paths (each with its own viewBox) ────────────────────────
// Rendered with fill = colors.wavePink / colors.wavePinkDark, fillOpacity 0.39.

export const wavePaths = {
  // login_bottom_light_vector.xml
  loginLight: {
    d: 'M705.5,28.5C899.5,5.3 1107,157.17 1186.5,236L880.5,762L-111,586.5L-79,0C1.67,51 199.4,145.4 345,115C527,77 463,57.5 705.5,28.5Z',
    viewBox: '0 0 800 349',
  },

  // login_bottom_dark_vector.xml
  loginDark: {
    d: 'M210,29C16,5.8 -191.5,157.67 -271,236.5L35,762.5L1026.5,587L994.5,0.5C913.83,51.5 716.1,145.9 570.5,115.5C388.5,77.5 452.5,58 210,29Z',
    viewBox: '0 0 800 218',
  },

  // splash_bottom_light_bg.xml
  splashLight: {
    d: 'M711.5,28.5C905.5,5.3 1113,157.17 1192.5,236L886.5,762L-105,586.5L-73,0C7.67,51 205.4,145.4 351,115C533,77 469,57.5 711.5,28.5Z',
    viewBox: '0 0 800 564',
  },

  // splash_bottom_dark_bg.xml
  splashDark: {
    d: 'M193,29C-1,5.8 -208.5,157.67 -288,236.5L18,762.5L1009.5,587L977.5,0.5C896.83,51.5 699.1,145.9 553.5,115.5C371.5,77.5 435.5,58 193,29Z',
    viewBox: '0 0 800 448',
  },
} as const;

// ─── New-splash bottom hills (Figma "Vector 6"/"Vector 7") ────────────────────
// Two-layer rounded hill silhouette behind the splash illustration, each with
// its own left-to-right gradient. Rendered with preserveAspectRatio="none",
// stretched to the screen width like the wavePaths above.

export const splashHills = {
  // Vector 7.svg — shorter, more transparent back layer
  back: {
    d: 'M-97.3514 45.0254L-283.518 134.344C-328.429 155.891 -357 201.288 -357 251.1C-357 322.62 -299.022 380.598 -227.501 380.598H850.079C935.087 380.598 1004 311.686 1004 226.678C1004 115.618 889.966 41.1108 788.258 85.7175L686.102 130.521C629.208 155.473 564.569 155.995 507.279 131.965L277.578 35.617C156.998 -14.9604 20.5403 -11.5361 -97.3514 45.0254Z',
    viewBox: '0 0 800 281',
    gradient: ['#3E2BB1', '#3922CF'] as const,
    fillOpacity: 0.8,
  },
  // Vector 6.svg — taller, fully opaque front layer
  front: {
    d: 'M191.649 45.0254L5.48184 134.344C-39.4289 155.891 -68 201.288 -68 251.1C-68 322.62 -10.0215 380.598 61.4986 380.598H1139.08C1224.09 380.598 1293 311.686 1293 226.678C1293 115.618 1178.97 41.1108 1077.26 85.7175L975.102 130.521C918.208 155.473 853.569 155.995 796.279 131.965L566.578 35.617C445.998 -14.9604 309.54 -11.5361 191.649 45.0254Z',
    viewBox: '0 0 800 317',
    gradient: ['#2E1E91', '#3922CF'] as const,
    fillOpacity: 1,
  },
} as const;
