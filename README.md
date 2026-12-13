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
  - Each player's score and buttons sit at their edge of the screen, facing them. Player 1 is at the bottom and the others face them from across the table.
  - Every seat also has a small card listing all players' scores, facing that player, so nobody has to read scores upside down.
  - With 3 players on three different edges, the bottom player is centred on their edge.
  - The app uses whichever edges leave the biggest board. The long spiral always uses the long edges, with the second player, or the second and third, across the top. The nearly square "29", and the street board with 3 players, seat players at the short edges instead.
- **Progress fill** (on by default): colours each lane as the score grows.
- **Optional crib marker:** tap it to pass the crib.
- **Light, dark or system theme.**
- **Winning:**
  - The game ends at 121, with skunk (under 91) and double-skunk (under 61) callouts.
  - A running win tally is kept, and can be reset in Settings.
  - The loser of the last game gets the first crib.
- **The screen stays awake** during a game, and the game is saved automatically.

## Getting started

```bash
npm install          # also copies Skia's web runtime into public/
npx expo start       # then press i (iOS simulator), a (Android) or scan the QR code
npm run web          # run in a browser
```

The app uses only modules bundled with Expo SDK 58, so it should run in Expo Go. If Expo Go on your device is a different SDK version, make a development build instead: `npx expo run:ios`, `npx expo run:android`, or `npx eas-cli build --profile development`.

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

Before publishing, set your own bundle identifier and package name in `app.json` (currently `com.example.cribbageboard`), and replace the template icons in `assets/`. Build with EAS: `npx eas-cli build`.
