import { clientConfig } from './clients';

/**
 * SINGLE source of design tokens — the RN equivalent of Android's
 * colors.xml + dimens.xml (IHRDMP-592 / IHRDMP-593).
 *
 * `palette` mirrors the legacy Android colors.xml 1:1 (names kept identical
 * for cross-referencing) and stays fixed across clients. The brand colors
 * (`colors.primary/primaryDark/secondary`) instead come from the resolved
 * `clientConfig` — see src/config/clients — so re-theming per client/country
 * never requires touching a screen or component.
 *
 * NOTE on translucent values: Android hex is #AARRGGBB, React Native is
 * #RRGGBBAA. Every 8-digit value below has been converted to RN order; the
 * original Android value is kept in the comment.
 *
 * UI is pixel-tested — do not change values here without a design decision.
 */

const palette = {
  // ── colors.xml — Material Palette deep-purple/blue ─────────────────────────
  colorPrimary: '#2E1E91',
  colorPrimarynew: '#2E1E91',
  colorPrimaryDark: '#241871',
  colorPrimaryLight: '#6F58BC',
  colorPrimaryLighter: '#2E1E911A', // Android #1a2E1E91
  intro_next: '#2014EB',
  colorAccent: '#ED1A56',
  primary_text: '#212121',
  icons: '#FFFFFF',
  titleBar_cardview: '#2E1E91',
  divider: '#BDBDBD',
  green: '#4CAF50',
  red: '#ED1A56',
  yellow: '#FFEB3B',
  amber: '#FFC107',
  gray: '#444440',
  white: '#FFFFFF',
  transparent: '#FFFFFF80', // Android #80FFFFFF
  button_text_color: '#4B0082',

  // scale colors
  scale_1: '#FF0000',
  scale_2: '#FFA100',
  scale_3: '#E6E600',
  scale_4: '#91BF00',
  scale_5: '#008000',

  font_black_0: '#212121',
  font_black_welcome: '#212121',
  font_black_1: '#424242',
  font_black_2: '#616161',
  font_black_3: '#757575',
  font_black_4: '#9E9E9E',
  font_black_5: '#BDBDBD',
  font_black_6: '#E0E0E0',

  lite_red: '#F3665C',
  // Home Screen Changes
  txt_sub_header_color: '#333333',

  // dots inactive colors
  dot_dark_screen1: '#D1395C',
  dot_dark_screen2: '#14A895',
  dot_dark_screen3: '#2278D4',
  dot_dark_screen4: '#A854D4',

  // dots active colors
  dot_light_screen1: '#F98DA5',
  dot_light_screen2: '#93C6FD',
  dot_light_screen3: '#93C6FD',
  dot_light_screen4: '#E4B5FC',

  transparent_tab: '#00000075', // Android #75000000

  newPrimaryColor: '#2E1E91',
  newPrimaryColorLight: '#33229F',
  light_blue_600: '#039BE5', // Android #FF039BE5
  light_blue_900: '#01579B', // Android #FF01579B
  light_blue_A200: '#40C4FF', // Android #FF40C4FF
  light_blue_A400: '#00B0FF', // Android #FF00B0FF
  black_overlay: '#00000066', // Android #66000000

  blinkCardColor: '#FFD7E2',
  darkGray: '#7F7B92',
  colorLoginInputBg: '#F7F7FA',
  colorLoginInputStroke: '#7F7B9280', // Android #807F7B92
  colorForgotPassword: '#706D7A',
  colorInputText: '#1E1E1E',
  colorContainer: '#F7F7FA',
  colorSearchContent: '#ED1A56',
  colorHighAlert: '#FD1053',
  colorMediumAlert: '#FD8C3E',
  colorNormalAlert: '#019283',
  darkGray_50_perc: '#7B779380', // Android #807B7793
  colorSelectedListItem: '#D7D4EA',
  colorScrollbar: '#C0C0C0',
  colorGrayBorder: '#7F7B9299', // Android #997F7B92
  colorIconButtonBg: '#2E1E9130', // Android #302E1E91
  colorEmergencyBg: '#FFD7E2',
  colorStageText: '#8D8D8D',
  colorStageStroke: '#2E1E9166', // purple @ 40% — already RN byte order
  colorAddPatientInput: '#B2AFBE33', // Android #33B2AFBE
  colorBlack: '#000000',
  colorGray: '#D8D5EB',
  colorDeactivated: '#B0ADBE',
  colorIncomingCallBg: '#B0ADBE',
  edittextBorder: '#B2AFBE',
  error_red: '#ED1A56', // unified app-wide error red (colors.xml value: #FF475D)
  colorInputBgBorder: '#7F7B9226', // Android #267F7B92
  days_calendar: '#19181A',
  dialog_transparency_bg: '#00000080', // Android #80000000
  darkPink: '#FFB7CB',
  decisionPending: '#E3D4EB',
  splash_bg: '#FFFFFF',

  // ── Values rendered by the RN app but absent from colors.xml ───────────────
  gray_2: '#CECDCD', // Reject button stroke + unchecked checkbox border
  gray_4: '#767272', // Theme.EZazi.Caption text (Privacy Notice body)
  containerBg: '#F2F2F7', // Privacy Notice window background
  headerBorder: '#D0D0D0', // ScreenHeader bottom hairline
  bg: '#F8F9FA', // Home screen background
  info: '#2196F3',
  riskSos: '#F8BBD0', // Pale red — Emergency SOS (PRD IHRDMP-593)
  dialogText: '#444444', // PermissionDeniedDialog description
  dialogTextStrong: '#222222', // PermissionDeniedDialog permission label
  dialogTextMuted: '#666666', // PermissionDeniedDialog reason / outline button
  dialogOverlay: 'rgba(0,0,0,0.55)',
  hintGray: '#9B97AA', // Figma-verified — input hint text + field icons (Setup screen, 2026-09-15)
  secondaryTextFigma: '#4A4665', // Figma "--Secondary-text" — LOCATION/USERNAME/PASSWORD field labels
  alertFigma: '#D4154A', // Figma "--Alert" — network-error banner circle + title (Ezazi Developer File, 2026-09-22)
  networkBannerBg: '#FEEAEF', // Figma network-error banner background (Ezazi Developer File, 2026-09-22)
  primaryTextFigma: '#17133B', // Figma "Primary Text" variable (Ezazi Developer File, 2026-10-21)
  borderFigma: '#DED9F0', // Figma "Border" variable — cards, checkbox, back button
  buttonDisabledFigma: '#C5C2D0', // Figma Component 1 / "disbaled" button fill
  buttonSecondaryBorderFigma: '#D5D7DA', // Figma Component 1 / "secondary button" stroke
  buttonSecondaryTextFigma: '#414651', // Figma "Gray/700" — secondary button label
  appBarBorder: '#F3F4F4', // BrandAppBar bottom hairline (Privacy Notice design)

  // ── Patient registration ───────────────────────────────────────────────────
  // Figma "Backend Developer file" → Add patient flow, 1:23095, measured
  // 2026-11-23. The field border is `borderFigma`, aliased in `colors` below.
  registrationSuffix: '#615D75', // "Years" suffix inside the AGE field
  registrationGradientEnd: '#3922CF', // second stop of the footer button gradient
  registrationBadgeBg: '#EFE8FF', // camera badge circle over the avatar
  registrationSubtitle: '#7B7690', // screen subtitle, and "Step 1 of 2"
  registrationIcon: '#A1A1AA', // calendar glyph in the date field's left slot
  stepperGreen: '#0FD197', // stepper ring and both step glyphs
  stepperGreenTint: '#E5FFF3', // stepper circle fill — current and upcoming alike
  stepperConnector: '#D6D5DC', // dashed line between the two stepper circles

  // DiscardRegistrationDialog's glyph circle and its halo ring. Both are
  // colorMediumAlert at alpha, in the #RRGGBBAA order this file already uses.
  warningTint: '#FD8C3E1A', // warning @ 10%
  warningHalo: '#FD8C3E0D', // warning @ 5%

  // ── Patient registered successfully ────────────────────────────────────────
  // Figma "Backend Developer file" → 1:22972, measured 2026-12-02. The screen
  // title and every field value are #171334 in the frame — one hex digit off
  // `primaryTextFigma` (#17133B), which is what they use. A fourth
  // near-identical near-black does not earn a token.
  successTextDark: '#1B163A', // patient name on the identity card (Figma `Text / Dark`)
  successSectionHeaderBg: '#EFEDF9', // violet strip behind PERSONAL DETAILS / ADDRESS
  successSectionBorder: '#E7E3F4', // 1.333dp border around each section card

  // ── Search Patient ─────────────────────────────────────────────────────────
  // Figma "Backend Developer file" → 1:21101 / 1:21227, pulled 2026-12-09.
  observationDueBg: '#FEEAEF', // OBSERVATION DUE pill fill (same hex as networkBannerBg, kept apart)
  observationDueText: '#BC1041', // OBSERVATION DUE pill text
  observationMissedBg: '#FEF2E3', // OBSERVATION MISSED pill fill
  observationMissedText: '#D97705', // OBSERVATION MISSED pill text
  observationNextBg: '#F4F3FD', // NEXT OBSERVATION pill fill
} as const;

export const colors = {
  ...palette,

  // ── Semantic aliases — prefer these in shared components/screens ───────────
  // Brand colors come from the resolved client, not the static palette above.
  primary: clientConfig.theme.primary,
  primaryDark: clientConfig.theme.primaryDark,
  secondary: clientConfig.theme.secondary,
  onPrimary: palette.white,
  black: palette.colorBlack,
  error: palette.error_red,
  // Network-error banner only (core/ui/ApiErrorBanner) — a separate, exact
  // Figma spec from the generic `error`/`colorEmergencyBg` pair every other
  // banner state still uses.
  networkBannerBg: palette.networkBannerBg,
  networkBannerAlert: palette.alertFigma,
  networkBannerMessage: palette.secondaryTextFigma,
  success: palette.colorNormalAlert,
  warning: palette.colorMediumAlert,
  textPrimary: palette.font_black_0,
  textSecondary: palette.font_black_3,
  fieldLabel: palette.secondaryTextFigma, // Figma "--Secondary-text" — field-label captions only
  textDisabled: palette.font_black_5,
  disabledBg: palette.font_black_6, // disabled button fill
  disabledText: palette.font_black_4, // disabled button label
  placeholder: palette.hintGray,
  icon: palette.hintGray, // eye toggle, chevrons, field icons
  inputBg: palette.colorLoginInputBg,
  inputBorder: palette.divider,
  border: palette.font_black_6,
  wavePink: palette.blinkCardColor, // header blob + light bottom wave
  wavePinkDark: palette.darkPink, // dark bottom wave

  // Risk schema (PRD IHRDMP-593) — data entry, partograph, home-list indicators
  riskLow: palette.colorNormalAlert,
  riskModerate: palette.colorMediumAlert,
  riskHigh: palette.red,

  // Patient registration — a different skin from auth: white field fill, a
  // violet border, a gradient footer button, a green stepper. Figma 1:23095.
  registrationFieldBorder: palette.borderFigma, // #DED9F0 — field outline
  registrationSuffix: palette.registrationSuffix, // "Years" inside the AGE field
  registrationGradientEnd: palette.registrationGradientEnd, // gradient stop 2; stop 1 is `primary`
  registrationBadgeBg: palette.registrationBadgeBg, // camera badge circle
  registrationSubtitle: palette.registrationSubtitle, // subtitle + step counter
  registrationIcon: palette.registrationIcon, // calendar glyph
  stepperGreen: palette.stepperGreen, // ring + glyphs
  stepperGreenTint: palette.stepperGreenTint, // circle fill
  stepperConnector: palette.stepperConnector, // dashed connector
  warningTint: palette.warningTint, // glyph circle behind a warning icon
  warningHalo: palette.warningHalo, // the soft ring around it

  // Patient registered successfully — Figma 1:22972. The title, the field
  // values and the section headings all read `primaryTextFigma` / `primary`;
  // only these three are this screen's own.
  successTextDark: palette.successTextDark, // identity-card patient name
  successSectionHeaderBg: palette.successSectionHeaderBg, // section header strip
  successSectionBorder: palette.successSectionBorder, // section card border

  // Search Patient — Figma 1:21101. Same hexes as registration, named for the list.
  patientListMeta: palette.registrationSuffix, // #615D75 — "ID-123 · 28 yrs · Bed 4"
  patientListDue: palette.registrationSubtitle, // #7B7690 — "Due at 2:30 PM"
  patientListAvatarBg: palette.successSectionHeaderBg, // #EFEDF9 — list initials circle
} as const;

// ── dimens.xml equivalent — structural sizes shared across screens ───────────
export const dimens = {
  screenHPad: 28, // forgot_password_screen_padding
  inputHeight: 60, // input_height (text fields only — see buttonHeight for AppButton)
  buttonHeight: { phone: 60, tablet: 64 }, // AppButton — flat per phone/tablet, not run through useResponsive().scale()
  otpCellHeight: { phone: 52, tablet: 64 }, // OtpInput — single-digit boxes, scaled via useResponsive().scale() on tablet
  // input_box_corner_radius — inputs and buttons, via useResponsive().cornerRadius
  cornerRadius: { phone: 8, tablet: 12 },
  btnArrowInset: 8, // screen_container_padding — arrow inset from button right edge
  labelGap: 6, // gap between label and its input
  fieldGap: 20, // vertical gap between form fields
  timelineDotSize: { phone: 28, tablet: 34 }, // TimelineCheckpointCard — checkpoint circle

  // ── Patient registration ───────────────────────────────────────────────────
  // Phone / tablet-base pairs, read as `isTablet ? scale(X.tablet) : X.phone`.
  // Tablet base is the Figma number ÷ 1.3333, the 800dp frame's tabletScale.
  registrationHPad: { phone: 20, tablet: 30 }, // screen gutter — ScreenLayout's existing pair
  registrationCloseSize: { phone: 34, tablet: 34 }, // header X hit target
  registrationAvatar: { phone: 88, tablet: 88 }, // ProfilePhotoField circle
  registrationPhotoBadge: { phone: 27, tablet: 27 }, // camera badge over the avatar
  registrationPhotoCaptionGap: { phone: 11, tablet: 11 }, // avatar → "Add a picture"
  registrationFieldIcon: { phone: 18, tablet: 18 }, // calendar glyph in a field slot
  registrationCardRadius: { phone: 16, tablet: 18 }, // the white form card
  registrationSectionGap: { phone: 20, tablet: 20 }, // header → stepper → card
  registrationFooterGap: { phone: 30, tablet: 30 }, // card → pinned footer
  stepperCircle: { phone: 56, tablet: 56 }, // RegistrationStepper — step circle

  // ── Patient registered successfully ────────────────────────────────────────
  // Figma 1:22972, the same 800dp artboard, so the same ÷1.3333 rule. Measured
  // 2026-12-02. Gutter, close target, field icon, button height and corner
  // radius all reuse the pairs above — these three had no home.
  successAvatar: { phone: 44, tablet: 45 }, // identity-card photo circle (Figma 60)
  successSectionRadius: { phone: 14, tablet: 15 }, // section card corner (Figma 20)
  successSectionGap: { phone: 16, tablet: 20 }, // gap between the stacked cards (Figma 26)

  // ── Search Patient ── Figma 1:21101, 800dp, same ÷1.3333 rule.
  patientBackButton: { phone: 36, tablet: 39 }, // outlined back button (Figma 52)
  patientListAvatar: { phone: 38, tablet: 39 }, // list initials circle (Figma 52)
  patientListChevron: { phone: 22, tablet: 22.5 }, // card chevron (Figma 30)
  patientListGap: { phone: 12, tablet: 12 }, // tabs→search→list, and between cards (Figma 16)
  patientCardPadding: { phone: 12, tablet: 12 }, // card padding and gaps inside a card (Figma 16)
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 4,
  md: 8,
  lg: 16,
  pill: 999,
} as const;

// Responsive font sizes — phone / tablet (sw600dp) pairs, mirrors Android dimens.
// Read via useResponsive().fs('label') etc.
export const fontSizes = {
  label: { phone: 12, tablet: 14 }, // input_label_size
  input: { phone: 12, tablet: 14 }, // input_inner_size
  button: { phone: 14, tablet: 20 }, // button_text_size
  link: { phone: 12, tablet: 14 }, // forgot_pwd_size
  error: { phone: 12, tablet: 13 }, // validation caption
  heading: { phone: 16, tablet: 20 }, // forgot_password_label_size
  instruction: { phone: 14, tablet: 16 }, // forgot_password_instruction_size
  headerTitle: { phone: 18, tablet: 30 }, // wave-header title

  // AppDropdown row text. Phone 15 is the value LocationPickerModal
  // hardcoded before it was generalised, so SetupScreen renders
  // unchanged; tablet follows the +2 step the pairs above use.
  option: { phone: 15, tablet: 17 },

  // TimelineCheckpointCard / StageProgressBar / TimelineActionBar
  timelineStageLabel: { phone: 11, tablet: 13 }, // "1. Stage 1" stepper label
  timelineTime: { phone: 13, tablet: 15 }, // "9:30 AM" bold time
  timelineDate: { phone: 11, tablet: 13 }, // "25 Aug 2026" date
  timelineCardLabel: { phone: 11, tablet: 13 }, // "COMPLETED" / "MISSED" / "DUE NOW" / "UPCOMING" badge
  timelineCardBody: { phone: 13, tablet: 15 }, // checkpoint card description line
  timelineActionLabel: { phone: 11, tablet: 13 }, // SOS / Chat / Video Call / Rx captions

  // Patient registration — the two sizes the pairs above do not cover; labels,
  // inputs, errors and the button label all reuse the existing ones.
  registrationTitle: { phone: 20, tablet: 24 }, // "Personal Details" / "Address"
  registrationSubtitle: { phone: 14, tablet: 18 }, // subtitle, "Add a picture", stepper labels

  // Patient registered successfully — Figma 1:22972. The screen title and
  // subtitle reuse the two pairs above; the footer labels reuse `button`.
  // Lato ships 400/700 only, so every size here renders Lato 700 (core/ui/Text).
  successSectionTitle: { phone: 13, tablet: 15 }, // header strip + "Edit" (Figma 20)
  successFieldLabel: { phone: 11, tablet: 11 }, // field caption (Figma 14 ÷ 1.3333 = 10.5, up)
  successFieldValue: { phone: 14, tablet: 14 }, // field value (Figma 18 ÷ 1.3333 = 13.5, up)
  successPatientName: { phone: 15, tablet: 18 }, // identity-card name (Figma 24)

  // Search Patient — Figma 1:21101. Title, subtitle, name and search text reuse
  // registrationTitle / registrationSubtitle / successPatientName / input.
  patientTab: { phone: 14, tablet: 18 }, // tab label, DM Sans (Figma 24)
  patientListMeta: { phone: 14, tablet: 14 }, // meta line and "Due at" (Figma 18, rounded up)
  patientListStatus: { phone: 12, tablet: 12 }, // status line (Figma 16)
  patientListPill: { phone: 11, tablet: 12 }, // pill caps (Figma 16)
  patientListInitials: { phone: 15, tablet: 16 }, // avatar letters (Figma 21.3)
} as const;

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const },
  h2: { fontSize: 22, fontWeight: '700' as const },
  h3: { fontSize: 18, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  bodySmall: { fontSize: 14, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
  button: { fontSize: 16, fontWeight: '600' as const },
} as const;

export const theme = { colors, dimens, spacing, radii, fontSizes, typography };
export type Theme = typeof theme;
