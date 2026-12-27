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
  progressScrim: 'rgba(255, 255, 255, 0.6)', // ApiProgressOverlay full-screen scrim
  hintGray: '#9B97AA', // Figma-verified — input hint text + field icons (Setup screen, 2026-09-15)
  secondaryTextFigma: '#4A4665', // Figma "--Secondary-text" — LOCATION/USERNAME/PASSWORD field labels
  alertFigma: '#D4154A', // Figma "--Alert" — network-error banner circle + title (Ezazi Developer File, 2026-09-22)
  networkBannerBg: '#FEEAEF', // Figma network-error banner background (Ezazi Developer File, 2026-09-22)
  primaryTextFigma: '#17133B', // Figma "Primary Text" variable (Ezazi Developer File, 2026-10-21)
  borderFigma: '#DED9F0', // Figma "Border" variable — cards, checkbox, back button
  buttonDisabledFigma: '#C5C2D0', // Figma Component 1 / "disbaled" button fill
  buttonSecondaryBorderFigma: '#D5D7DA', // Figma Component 1 / "secondary button" stroke
  buttonSecondaryTextFigma: '#414651', // Figma "Gray/700" — secondary button label
  appBarBorder: '#E9EAEB', // BrandAppBar bottom border, Figma 653:2700 (Gray/200)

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
  // ── Timeline, Figma Observation flow "First Iteration" (251:364), 2026-10-26 ──
  // Header values are Figma variables. The card colours below were re-read on 30 Nov 2026 from the
  // Backend-Developer-file frame "First Iteration" (1:2227, card list 1:2272), exact values.
  primaryTextDarkFigma: '#171334', // patient name, close icon
  headerDividerFigma: '#F1EFFA', // header bottom border, action-bar top border
  headerPillBg: '#F8F7FE', // View LCG / Postpartum Report
  timelineBg: '#FCFCFC', // screen; also the missed / upcoming card and dot fill
  timelineAccent: '#2E1E91', // completed dot, Due Now chip text, dot and border, completed rail
  timelineRail: '#DED9F0',
  timelineBody: '#4A4665', // card body text
  timelineCompletedBg: '#F3F9F5',
  timelineCompletedBorder: '#1F8E5633', // rgba(31,142,86,0.2)
  timelineCompletedChipBg: '#DCFCEC',
  timelineCompletedChipText: '#02924C',
  timelineMissedBorder: '#D4154A',
  timelineMissedDot: '#D4154A',
  timelineMissedChipBg: '#FEEAEF',
  timelineMissedChipText: '#D4154A',
  timelineDueBg: '#F8F7FE',
  timelineDueBorder: '#2E1E91',
  timelineDueDot: '#2E1E91',
  timelineDueChipBg: '#EBE6FF',
  timelineUpcomingBorder: '#DED9F0',
  timelineUpcomingDot: '#DED9F0',
  timelineUpcomingDotFill: '#FCFCFC',
  timelineUpcomingChipBg: '#EFEFEF',
  timelineVitalBg: '#FFFFFF', // captured-value chip on a completed card (FHR / BP / Temp)
  timelineVitalAccent: '#10D196', // its left edge
  timelineVitalText: '#1B163A', // its label and value
  timelineActionBorder: '#EAE4F2',
  timelineActionText: '#1E023B',
  timelineSos: '#F0004A',

  // ── ConfirmDialog, Figma "Modal" frames (Capture SOS, Save & Exit), 2026-10-26 ──
  // Read off the frames' renders; the modal frames were not readable through Figma (rate limit).
  dialogDangerBg: '#FFEAF0',
  dialogWarningBg: '#FFF0E5',
  // The badge's four 1px rings, innermost first: near-white greys fading outwards.
  dialogRing1: '#F7F7F8',
  dialogRing2: '#F8F9F9',
  dialogRing3: '#FAFAFA',
  dialogRing4: '#FCFCFC',
  dialogWarningIcon: '#F2771A',
  dialogNoteBg: '#F5F1FF',
  dialogNoteBorder: '#CDBDF5',
  dialogCloseIcon: '#A4A1B5',
  // Success tone (Figma "Successful" modal): mint badge, green check-circle, as the password-reset dialog drew them.
  dialogSuccessBg: '#CDFFE6',
  dialogSuccessIcon: '#00A254',
  // Info tone (End Shift modals 172:4650 / 172:4750): lavender badge, purple refresh icon.
  dialogInfoBgFigma: '#F0ECFF',
  dialogInfoIconFigma: '#3721C2',

  // ── Capture controls, Figma Observation flow tabs (251:556), 2026-10-28 ──
  // Read off Kaveri's frame screenshots (rate limit). Alert has no frame yet: provisional, the
  // Missed-chip pink (decided 2026-10-26). Error: Figma "Record 24/25" (2026-10-29).
  controlSelectedBg: '#F3EAFF',
  controlSelectedBorder: '#9D7CC8',
  controlSelectedText: '#460092',
  controlAlertBg: '#FFE7EF',
  controlAlertBorder: '#FF71A3',
  controlAlertText: '#F0004A',
  controlDisabledBg: '#F5F4F8',
  controlErrorBorder: '#FF71A3',
  controlErrorText: '#FB0077',
  tabUnselectedText: '#9B97AA',
  tabIndicator: '#460092',

  // ── Home Screen ────────────────────────────────────────────────────────────
  // Figma 1:23472 (Home) and 1:23792 (menu card), 2026-12-24. SVG exports in
  // `.notes/home-screen-assets/`.
  statCareBg: '#F2F0FE', // "Patients in care" card tint
  statPendingBg: '#FDF3EC', // "Outcome Pending" card tint
  statPendingAccent: '#C0642F', // its icon and chevron
  statCompletedBg: '#EEF7F2', // "Completed Visit" card tint
  statCompletedIcon: '#1E7A55', // its icon (its chevron is #2E1E91, the primary colour)
  alertTintFigma: '#FEF0F4', // the "due" observations banner, and the menu's End Shift row
  observationsEmptyBg: '#F7F6FB', // the "No observations scheduled" banner (grey-lilac)
  addPatientIconBg: '#4F46B8', // circle behind the Add patient icon
  addPatientArrowBg: '#25186F', // circle behind the Add patient arrow
  menuIconTint: '#F0ECFF', // menu card circle behind Reset app and Logout (Figma 1:23792)
  menuIconFigma: '#323B47', // their icons (Figma 1:23792)
  textGray900Figma: '#181D27', // Gray/900 — menu row title (Figma 1:23792)
  textGray600Figma: '#535862', // menu row description (Figma 1:23792)
  bottomBarBorderFigma: '#E5E5E580', // the bar's 1px outline, #E5E5E5 at 50% (Figma 1:23472)
  bottomBarFabIconFigma: '#E3E3E3', // the plus inside the raised (+) button (Figma 1:23472)
  ringDueTrack: '#FD89AB', // patient card ring, "due" track (Figma 1:23472)
  ringSoonTrack: '#FFEBBF', // patient card ring, "soon" track (Figma 1:23472)
  ringSoonArc: '#FDC648', // patient card ring, "soon" arc (Figma 1:23472)
  ringSoonNumber: '#FBAF00', // patient card ring, "soon" number (Figma 1:23472)
  observationPillBg: '#EBE6FF', // patient card "DUE NOW" pill (Figma 1:23472)

  // ── End Shift ──────────────────────────────────────────────────────────────
  // Figma 172:4964 (the End Shift patient list).
  shiftTextFigma: '#19163C', // "N active patients" and the patient name
  shiftCardBorderFigma: '#E6E1F2', // patient card outline, and the line over Continue
  checkboxBorderFigma: '#B2AACB', // the empty checkbox outline
} as const;

export const colors = {
  ...palette,

  // ── Semantic aliases — prefer these in shared components/screens ───────────
  // Brand colors come from the resolved client, not the static palette above.
  primary: clientConfig.theme.primary,
  primaryDark: clientConfig.theme.primaryDark,
  secondary: clientConfig.theme.secondary,
  onPrimary: palette.white,
  // 2026-12-01: was hardcoded '#2E1E91' → '#3922CF', so every client got the eZAZI purple; now per client.
  // Main CTA gradient, left to right, from the client (Figma "Main CTA" for eZAZI). A client without one gets a
  // flat primary button, as Android draws it.
  ctaGradientStart: clientConfig.theme.ctaGradient?.start ?? clientConfig.theme.primary,
  ctaGradientEnd: clientConfig.theme.ctaGradient?.end ?? clientConfig.theme.primary,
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

  // Home Screen — Figma 1:23472 (Home) and 1:23792 (menu card). The Add patient banner's
  // gradient is `ctaGradientStart` → `ctaGradientEnd`, left to right, so it has no name of its own.
  statCareBg: palette.statCareBg, // card tint; its icon and chevron are `primary`
  statPendingBg: palette.statPendingBg, // card tint
  statPendingAccent: palette.statPendingAccent, // its icon and chevron
  statCompletedBg: palette.statCompletedBg, // card tint; its chevron is `primary`
  statCompletedIcon: palette.statCompletedIcon, // its icon
  observationsDueBg: palette.alertTintFigma, // the "due" banner
  observationsDueAccent: palette.alertFigma, // its bell, title, "View alerts" and chevron
  observationsEmptyBg: palette.observationsEmptyBg, // the "nothing scheduled" banner
  observationsEmptyText: palette.secondaryTextFigma, // its bell and title
  homeMutedText: palette.darkGray, // stat labels and the "N Patients" lines
  homeGreeting: palette.primaryTextDarkFigma, // "Good afternoon, Payal" (Figma #171334)
  addPatientIconBg: palette.addPatientIconBg, // circle behind the user-plus icon
  addPatientArrowBg: palette.addPatientArrowBg, // circle behind the arrow
  menuDangerRowBg: palette.alertTintFigma, // menu End Shift row tint
  menuDangerAccent: palette.alertFigma, // menu End Shift icon and title
  menuIconBg: palette.menuIconTint, // circle behind a menu icon
  menuIcon: palette.menuIconFigma, // the icon inside it
  menuTitle: palette.textGray900Figma, // menu row title
  menuDescription: palette.textGray600Figma, // menu row description
  bottomBarBorder: palette.bottomBarBorderFigma, // the bottom bar's outline
  bottomBarActive: palette.primaryTextFigma, // icon and label of the screen you are on
  bottomBarInactive: palette.hintGray, // icon and label of the other items
  bottomBarFabIcon: palette.bottomBarFabIconFigma, // the plus in the (+) button
  homeSectionTitle: palette.registrationSubtitle, // "PATIENTS (in care)" (#7B7690)
  patientCardName: palette.primaryTextDarkFigma, // card name and "Observation due" (#171334)
  ringDueTrack: palette.ringDueTrack, // ring track, "due"
  ringDueArc: palette.alertFigma, // ring arc and number, "due" (#D4154A)
  ringSoonTrack: palette.ringSoonTrack, // ring track, "soon"
  ringSoonArc: palette.ringSoonArc, // ring arc, "soon"
  ringSoonNumber: palette.ringSoonNumber, // ring number, "soon"
  observationPillBg: palette.observationPillBg, // "DUE NOW" pill
  observationTime: palette.secondaryTextFigma, // "IN 15 MIN" (#4A4665)

  // BrandAppBar — Figma 653:2700.
  appBarText: palette.primaryTextDarkFigma, // "Last Refreshed" lines and the menu glyph
  appBarSync: palette.stepperGreen, // the green sync icon

  // End Shift — Figma 172:4964. The back arrow, the stage line, the chip text and
  // the ticked checkbox are `primary`; the back button outline is `borderFigma`.
  shiftTitle: palette.primaryTextDarkFigma, // "End Shift" (#171334)
  shiftSubtitle: palette.secondaryTextFigma, // the line under the title (#4A4665)
  shiftText: palette.shiftTextFigma, // count line, names, modal headings (#19163C)
  shiftPatientId: palette.textGray600Figma, // IDs and the nurse's role (#535862)
  shiftChipBg: palette.successSectionHeaderBg, // chip, nurse card fill and transfer bar track (#EFEDF9)
  shiftCardBorder: palette.shiftCardBorderFigma, // patient card outline and the line over Continue
  checkboxBorder: palette.checkboxBorderFigma, // the empty checkbox outline

  // ConfirmDialog info tone — End Shift modals 172:4650 / 172:4750.
  dialogInfoBg: palette.dialogInfoBgFigma, // the badge (#F0ECFF)
  dialogInfoIcon: palette.dialogInfoIconFigma, // the refresh icon (#3721C2)
} as const;

// ── dimens.xml equivalent — structural sizes shared across screens ───────────
export const dimens = {
  screenHPad: 28, // forgot_password_screen_padding
  inputHeight: 60, // input_height (text fields only — see buttonHeight for AppButton)
  buttonHeight: { phone: 60, tablet: 64 }, // AppButton — flat per phone/tablet, not run through useResponsive().scale()
  compactButtonHeight: 40, // AppButton size 'compact' on phone; tablet follows its Figma frame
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
  headerNavButton: 40, // PatientHeader back / close on phone; tablet follows Figma 251:565
  headerNavIcon: 24, // icon inside it
  // Capture controls on phone; tablet follows the Figma tab frames via fromFigma
  controlHeight: 44, // segmented button, number chip, picker field, stepper box
  controlMinWidth: 72, // segmented button
  tabIndicator: 2, // selected tab underline
  // Labour screens, phone values (tablet sizes come from their Figma frames through fromFigma):
  timelineDateColumn: 76, // TimelineCheckpointCard date column
  timelineRailLine: 2, // the line joining checkpoint circles
  timelineDotBorder: 1.5, // checkpoint circle border
  timelineVitalChip: { width: 96, height: 48 }, // captured-value chip on a completed card
  timelineVitalEdge: 1.6, // its coloured left edge (Figma 1:2296)
  timelineChipHeight: 22, // status chip
  timelineSosBadgeHeight: 26, // SOS badge
  timelineSosIcon: 14, // icon in the SOS badge
  timelineLockBadge: 30, // lock badge on an upcoming card
  actionBarIcon: 18, // TimelineActionBar and CaptureActionBar icons
  actionBarPillHeight: 48, // CaptureActionBar pill
  patientPillIcon: 16, // PatientHeader pill icon
  headerCloseIcon: 26, // PatientHeader close glyph
  stageProgressHeight: 4, // StageProgressBar segment
  dialogMaxWidth: 400, // End Stage dialogs
  dialogCloseIcon: 20, // a dialog's close glyph
  confirmDialogBadge: 40, // ConfirmDialog tone badge, phone
  confirmDialogMaxWidth: 360, // ConfirmDialog card, phone
  confirmDialogPadding: 20, // ConfirmDialog card padding, phone
  dialogNoteIcon: 16, // the info icon in a dialog note, phone

  // Shared core/ui and sign-in sizes. Where a component has a tablet size, it is set in place through scale().
  statusBarFallback: 24, // BrandAppBar, ScreenHeader, ForgotPasswordHeader: status bar height when Android reports none
  inputHPad: 14, // AppTextField row and the phone-number box: inner horizontal padding
  inputSlotGap: 10, // AppTextField: gap after the left icon
  fieldIcon: 20, // the icon in a sign-in field: person, lock, location pin, chevron
  instructionLineHeight: 20, // commonStyles.instruction
  multilineInputMinHeight: 110, // ControlTextInput multiline (reason / comment boxes)
  // ApiErrorBanner
  errorBannerPadding: 12,
  errorBannerMarginTop: 20, // both variants
  errorBannerIcon: 20, // the "!" circle
  errorBannerIconGap: 10, // "!" circle to text
  errorBannerGlyphLineHeight: 15, // the "!"
  errorBannerMessageGap: 2, // title to message, both variants
  networkBannerPadding: 14, // network variant: padding and icon-to-text gap
  networkBannerIcon: 44, // network variant: red circle
  networkBannerGlyph: 20, // network variant: icon in the circle
  // AppButton
  buttonArrowIcon: 24, // "next" arrow, phone
  buttonChevronGrowth: 4, // the chevron is this much larger than the label
  // BrandAppBar, phone
  appBarHeight: 52,
  appBarLogoHeight: 24,
  appBarTextLineHeight: 14, // "Last Refreshed" lines
  appBarMenuButton: 30, // the 40 × 40 Figma box
  appBarMenuButtonRadius: 6, // its corners, Figma 8
  appBarSyncIcon: 26, // Figma 35
  appBarSyncGap: 12, // text to sync icon, Figma 16
  appBarMenuGap: 10, // sync icon to menu button, Figma 14.5
  appBarHPad: 20,
  appBarHPadTablet: 30, // tablet, before scale() (Figma 40); MenuCard uses it too
  // ScreenHeader, phone
  screenHeaderButton: 42, // back button
  screenHeaderIcon: 18, // arrow in the back button
  screenHeaderHeight: 56,
  screenHeaderHPad: 12,
  screenHeaderGap: 14, // back button to title
  // ScreenLayout gutters, phone
  screenLayoutHPad: 20,
  screenLayoutTop: 20,
  // Login and Setup (authFormScreen.styles), phone
  authFormHPad: 30, // content horizontal padding, phone and tablet
  authContentTop: 130, // content top padding
  authLogoHeight: 32, // client wordmark; ForgotPasswordHeader too
  authHeadingTop: 10, // heading under the wordmark; ForgotPasswordHeader too
  authSubtitleTop: 6, // subtitle under the heading
  authFirstFieldTop: 28, // first field label under the subtitle
  authForgotTop: 10, // "Forgot password?" row under the password field
  authIllustrationHeight: 104, // setup illustration over the first field
  authIllustrationRight: 14, // its inset from the content's right edge
  // ForgotPasswordHeader, phone
  forgotHeaderBackButton: 36,
  forgotHeaderBackIcon: 20,
  forgotHeaderTitleTop: 108, // logo/heading block under the back button
  forgotHeaderShieldHeight: 78,
  forgotHeaderShieldTop: 74, // shield position until the first field is measured
  forgotHeaderShieldGap: 12, // room between the text and the shield
  // Forgot Password screens (request, verify, reset)
  forgotPasswordContentTop: 40, // content top padding, all three screens
  countryCardHPad: 10, // request: country code box, phone
  countryChevronIcon: 16, // request: chevron in the country code box
  countryChevronGap: 2, // request: dial code to chevron
  otpMessageTop: 6, // verify: error / "verified" line under the OTP cells
  otpResendTop: 20, // verify: "Didn't receive it? Resend" row
  otpCellBorder: 1.5, // OtpInput cell
  otpCellActiveBorder: 2, // OtpInput cell with the cursor
  passwordToggleIcon: 22, // PasswordField eye icon
  requirementsCardHPad: 14, // reset: password requirements card
  requirementsCardVPad: 12,
  requirementsCardTop: 12,
  requirementsCardBottom: 20,
  requirementsRowGap: 6, // between the two rows
  requirementsColumnGap: 12, // between the two columns
  // LocationPickerModal
  locationDropdownMaxHeight: 260,
  locationDropdownGap: 6, // field bottom to dropdown
  locationStatePad: 20, // loading / empty state vertical padding
  locationRowPad: 14, // option row padding
  // PrivacyNoticeScreen, phone
  privacyBackButton: 36,
  privacyBackIcon: 18,
  privacyTitleGap: 12, // back button to title
  privacyBodyLineHeight: 18, // section heading and body lines
  privacySectionPad: 12, // section vertical padding
  privacyHeadingGap: 2, // section heading to body
  privacyBlockGap: 20, // between the title, the sections, the consent card and Accept
  privacyConsentPad: 12, // consent card padding
  privacyConsentGap: 12, // checkbox to consent text
  privacyCheckbox: 20,
  privacyCheckboxBorder: 1.5,
  privacyCheckboxTop: 2, // checkbox nudge to the first text line
  privacyCheckIcon: 14,
  // SplashScreen, phone
  splashWordmarkWidth: 140,
  splashWordmarkHeight: 60,
  splashIllustrationHeight: 230,
  splashTaglineLineHeight: 15,
  splashTaglineTop: 12, // tagline under the wordmark
  splashDividerLine: 32, // each line beside the heart
  splashHeartIcon: 12, // heart between the divider lines, phone and tablet

  // ── Home Screen ── Figma 1:23472, 800dp, same ÷1.3333 rule. SVG exports in .notes/home-screen-assets/.
  homeSectionGap: { phone: 16, tablet: 18 }, // search box, stat row, banners, cards (Figma 24)
  homeScreenPadX: { phone: 24, tablet: 30 }, // screen edge to the content, left and right (Figma 40)
  homeGreetingTop: { phone: 26, tablet: 30 }, // app bar to the greeting box (Figma 44 - 4)
  homeGreetingGap: { phone: 26, tablet: 30 }, // greeting box to the search box (Figma 44 - 4)
  homePatientsTop: { phone: 27, tablet: 30 }, // observations banner to the "PATIENTS (in care)" header (Figma 40)
  homeSearchHeight: { phone: 60, tablet: 60 }, // search box height (Figma 80)
  homeSearchRadius: { phone: 12, tablet: 12 }, // search box corners (Figma 16)
  homeSearchIcon: { phone: 18, tablet: 18 }, // magnifier (Figma 24)
  homeSearchPadX: { phone: 14, tablet: 14.5 }, // search box left edge to the magnifier (Figma 19.4)
  homeSearchIconGap: { phone: 9, tablet: 9.5 }, // magnifier to the placeholder text (Figma 12.6)
  statCardHeight: { phone: 126, tablet: 126 }, // stat card height (Figma 168)
  statCardGap: { phone: 8, tablet: 18 }, // gap between the three stat cards (Figma 24)
  statCardRadius: { phone: 6, tablet: 6 }, // stat card corners (Figma 8)
  homeCardInset: { phone: 13, tablet: 13.5 }, // card edge to its icon circle (Figma 18)
  homeIconCircle: { phone: 38, tablet: 38 }, // white icon circle, cards and banners (Figma 51)
  statCardIcon: { phone: 24, tablet: 25 }, // stat card icon (Figma 33)
  statCardPadding: { phone: 8, tablet: 13.5 }, // Figma 18; less on a phone so the label fits
  statCardChevron: { phone: 12, tablet: 15 }, // stat card chevron (Figma 20)
  statCardChevronGap: { phone: 4, tablet: 9.5 }, // label column to chevron
  homeChevron: { phone: 15, tablet: 15 }, // View all, View alerts and menu row chevrons (Figma 20)
  addPatientBannerHeight: { phone: 60, tablet: 60 }, // Add patient banner height (Figma 80)
  addPatientBannerRadius: { phone: 12, tablet: 12 }, // its corners (Figma 16)
  addPatientBannerPadX: { phone: 30, tablet: 30 }, // its left and right padding (Figma 40)
  addPatientIconCircle: { phone: 36, tablet: 36 }, // circle behind the user-plus icon (Figma 48)
  addPatientIcon: { phone: 18, tablet: 19 }, // user-plus icon (Figma 25.1)
  addPatientIconGap: { phone: 9, tablet: 9.5 }, // icon circle to "Add patient" (Figma 12.7)
  addPatientArrowCircle: { phone: 31, tablet: 31.5 }, // circle behind the arrow (Figma 42)
  addPatientArrowIcon: { phone: 18, tablet: 18 }, // arrow-right icon (Figma 24)
  observationsBannerHeight: { phone: 71, tablet: 71 }, // both observations banners (Figma 95)
  observationsBannerRadius: { phone: 6, tablet: 6 }, // their corners (Figma 8)
  observationsBannerIcon: { phone: 25, tablet: 25 }, // bell on both banners (Figma 33.5)
  homeIconTextGap: { phone: 12, tablet: 12.5 }, // icon circle to title, both banners (Figma 17)
  patientCardHeight: { phone: 95, tablet: 95 }, // Home patient card, smallest (Figma 126.3)
  patientCardRadius: { phone: 15, tablet: 15 }, // its corners (Figma 20)
  // Tighter on phone so the row fits: these three phone values are smaller than tablet.
  patientCardPadX: { phone: 8, tablet: 15.5 }, // card edge to the initials box (Figma 20.7)
  homeAvatarRadius: { phone: 10, tablet: 12 }, // initials box corners (Figma 16)
  patientCardAvatarGap: { phone: 8, tablet: 13 }, // initials box to the name (Figma 17.6)
  patientCardAvatar: { phone: 32, tablet: 39 }, // initials box (Figma 52)
  patientCardTextGap: { phone: 0, tablet: 3 }, // between name, details and stage (Figma 8, less 3)
  patientCardObsGap: { phone: 4, tablet: 6 }, // "Observation due" to the pill (Figma 8)
  patientCardPillHeight: { phone: 20, tablet: 20 }, // pill, and its slot shared with the time (Figma 27)
  patientCardPillPadX: { phone: 7, tablet: 8 }, // pill left and right padding (Figma 10.7)
  patientCardRing: { phone: 32, tablet: 43.5 }, // ring outer diameter (Figma 58)
  patientCardRingStroke: { phone: 3, tablet: 3.3 }, // ring thickness (Figma 4.4)
  patientCardRingGap: { phone: 8, tablet: 21 }, // right block to the ring (Figma 28)
  patientCardChevronGap: { phone: 6, tablet: 21 }, // ring to the chevron (Figma 28)
  patientCardColumnGap: { phone: 8, tablet: 9 }, // smallest gap, text column to the right block
  patientCardChevron: { phone: 12, tablet: 15 }, // card chevron (Figma 20)
  homeViewAllGap: { phone: 3, tablet: 3 }, // "View all" to its chevron (Figma 4)
  bottomBarHeight: { phone: 82, tablet: 82.5 }, // bar height; corners are half of it (Figma 110)
  bottomBarInset: { phone: 12, tablet: 12 }, // screen edge to the bar, left and right (Figma 16)
  bottomBarIcon: { phone: 30, tablet: 30 }, // the four item icons (Figma 40)
  bottomBarLabelGap: { phone: 4, tablet: 4.5 }, // icon to label (Figma 6)
  bottomBarIndicatorWidth: { phone: 49, tablet: 48.75 }, // line under the active item (Figma 65, round ends included)
  bottomBarIndicatorHeight: { phone: 3, tablet: 3.5 }, // its thickness (Figma 5)
  bottomBarIndicatorGap: { phone: 6, tablet: 6 }, // label to line (Figma 8)
  bottomBarFab: { phone: 64, tablet: 64 }, // raised round (+) button (Figma 85)
  bottomBarFabBorder: { phone: 5, tablet: 5 }, // its white ring (Figma 6.5)
  bottomBarFabIcon: { phone: 29, tablet: 29 }, // its plus icon (Figma 39)
  bottomBarFabRise: { phone: 11, tablet: 11.5 }, // (+) centre, below the bar's top edge (Figma 15)
  bottomBarPadTop: { phone: 12, tablet: 12.5 }, // bar's top edge to the item icons (Figma 16.5)
  bottomBarPadX: { phone: 8, tablet: 8 }, // bar's left and right padding (Figma 10.5)
  bottomBarLabelLineHeight: { phone: 16, tablet: 17 }, // item label (Figma 22.5)
  menuCardGap: { phone: 29, tablet: 29 }, // app bar's bottom edge to the menu card (Figma 39)
  menuCardWidth: { phone: 320, tablet: 420 }, // menu card width (Figma 560)
  menuCardRadius: { phone: 12, tablet: 12 }, // its corners (Figma 16)
  menuRowHeight: { phone: 105, tablet: 105 }, // one menu row (Figma 140)
  menuRowPadX: { phone: 18, tablet: 18 }, // card edge to icon, chevron to card edge (Figma 24)
  menuIconCircle: { phone: 42, tablet: 42 }, // tinted circle behind a menu icon (Figma 56)
  menuRowIcon: { phone: 22, tablet: 22.5 }, // refresh, login and power in the menu (Figma 30)
  menuIconTextGap: { phone: 13, tablet: 13.5 }, // icon circle to title (Figma 17.8)
  menuRowTitleLineHeight: { phone: 16, tablet: 18 }, // menu row title (Figma 24, 100%)
  menuRowDescriptionLineHeight: { phone: 17, tablet: 19.5 }, // menu row description (Figma 26)
  homeGreetingLineHeight: { phone: 32, tablet: 36 }, // greeting line, 1.2x (Figma 40, 100%)
  statCardLabelLineHeight: { phone: 15, tablet: 18.5 }, // stat card label (Figma 24.8, 124%)
  statCardNumberLineHeight: { phone: 27, tablet: 27 }, // stat card number (Figma 36, 150%)
  addPatientLabelLineHeight: { phone: 24, tablet: 27 }, // "Add patient" (Figma 36, 150%)
  observationsTitleLineHeight: { phone: 21, tablet: 22.5 }, // observations banner title (Figma 30, 150%)
  observationsLineLineHeight: { phone: 17, tablet: 18.5 }, // "N Patients" and "View alerts" (Figma 24.8, 124%)
  // At least 1.2x (Lato's own height), not Figma's 100%: Android cuts the tails of g, j, p, q, y.
  homeSearchPlaceholderLineHeight: { phone: 16, tablet: 17 }, // search box hint
  homeSectionTitleLineHeight: { phone: 15, tablet: 15 }, // "PATIENTS (in care)"
  patientCardNameLineHeight: { phone: 16, tablet: 18 }, // card name
  patientCardMetaLineHeight: { phone: 13.5, tablet: 14.5 }, // "ID · Age" and "Bed No"
  patientCardStageLineHeight: { phone: 14, tablet: 15 }, // "Stage 1"

  // ── End Shift ── Figma 172:4964, 800dp, same ÷1.3333 rule.
  shiftPadX: { phone: 24, tablet: 30 }, // screen edge to the content, left and right (Figma 40)
  shiftHeaderTop: { phone: 24, tablet: 27 }, // status bar to the header column (Figma 36)
  shiftHeaderGap: { phone: 12, tablet: 13.5 }, // back button to the title column (Figma 18)
  shiftBackBorder: { phone: 1, tablet: 1.2 }, // back button outline (Figma 1.6)
  shiftTitleGap: { phone: 6, tablet: 6 }, // title to the line under it (Figma 8)
  shiftSyncGap: { phone: 12, tablet: 48.75 }, // title column to the sync icon (Figma 65)
  shiftSearchTop: { phone: 27, tablet: 30 }, // header to the search box (Figma 40)
  shiftRowGap: { phone: 11, tablet: 12 }, // gap between search, count row and each card (Figma 16)
  shiftChipPadX: { phone: 10, tablet: 12 }, // "N selected" chip left and right padding (Figma 16)
  shiftChipPadY: { phone: 4, tablet: 6 }, // its top and bottom padding (Figma 8)
  shiftChipRadius: { phone: 11, tablet: 13.5 }, // its corners (Figma 18)
  shiftCardRadius: { phone: 12, tablet: 15 }, // patient card corners (Figma 20)
  shiftCardBorder: { phone: 1, tablet: 1.125 }, // patient card outline (Figma 1.5)
  shiftCardPadX: { phone: 12, tablet: 15 }, // patient card left and right padding (Figma 20)
  shiftCardPadY: { phone: 12, tablet: 14.25 }, // patient card top and bottom padding (Figma 19)
  shiftAvatar: { phone: 38, tablet: 43.5 }, // initials box (Figma 58)
  shiftAvatarRadius: { phone: 10, tablet: 12 }, // initials box corners (Figma 16)
  shiftAvatarGap: { phone: 10, tablet: 13.5 }, // initials box to the text column (Figma 18)
  shiftTextGap: { phone: 3, tablet: 3 }, // name, ID and stage, between each (Figma 4)
  shiftCheckboxGap: { phone: 10, tablet: 14.25 }, // text column to the checkbox (Figma 19)
  shiftCheckbox: { phone: 24, tablet: 27 }, // checkbox, outer size (Figma 36)
  shiftCheckboxBorder: { phone: 1.5, tablet: 1.5 }, // empty checkbox outline (Figma 2)
  shiftCheckboxRadius: { phone: 6, tablet: 6 }, // empty checkbox corners (Figma 8)
  shiftBarLine: { phone: 1, tablet: 1.5 }, // line across the top of the Continue bar (Figma 2)
  shiftBarPadY: { phone: 16, tablet: 21 }, // space above and below Continue (Figma 28)
  shiftCountLineHeight: { phone: 18, tablet: 22.5 }, // "N active patients" (Figma 30)
  shiftChipLineHeight: { phone: 16, tablet: 19.5 }, // "N selected" (Figma 26)
  shiftNameLineHeight: { phone: 19, tablet: 23.25 }, // patient name (Figma 31)
  shiftIdLineHeight: { phone: 17, tablet: 19.5 }, // patient ID (Figma 26)
  shiftStageLineHeight: { phone: 15, tablet: 17.25 }, // "Stage 1" (Figma 23)
  // End Shift modals — Figma 172:4650 (Confirm) and 172:4750 (Transferring), same ÷1.3333 rule.
  handoverHeadingGap: { phone: 6, tablet: 7.5 }, // heading to the nurse card (Figma 10)
  handoverSectionGap: { phone: 16, tablet: 18 }, // nurse card to heading, heading to first card (Figma 24)
  transferBarHeight: { phone: 8, tablet: 9 }, // the transfer progress bar's track (Figma 12)
  handoverNurseRadius: { phone: 10, tablet: 12 }, // the Confirm Handover nurse card's corners (Figma 16)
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
  progressBar: 3, // StageProgressBar segment
  chip: 6, // Timeline status chip and SOS badge
  card: 12, // Timeline card, action-bar pills, patient pill
  networkBanner: 14, // ApiErrorBanner network variant
  headerBackButton: 12, // ScreenHeader back button, phone
  forgotHeaderBackButton: 10, // ForgotPasswordHeader back button, phone
  consentCard: 10, // PrivacyNoticeScreen consent card, phone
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
  timelineVitalLabel: { phone: 11, tablet: 13 }, // "FHR" / "BP" / "Temp" on a completed card
  timelineVitalValue: { phone: 12, tablet: 14 }, // "150 bpm" / "145/92" / "36.7"
  timelineActionLabel: { phone: 11, tablet: 13 }, // SOS / Chat / Video Call / Rx captions

  // Patient registration — the two sizes the pairs above do not cover; labels,
  // inputs, errors and the button label all reuse the existing ones.
  registrationTitle: { phone: 20, tablet: 24 }, // "Personal Details" / "Address"
  registrationSubtitle: { phone: 14, tablet: 18 }, // subtitle, "Add a picture", stepper labels

  // Patient registered successfully — Figma 1:22972. The screen title and
  // subtitle reuse the two pairs above; the footer labels reuse `button`.
  // Every size here renders Lato 700 (core/ui/Text maps 500–800 to Bold).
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
  compactButton: { phone: 14, tablet: 14 }, // AppButton size 'compact' ("Record Now")

  // Menu card rows — Figma 1:23792; both are Figma 24.
  menuRowTitle: { phone: 16, tablet: 18 }, // Reset app / Logout / End Shift
  menuRowDescription: { phone: 16, tablet: 18 }, // the line under each title

  // Bottom bar item label — Figma 1:23472, Lato SemiBold 18.
  bottomBarLabel: { phone: 13, tablet: 13.5 },

  // Home top section — Figma 1:23472. There is no phone frame, so the phone
  // values are our own: 26 keeps the greeting on one line at 360dp wide.
  homeGreeting: { phone: 26, tablet: 30 }, // "Good afternoon, Payal" (Figma 40)
  homeSearchPlaceholder: { phone: 13, tablet: 13.5 }, // search box hint (Figma 18)
  statCardLabel: { phone: 12, tablet: 15 }, // stat card label, DM Sans (Figma 20)
  statCardNumber: { phone: 18, tablet: 18 }, // stat card number (Figma 24)

  // Home banners — Figma 1:23472 and 183:3129. No phone frame, so the phone
  // values are our own.
  addPatientLabel: { phone: 16, tablet: 18 }, // "Add patient", DM Sans Medium (Figma 24)
  observationsTitle: { phone: 14, tablet: 15 }, // banner title, Lato (Figma 20)
  observationsLine: { phone: 14, tablet: 15 }, // "N Patients" and "View alerts", DM Sans (Figma 20)

  // Home patients section — Figma 1:23472. Lines whose letters hang below the baseline get
  // a line height in dimens; the rest use their font size (100%).
  homeSectionTitle: { phone: 12, tablet: 12 }, // "PATIENTS (in care)" (Figma 16)
  homeViewAll: { phone: 11.5, tablet: 11.5 }, // "View all" (Figma 15)
  patientCardName: { phone: 13, tablet: 15 }, // card name (Figma 20)
  patientCardMeta: { phone: 10.5, tablet: 11.5 }, // "ID · Age" and "Bed No" (Figma 15)
  patientCardStage: { phone: 11, tablet: 12 }, // "Stage 1" (Figma 16)
  patientCardObsTitle: { phone: 12, tablet: 15 }, // "Observation due" (Figma 20)
  patientCardTag: { phone: 10, tablet: 10.5 }, // "DUE NOW" pill and "IN 15 MIN" (Figma 14)
  patientCardRingNumber: { phone: 13, tablet: 15 }, // number in the ring (Figma 20)

  // End Shift — Figma 172:4964. No phone frame, so the phone values are our own:
  // at 360dp, "99 active patients" (111) and "99 selected" (61) fit in 312.
  shiftCount: { phone: 14, tablet: 17.25 }, // "N active patients", Lato Bold (Figma 23)
  shiftChip: { phone: 12, tablet: 15 }, // "N selected", Lato Bold (Figma 20)
  shiftPatientName: { phone: 15, tablet: 18 }, // patient name, Lato Bold (Figma 24)
  shiftPatientId: { phone: 13, tablet: 15 }, // patient ID, Lato Regular (Figma 20)
  shiftPatientStage: { phone: 12, tablet: 13.5 }, // "Stage 1", Lato Bold (Figma 18)

  // CardCaptureScreen title (Figma 251:581); tablet follows the frame via fromFigma
  captureKicker: { phone: 10, tablet: 13 }, // "SCHEDULED OBSERVATION · STAGE 1"
  captureTitle: { phone: 18, tablet: 24 }, // "Observation 9:30 AM"

  // Capture controls (Figma 251:556); tablet follows the frame via fromFigma
  controlLabel: { phone: 11, tablet: 13 }, // "COMPANION?" field caption
  controlText: { phone: 14, tablet: 16 }, // option, chip, stepper and picker text
  tabLabel: { phone: 12, tablet: 14 }, // "Supportive care"
  dialogTitle: { phone: 18, tablet: 18 }, // End Stage dialog title
  confirmTitle: { phone: 18, tablet: 20 }, // ConfirmDialog title
  confirmMessage: { phone: 14, tablet: 14 }, // ConfirmDialog message
  confirmNote: { phone: 13, tablet: 13 }, // ConfirmDialog note
  // Phone sizes; on tablets the screen sets these from the Figma frame (fromFigma).
  patientName: { phone: 20, tablet: 20 }, // PatientHeader name
  timelineStageHeading: { phone: 20, tablet: 20 }, // "STAGE 1" heading over the cards
  // Phone sizes; on tablets the component sets these in place through scale().
  appBarRefreshed: { phone: 11, tablet: 11 }, // BrandAppBar "Last Refreshed" lines
  screenHeaderTitle: { phone: 18, tablet: 18 }, // ScreenHeader title
  otpDigit: { phone: 20, tablet: 20 }, // OtpInput digit
  privacyTitle: { phone: 21, tablet: 21 }, // PrivacyNoticeScreen title
  privacyHeading: { phone: 13, tablet: 13 }, // PrivacyNoticeScreen section heading
  privacyBody: { phone: 12, tablet: 12 }, // PrivacyNoticeScreen body and bullets
  privacyConsent: { phone: 13, tablet: 13 }, // PrivacyNoticeScreen consent text
  splashTagline: { phone: 11, tablet: 11 }, // SplashScreen tagline
  // Fixed sizes, the same on every device (read as .phone in a StyleSheet).
  errorBannerGlyph: { phone: 13, tablet: 13 }, // ApiErrorBanner "!"
  countryFlag: { phone: 20, tablet: 20 }, // ForgotPasswordRequestOtpScreen flag emoji
  locationOption: { phone: 15, tablet: 15 }, // LocationPickerModal option text
  splashLoading: { phone: 12, tablet: 12 }, // SplashScreen "Loading …" text
} as const;

export const letterSpacing = {
  caps: 0.5, // capitalised labels: kickers, chips, section labels
  timelineChip: 1.1, // COMPLETED / MISSED / DUE NOW / UPCOMING (Figma 1:2272)
  button: 0.5, // AppButton label
  splashTagline: 1.2, // SplashScreen tagline
  menuRowTitle: -0.5, // menu card row title (Figma -0.68)
  bottomBarLabel: 0.27, // bottom bar item label (Figma 0.36)
  homeGreeting: -0.5, // Home greeting line (Figma -0.68)
  homeSectionTitle: 1.5, // "PATIENTS" (Figma 2.08)
  homeSectionNote: 0.75, // "(in care)" (Figma 1)
  patientCardTag: 0.8, // "DUE NOW" and "IN 15 MIN" (Figma 1.1)
  patientCardRingNumber: 0.8, // number in the ring (Figma 1.1)
  shiftTitle: -0.68, // End Shift title, kept at the Figma value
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

export const theme = { colors, dimens, spacing, radii, fontSizes, letterSpacing, typography };
export type Theme = typeof theme;
