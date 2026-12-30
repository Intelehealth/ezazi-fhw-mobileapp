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

  // ── Stage 3 Delivery Details, Figma "Stage 3 & 4" (1:8054; frames 1:10963, 1:14749, 1:15032), 2026-12-10 ──
  // Exact values read through the Figma MCP. Only the delivery form (core/ui `delivery` control skin) uses them.
  deliveryFieldPlaceholder: '#A1A1AA', // placeholder text and the calendar / clock glyphs
  deliveryChevron: '#A4A7AE', // Alt Arrow Down in a dropdown
  deliveryChipSelectedBg: '#F0EDFF',
  deliveryChipSelectedBorder: '#2E1E91',
  deliveryChipSelectedText: '#2E1E91',
  deliveryListSeparator: '#EFEFEF', // between the rows of a dropdown list
  deliveryPickText: '#615D75', // a picked value (pill) label
  deliveryCheckSquare: '#323B47', // the check-square glyph in a list row
  deliveryShadowCard: '#1713340A', // card drop shadow
  deliveryShadowChip: '#0A0D120D', // skeuomorphic shadow of chips and buttons (drop, and the 2px inner bottom)
  deliveryInsetChip: '#0A0D122E', // its 1px inner ring
  deliveryButtonBorder: '#FFFFFF1F', // gradient button's 2px inner border

  // ── End Stage dialogs and the shared "Modal", Figma frames 1:13619 / 1:11811 / 1:14093, 2026-12-11 ──
  dialogTitleFigma: '#181D27', // Gray/900: dialog title
  dialogMessageFigma: '#535862', // Gray/600: a Modal's supporting text (the End Stage dialogs use secondaryTextFigma)
  dialogOptionSelectedBg: '#F8F7FE', // a picked option's fill ("Background blue")
  dialogShadowLow: '#0A0D120A', // Figma shadow-xl, its three layers from the smallest
  dialogShadowMid: '#0A0D1208',
  dialogShadowHigh: '#0A0D1214',
  // The flow of 2026-12-11 (1:13161 / 1:13619 / 1:13856): the inline "End visit for ..." banner and the red state.
  dialogBannerBg: '#F5F3FE', // the banner's fill
  dialogBannerIconBg: '#F0EDFF', // its badge circle
  dialogMortalityBg: '#FEF0F4', // the picked Maternal Mortality option and its banner
  // 2026-12-11, QA against 1:11810 / 1:13929 / 1:14093: only the End Stage sheets and the labour / Stage 3 figmaModal use these.
  dialogOverlayFigma: 'rgba(0,0,0,0.5)', // the dim behind the sheet (black at 50 %)
  dialogCloseIconFigma: '#A4A7AE', // Gray/400: the close X glyph
  dialogCancelTextFigma: '#4A4665', // "--Secondary-text": the Cancel label
  dialogDestructiveFigma: '#D4154A', // "--Alert": the red Confirm of a Maternal Mortality ending
  dialogDestructiveBorderFigma: '#FFFFFF1F', // its 2px inner border
  dialogWarningBgFigma: '#FFF0E8', // Accent/Light Orange: the warning badge
  dialogWarningIconFigma: '#FF9E67', // Primary/Orange: the warning glyph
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
  // 2026-12-11: was a fixed '#2E1E91'; Figma 1:10992 binds the Stage 3 tab underline to the client primary colour.
  deliveryTabIndicator: clientConfig.theme.primary,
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

  minTouchTarget: 48, // smallest hit area of any control (UI_CONVENTIONS s11)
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
  appBarMenuIcon: 22,
  appBarHPad: 20,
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
} as const;

/**
 * Stage 1 / 2 capture sizes on the tablet (core/ui `labour` control skin and the labour bottom bars), in Figma units of
 * the 800-wide frames "Record 8 / 14 / 24" and "Stage 12" (2026-12-11 QA). Phone sizes stay the theme's.
 */
export const labourCaptureUi = {
  fieldHeight: 80, // text input, stepper and segmented chips
  caption: 18, // Lato Bold
  captionTracking: 0.84,
  fieldText: 18, // typed value, Lato Regular
  fieldBorder: 1.333,
  stepperIcon: 40, // minus / plus glyph
  barLabel: 24, // Back, Video Call, Chat, RX, SOS: Figma Lato SemiBold (not bundled; drawn Bold)
  barIconBack: 24,
  barIconVideo: 29,
  barIcon: 34, // chat, Rx, SOS
  barPadY: 16, // bar padding above the buttons and below Next
} as const;

/**
 * Stage 3 Delivery Details sizes, in Figma units of the 800-wide tablet frame (read with `fromFigma` /
 * `fromFigmaExact`; frames 1:10963, 1:14749, 1:15032). `phone` values have no Figma frame: derived, with the 48dp
 * minimum touch target (UI_CONVENTIONS).
 */
export const deliveryUi = {
  pageMargin: 40,
  headerBottomPad: 16,
  stripGap: 26, // name row to the four-step strip
  stripBarRadius: 4,
  headerToTitle: 24,
  title: 32,
  titleTracking: -0.68,
  blackFont: 'Lato_900Black', // Figma Lato Black, tablet only: Stage 3 title and patient name, End Stage sheet and figmaModal titles (UI_CONVENTIONS §2); core/ui/Text.tsx maps every other weight to Regular/Bold
  titleToTabs: 16,
  tab: 16,
  tabPadX: 32, // content-sized tabs: the label plus this each side
  tabGap: 12, // label to underline
  tabIndicator: 5,
  tabsToCard: 24,
  cardRadius: 24,
  fieldGap: 24,
  caption: 18,
  captionTracking: 0.84,
  captionGap: 8, // caption to its control
  fieldHeight: 80,
  fieldRadius: 16,
  fieldBorder: 1.333,
  fieldPadX: 18,
  fieldText: 18,
  fieldIcon: 24,
  fieldIconGap: 8,
  searchIconGap: 12,
  chipText: 20,
  chipMinWidth: 151,
  apgarChipWidth: 105, // Figma 104 to 106
  chipGap: 8,
  // 2026-12-11: row pitch read from 1:15016 / 1:15032; the separators there are 0 high, so they add nothing.
  listRowHeight: 54, // single list: 22 text line with 16 above and below
  listCheckRowHeight: 55, // multi list: the 23 check square with 16 above and below
  listRowPadY: 16, // the space above and below a row's content
  listPadX: 18,
  listPadY: 18, // the card's own top and bottom padding (the rows already carry listRowPadY of it)
  listIcon: 23,
  listIconGap: 12,
  pickHeight: 52,
  picksTop: 16, // the field to the first row of pills (1:14793)
  pickBorder: 1.6,
  pickPadX: 18,
  pickGap: 9,
  pickText: 16,
  pickIcon: 18,
  buttonHeight: 80,
  buttonText: 24,
  buttonGap: 12,
  backWidth: 187,
  buttonRadius: 16,
  buttonBorder: 2,
  chipShadowBlur: 2,
  closeBox: 45,
  closeIcon: 45,
  // cardBorder: the phone card's 1 dp "Border" outline (no phone Figma frame; the tablet card has none).
  phone: { fieldHeight: 48, chipHeight: 48, tabIndicator: 4, pageMargin: 16, cardPadding: 16, cardBorder: 1 },
} as const;

/**
 * The End Stage dialogs and the shared Modal on the tablet, in Figma units of the 800 wide tablet frames
 * (convert with useResponsive().fromFigma / fromFigmaExact). Frames 1:13619 (Stage 1), 1:11811 (Stage 2), 1:14093 (Modal).
 */
export const dialogUi = {
  cardWidth: 800, // End Stage dialogs; the shared Modal is 560
  modalWidth: 560,
  cardRadius: 16,
  padX: 24,
  headerTop: 24, // card top to the title
  titleGap: 14, // title to supporting text
  title: 34,
  titleTracking: -0.68,
  message: 24,
  messageLine: 28,
  modalMessageLine: 26,
  sectionGap: 24,
  closeBox: 44,
  closeIcon: 24,
  closeInset: 12,
  optionHeight: 80,
  optionText: 24,
  optionRadius: 16,
  optionGap: 24,
  optionPadX: 16, // an option's text inset at each side
  buttonGap: 12,
  commentHeight: 122,
  commentRadius: 16,
  commentBorder: 1.333,
  commentPadX: 18,
  commentPadY: 12,
  commentText: 18,
  modalBadge: 48, // the tone circle: a 21 icon in 13.5 padding
  modalBadgeIcon: 21,
  modalActionsTop: 32,
  modalBadgeGap: 16, // the badge to the title
  // The move-on card (Component 8, 1:13181) and the caption over the other outcomes.
  moveCardHeight: 105,
  moveCardPadX: 16,
  moveCardPadY: 10,
  moveTitle: 24,
  moveTitleLine: 24,
  moveDescLine: 28,
  moveTextGap: 10,
  moveChevron: 20,
  moveChevronGap: 12, // the text column to the chevron
  caption: 18,
  captionTracking: 0.84,
  // The inline confirm banner (1:13677).
  bannerPad: 16,
  bannerGap: 16,
  bannerBadge: 48,
  bannerIcon: 24,
  bannerTitle: 18,
  bannerSub: 16,
} as const;

/** Figma "Shadows/shadow-xl": the End Stage dialog and Modal card shadow. */
export const dialogCardShadow: ShadowLayer[] = [
  { offsetX: 0, offsetY: 20, blurRadius: 24, spreadDistance: -4, color: palette.dialogShadowHigh },
  { offsetX: 0, offsetY: 8, blurRadius: 8, spreadDistance: -4, color: palette.dialogShadowMid },
  { offsetX: 0, offsetY: 3, blurRadius: 3, spreadDistance: -1.5, color: palette.dialogShadowLow },
];

/** One layer of a CSS-like box shadow (React Native `boxShadow`). */
export interface ShadowLayer {
  offsetX: number;
  offsetY: number;
  blurRadius: number;
  spreadDistance: number;
  color: string;
  inset?: boolean;
}

/** Figma "Shadows/shadow-xs-skeuomorphic": the drop shadow plus two inner layers, on delivery chips and buttons. */
export const skeuomorphicShadow: ShadowLayer[] = [
  { offsetX: 0, offsetY: 1, blurRadius: 2, spreadDistance: 0, color: palette.deliveryShadowChip },
  { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: palette.deliveryInsetChip, inset: true },
  { offsetX: 0, offsetY: -2, blurRadius: 0, spreadDistance: 0, color: palette.deliveryShadowChip, inset: true },
];

/** The delivery card's drop shadow (Figma 0 / 1 / 1.5 #1713340A). */
export const deliveryCardShadow: ShadowLayer[] = [
  { offsetX: 0, offsetY: 1, blurRadius: 1.5, spreadDistance: 0, color: palette.deliveryShadowCard },
];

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
  // End Stage sheets (no phone Figma frame): phone sizes, read as .phone in a StyleSheet; on tablets the sheet sets them from dialogUi (fromFigmaExact).
  dialogSupporting: { phone: 14, tablet: 14 }, // the line under an End Stage title
  dialogMoveTitle: { phone: 16, tablet: 16 }, // "Move to Stage 2" card title
  dialogMoveDescription: { phone: 14, tablet: 14 }, // the move card's description
  dialogCaption: { phone: 12, tablet: 12 }, // "OTHER OUTCOMES - THESE END THE VISIT"
  dialogBannerTitle: { phone: 14, tablet: 14 }, // "End visit for <patient> with outcome ...?"
  dialogBannerSub: { phone: 12, tablet: 12 }, // the banner's second line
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
  patientName: -0.5, // PatientHeader / DeliveryHeader patient name (phone; the Stage 3 tablet name uses deliveryUi.titleTracking)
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

export const theme = { colors, dimens, deliveryUi, spacing, radii, fontSizes, letterSpacing, typography };
export type Theme = typeof theme;
