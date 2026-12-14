# Cribbage Board

A cribbage scoring board for iPhone, iPad and Android, for keeping score in a real game of cribbage. It doesn't play the card game.

Built with Expo (React Native + TypeScript), React Native Skia for the board, Reanimated and Gesture Handler for peg motion and dragging.

## Features

- **Two pegs per player**, like a real board. Scoring a hand leap-frogs the back peg past the front peg.
- **Score buttons: −1, +1 and +5.** Taps for the same player within 1.5 seconds count as one hand and move a single peg. The running total for the hand shows under the score.
- **Drag pegs** with haptic ticks at each hole:
  - Drag the back peg past the front peg to score a new hand.
  - Drag the front peg to correct the current score.
- **Undo** reverts the last hand or drag, including a win.
- **2 or 3 players.** Names are optional; unnamed players go by their peg colour.
- **Board layouts:**
  - Spiral: the classic elongated board. Up one side, over the top, down the other side, a U-turn and up the middle to Finish.
  - Street: straight rows. It picks 4, 6 or 8 rows to fill the screen best.
  - "29": a curvy track shaped like the numerals 29.
- **One surface, made for the table:** the app runs in landscape with the phone lying flat between players. The whole screen is the board, with each lane tinted in its player's colour.
  - Each player's score and buttons sit at their edge of the screen, facing them, with players seated clockwise in turn order.
  - Every seat also has a card listing all players' scores, facing that player, so nobody has to read scores upside down.
  - Where the controls go depends on the board:

    | Board | 2 players | 3 players |
    | --- | --- | --- |
    | Spiral | Long edges: player 1 at the bottom, player 2 at the top | Player 1 at the bottom, player 2 at the top, player 3 at the right short edge |
    | Street | Long edges, with smaller controls so the board fills more of the screen | Player 1 centred at the bottom, the others at the short edges (long edges on small phones) |
    | 29 | The 29 stands upright between players at the long edges, with a column of controls either side, on each player's right: name and score, then buttons, then the score card. Player 2's column is turned to face the top | As for the street board |
- **Progress fill:** each lane fills with its player's colour as the score grows.
- **Optional crib marker:** tap it to pass the crib. It passes clockwise around the table.
- **Light, dark or system theme.**
- **Winning:**
  - The game ends at 121, with skunk (under 91) and double-skunk (under 61) callouts.
  - A running win tally is kept, and can be reset in Settings.
  - The loser of the last game gets the first crib.
- **The screen stays awake** during a game, and the game is saved automatically.

## Getting started

```bash
npm install          # also copies Skia's web runtime into public/
npx expo start       # then press i (iOS simulator), a (Android emulator) or scan the QR code
npm run web          # run in a browser
```

The app is locked to one landscape direction (it doesn't flip when the phone turns), so turn the device sideways or lay it flat once it loads.

### On your phone with Expo Go

The app uses only modules bundled with Expo SDK 58, so it runs in Expo Go without a native build.

1. Install **Expo Go** from the App Store or Play Store. It must support SDK 58.
2. Run `npx expo start` in the project folder.
3. Scan the QR code in the terminal: with the Camera app on iPhone, or from inside Expo Go on Android.
4. The phone and computer must be on the same Wi-Fi network. If they can't connect (a guest or work network, say), use `npx expo start --tunnel`.

Saved changes reload on the phone automatically.

### On your phone with a development build

Use a development build if your Expo Go is a different SDK version, or once the app adds a library that Expo Go doesn't include.

- **Locally, with the phone connected by cable:** `npx expo run:ios --device` (needs Xcode) or `npx expo run:android --device` (needs Android Studio and USB debugging turned on).
- **In the cloud with EAS, no Xcode needed:**
  1. `npx eas-cli@latest login`, then `npx eas-cli@latest build:configure` to create `eas.json`.
  2. `npx eas-cli@latest build --profile development --platform ios` (or `android`).
  3. Install the build from the link EAS gives you, then run `npx expo start` and open the project in the installed app.

An iOS build for a physical iPhone needs a paid Apple Developer account, and the iPhone must be registered with `npx eas-cli@latest device:create`. Set your own bundle identifier first (see [TODO.md](TODO.md)).

## Development

```bash
npm test             # unit tests for the scoring rules and board geometry
npm run typecheck
npm run lint
```

| Path | What it holds |
| --- | --- |
| `src/game/logic.ts` | Scoring rules: pegs, hand bursts, leap-frog, undo, wins, crib |
| `src/board/geometry.ts` | Board layouts as pure geometry (one unit = one hole spacing) |
| `src/state/` | Settings and the Zustand store, persisted with AsyncStorage |
| `src/ui/layout.ts` | Chooses which screen edges the controls use so the board is as large as possible |
| `src/ui/` | Screen, Skia board, player controls, settings sheet, win banner |

To add a board layout, write a function in `geometry.ts` that returns a centre line and the 120 hole positions along it, then add it to `BOARD_STYLES`. Lanes, the progress fill, skunk lines and hit-testing all come from that data.

## Releasing

See [TODO.md](TODO.md) for the steps still needed before the app can ship to the App Store and Google Play.
