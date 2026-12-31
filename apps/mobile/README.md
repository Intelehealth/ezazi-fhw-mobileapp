# ezazi-fhw-mobileapp

eLCG mobile app for the FHW (Frontline Health Worker / Nurse). Built with **React Native + Expo SDK 57 + TypeScript strict**, on the **New Architecture**.

## Tech stack

> Authoritative versions & rules: [`ARCHITECTURE_RULES.md`](ARCHITECTURE_RULES.md) · folder structure & the "why": [`MOBILE_STACK.md`](MOBILE_STACK.md).

| Concern | Choice |
|---|---|
| Framework | React Native 0.86 + Expo SDK 57 — **New Architecture**, custom dev client (not Expo Go) |
| Language | TypeScript strict |
| Navigation | React Navigation (native-stack + bottom-tabs) |
| State | Zustand |
| HTTP | axios with refresh-token interceptor |
| Forms | react-hook-form + zod |
| Secure storage | expo-secure-store (JWT) |
| Async storage | @react-native-async-storage/async-storage |
| Biometric | expo-local-authentication |
| i18n | i18next + react-i18next + expo-localization |
| Calendar | nepali-date-converter (BS) + dayjs (AD) |
| Testing | Jest + @testing-library/react-native (jest-expo preset) |
| Offline DB | **expo-sqlite + Drizzle ORM** (`useLiveQuery` for reactivity) |
| Build | EAS Build, or a local dev-client build via `npm run android` |

## Quick start

```bash
nvm use                 # node 20
npm install
cp .env.example .env    # then edit (EXPO_PUBLIC_AUTH_GATEWAY_URL etc.)
# copy google-services.json (the legacy Android app's app/google-services.json) into this folder:
# Firebase push needs it, prebuild fails without it, and it is gitignored (never commit it)
npm start               # opens Expo Dev Tools
# or
npm run android
npm run ios
```

## Scripts

- `npm start` — Expo dev server
- `npm run android` / `npm run ios` / `npm run web`
- `npm run build:android` / `build:ios` — EAS Build
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` / `lint:fix`
- `npm test` — Jest

## Source layout

> **Feature-modular** since 2026-09-10 (see [`RESTRUCTURE_PLAN.md`](RESTRUCTURE_PLAN.md)). Import
> boundaries are enforced by eslint — run `npm run lint`, don't reason from this tree.

```
src/
├── core/                # mobile-only shared spine
│   ├── api/             #   thin adapter over @ezazi/api-client (+ client, responseHandler)
│   ├── config/          #   env, theme, clients/, published/ (server config: fetch, config.db cache, hooks)
│   ├── db/              #   expo-sqlite + Drizzle: schema/, repositories/, constants/
│   ├── sync/            #   pull/push — moved out of db/ and deleted 2026-12-02, being rebuilt here
│   ├── i18n/            #   locales + i18next setup
│   ├── services/
│   │   └── storage/     #   secure-store (JWT) + async-storage wrappers
│   ├── session/         #   auth.store — app-wide session state
│   ├── ui/              #   design-system primitives, ThemeContext, hooks/
│   ├── useCases/        #   local writes: child row + its parent's dirty flag, one transaction
│   └── utils/           #   logger, calendar, base64, permissions, toast
├── features/            # one folder per feature; may import core/*, @ezazi/*, itself
│   ├── auth/            #   screens/ components/ domain/ data/ stores/  (Sprint 42)
│   ├── home/            #   screens/ components/ domain/ data/ stores/
│   ├── patient/         #   registration, profile, Start Visit
│   ├── search/          #   patient search
│   ├── labour-care-guide/ # labour care guide
│   ├── pregnancy-details/ # admission form, opened by Start Visit
│   └── shift/           #   End Shift: pick patients, pick a nurse, the handover dialogs
├── navigation/          # RootNavigator — the only layer that may import a screen
└── types/               # ambient declarations only (process.d.ts)
```

<!-- Superseded 2026-12-01: `core/config/` now holds `published/` (server config: fetch, config.db cache, hooks) instead of the removed published-config store + api (CONFIG_CONVENTIONS.md). Original tree line kept for reference:
│   ├── config/          #   env, theme, clients/, published-config store + api
-->

<!-- Superseded 2026-12-01: `src/__mocks__/` held only the old config fixture (`configResponse.json`), removed with the old pipeline, so the folder is gone. Original tree lines kept for reference:
├── types/               # ambient declarations only (process.d.ts)
└── __mocks__/           # test fixtures
-->

Generated migrations live in `apps/mobile/drizzle/` (committed, applied on-device) — not under `src/`.

## Sprint 42 — Auth (EZ-920, 928, 932-934, 939-943)

See `src/features/auth/README.md` for per-ticket mapping.

## Authoritative documents

- HLD: `~/Documents/EZAZI Project/eZAZI_Tech_Revamp_HLD_v3_3.docx`
- ADRs: `~/Documents/EZAZI Project/docs/adrs/` (ADR-002 = mobile stack)
- User stories: `~/Documents/EZAZI Project/user-stories/eZAZI_User_Stories_Mobile.xlsx`
- API contracts: `~/Documents/EZAZI Project/api-docs/openapi-mobile.yaml`

## Lift-and-shift principle

Replace tech, not behaviour. Each ported activity should preserve the legacy flow exactly — see `MODULE_TEMPLATE.md` §15 in the EZAZI Project docs.
