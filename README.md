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
