# auth screens — Sprint 42

| Ticket | Screen | File | Activity (legacy) |
|---|---|---|---|
| EZ-920 | Splash | `SplashScreen.tsx` | `SplashActivity` |
| EZ-928 | First-run Setup | `SetupScreen.tsx` | `SetupActivity` |
| EZ-932 | Login | `LoginScreen.tsx` | `LoginActivity` |
| EZ-933 | Forgot Pwd — request OTP | `ForgotPasswordRequestOtpScreen.tsx` | `ForgotPasswordActivity` |
| EZ-934 | Forgot Pwd — verify OTP | `ForgotPasswordVerifyOtpScreen.tsx` | `ForgotPasswordActivity` (Fragment 2) |
| EZ-939 | Forgot Pwd — reset password | `ForgotPasswordResetScreen.tsx` | `ForgotPasswordActivity` (Fragment 3) |
| EZ-940 | Biometric unlock | (composed inside Splash + Login) — uses `expo-local-authentication` | (new — not in legacy) |
| EZ-941 | Privacy / DPDPA notice | `PrivacyNoticeScreen.tsx` | `PrivacyNoticeActivity` |
| EZ-942 | Transparent session refresh | inside `src/core/api/client.ts` (axios interceptor) | (new — was less robust in legacy) |
| EZ-943 | Logout with JWT blacklist | inside `src/core/session/auth.store.ts` `.logout()` + the app bar menu's Logout row (`src/core/ui/BrandAppBar.tsx`) | menu item in `HomeActivity` |

Every screen on this list is built, wired and tested. The forms are zod schemas in `domain/`, the API calls are in `data/`, and each screen has a spec in `screens/__tests__/`.

### Lift-and-shift checklist (per screen)

When you implement a screen, fill in the per-screen `__LIFT_AND_SHIFT__.md` (or add a section to the PR description) covering:

1. Legacy Activity/Fragment file you ported from
2. Validation rules preserved (regex, ranges, mandatory)
3. Error messages mirrored verbatim (i18n where applicable)
4. Side effects preserved (toasts, navigation, audit logs)
5. Any deliberate deviation + reason
