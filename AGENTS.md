This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Project layout

Single-screen app, no router: `App.tsx` renders `src/ui/GameScreen.tsx`, and settings open in a modal.

- `src/game/logic.ts`: pure scoring rules (pegs, bursts, leap-frog, undo, wins). Unit tested.
- `src/board/geometry.ts`: board layouts (spiral, street, 29, and the two-player classic board, pegged twice round) as pure geometry in board units. Unit tested.
- `src/state/`: Zustand store persisted to AsyncStorage, plus settings types.
- `src/ui/layout.ts`: pure function choosing which screen edges hold the player controls (unit tested). One control size per screen, shared by every player, board and player count. The device lies flat between players, held in portrait on phones and landscape on tablets (`App.tsx`). Layouts are worked out wider than tall, and on a portrait screen `GameScreen` turns the game a quarter turn to fit; settings is never turned, and the win banner faces the winner.
- `src/ui/`: React Native components; the board is drawn with React Native Skia.
- `modules/orientation-lock/`: local Expo module (iOS) that stops the screen turning on iOS 26+, where `lockAsync` is no longer binding. Keep `ios.requireFullScreen` off: with it, iOS 27 puts the keyboard at right angles to the game on an iPad held upright. After changing it, run `npx pod-install`.
- `modules/app-icon/` and `plugins/with-alternate-icons.js`: on iOS, settings can keep the home screen icon light or dark instead of following the system. The plugin adds the two alternate icons from `assets/icon.png` and `assets/icon-dark.png`; elsewhere the choice is hidden.
- `plugins/with-game-category.js`: config plugin declaring the Android app a game, because Android 16+ tablets ignore the orientation lock of anything else.
- `src/platform/register*.ts`: app entry; the web variant loads Skia's CanvasKit first.
- `screenshots/`: Playwright screenshot tests of every board, player count and screen size (`npm run test:layouts`). After an intended layout change, run `npm run test:layouts:update` and look over the new images.
- `scripts/generate-brand.mjs`: draws the logo and renders all icons in `assets/` (`npm run brand`), drawn to the board's proportions and colours from `src/board/geometry.ts` and `src/ui/theme.ts`, so keep them in step. Never edit those images by hand.
- `scripts/store-screenshots.mjs`: takes the App Store screenshots in `docs/app-store-screenshots/`. Release steps are in `docs/app-store-guide.md`.
- `assets/nibbly-bits*.png`: the Nibbly Bits logo, copied from the `nibblybits` website repository.

Keep game rules and geometry free of React so they stay testable. Run `npm test`, `npm run typecheck` and `npm run lint`.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
