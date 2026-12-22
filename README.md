# Cribbage Board

A cribbage scoring board for iPhone, iPad and Android, for keeping score in a real game of cribbage. It doesn't play the card game.

Built with Expo (React Native + TypeScript), React Native Skia for the board, Reanimated and Gesture Handler for peg motion and dragging.

## Features

- **Two pegs per player**, like a real board. Scoring a hand leap-frogs the back peg past the front peg.
- **Score buttons: −1, +1 and +5.** Taps for the same player within 1.5 seconds count as one hand and move a single peg. The running total for the hand shows beside the score.
- **Drag pegs** with haptic ticks at each hole:
  - Drag the back peg past the front peg to score a new hand.
  - Drag the front peg to correct the current score.
  - The points being added or removed show beside the score as you drag.
- **Undo and redo for each player**, next to their score buttons. They step through that player's own hands and drags, including a win, and leave everyone else's score alone.
- **2 or 3 players.** Names are optional; unnamed players go by their peg colour, and Settings can clear all the names at once. Switching between 2 and 3 keeps the scores, wins and skunks.
- **Board layouts:**
  - Spiral: the elongated spiral board. Up one side, over the top, down the other side, a U-turn and up the middle to Finish.
  - Street: straight rows. It picks 4, 6 or 8 rows to fill the screen best.
  - "29": a curvy track shaped like the numerals 29.
  - Classic (2 players only): the traditional rectangular board of four straight rows of 30. Each player has the two rows on their side, and pegs out along the outside row and back along the inside one, twice round, to the game hole at the starting end. On the second lap the lane's colour shows the lap under way, over a stronger shade marking the first lap done. Skunk lines cross the whole board at each end. Switching to 3 players moves the board to Spiral.
- **One surface, made for the table:** the phone or tablet lies flat between players, who sit along its long edges. Phones stay in portrait with the game drawn sideways, while settings and the keyboard show upright in portrait. Tablets stay in landscape, with the game, settings and keyboard all the same way up. The whole screen is the board, with each lane tinted in its player's colour.
  - Each player's score and buttons sit at their edge of the screen, facing them, with players seated clockwise in turn order.
  - Every player's name, score and buttons are the same size. The size depends only on the screen, not on the board or the number of players.
  - Every seat also has a card, to the right of undo and redo (beside the name and score where a seat has two rows), listing all players' scores, games won and skunks, facing that player, so nobody has to read scores upside down.
  - Where the controls go depends on the board:

    | Board | 2 players | 3 players |
    | --- | --- | --- |
    | Spiral | Long edges: player 1 at the bottom, player 2 at the top | Player 1 at the bottom, player 2 at the top, player 3 at the right short edge |
    | Street | As for the spiral | Player 1 at the bottom, the others at the short edges, or seated as for the spiral if that makes the board bigger (as on tablets) |
    | Classic | As for the spiral, each beside their own track | Not offered |
    | 29 | Both players' controls are to the left of the upright 29: player 1's at the bottom, player 2's at the top, turned to face the top. Each takes two or three rows, whichever leaves room for a bigger board | As for the street board |

  - Seats at the short edges take one row on tablets. Phones are too narrow for that, so there they take two rows, above player 1's controls.
- **Progress fill:** each lane fills with its player's colour as the score grows.
- **Crib marker:** tap it to pass the crib. It passes clockwise around the table.
- **Skunk lines:** a double line after hole 60 and a single line after hole 90, drawn over the progress fill.
- **Light, dark or system theme.**
- **Winning:**
  - The win message faces the winner.
  - The game ends at 121, with skunk (under 91) and double-skunk (under 61) callouts.
  - With 3 players, the other two can play on for second place. Only the first win counts in the tally.
  - A running tally of wins and skunks is kept for each player. "1W 3S" means one win, and skunked three times, where a double skunk counts as two. Skunks are judged when the game is won, so playing on for second doesn't change them. The tally can be reset in Settings (tap outside the dialog to close it). It shows once someone has won.
  - The loser of the last game gets the first crib.
- **The screen stays awake** during a game, and the game is saved automatically.

## Getting started

```bash
npm install          # also copies Skia's web runtime into public/
npx expo start       # then press i (iOS simulator), a (Android emulator) or scan the QR code
npm run web          # run in a browser
```

The app is held in portrait on phones and landscape on tablets, and doesn't turn with the device. Lay it flat with a long edge facing each player. Recent versions of iOS ignore the usual orientation settings, so a small native module ([modules/orientation-lock](modules/orientation-lock)) holds the screen still. iPads no longer let an app turn the screen itself: an iPad held upright when the app opens starts in portrait, and stays in landscape from the moment it's turned. Before iOS 26 there's no such lock for iPads, so the screen turns with the device. On Android, a config plugin ([plugins/with-game-category.js](plugins/with-game-category.js)) declares the app a game, because Android 16 and later ignore the lock on tablets otherwise. The module isn't part of Expo Go: there, on iOS 27, the screen still turns.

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
  1. `npx eas-cli@latest login`, then `npx eas-cli@latest init` to link the project to your Expo account.
  2. `npx eas-cli@latest build --profile development --platform ios` (or `android`).
  3. Install the build from the link EAS gives you, then run `npx expo start` and open the project in the installed app.

An EAS build for a physical iPhone needs a paid Apple Developer account, and the iPhone must be registered with `npx eas-cli@latest device:create`. The app's bundle identifier is `dev.nibblybits.cribbageboard`.

### On your own iPhone or iPad with a free Apple ID

This builds a standalone copy of the app on your Mac and installs it on your own device, without a paid Apple Developer account. You need a Mac with Xcode and a cable for the device.

The free route has limits:

- **The app stops working after 7 days.** Plug the device in and build again to renew it. Installing over the top keeps your saved games; deleting the app first erases them.
- It installs only on devices you connect to your own Mac, and a free account can have at most 3 such apps at once.
- It can't use TestFlight or share the app with others. Both need the paid Apple Developer Program ($99 a year).

#### One-time Xcode setup

1. Open Xcode, go to **Settings → Accounts**, click **+**, choose **Apple ID** and sign in. Xcode creates a free **Personal Team** for you.
2. The app's ID is `dev.nibblybits.cribbageboard`, set as `ios.bundleIdentifier` in [app.json](app.json). If Xcode says it's registered to another team, use an ID of your own. Do it before your first install: changing it later makes iOS treat the app as a new app, and saved games won't carry over.

#### One-time setup on each iPhone or iPad

1. Connect the device to the Mac with a cable, unlock it, and tap **Trust** when it asks.
2. Turn on **Developer Mode**: **Settings → Privacy & Security → Developer Mode**. Restart the device when asked, then unlock it and tap **Turn On** to confirm. If the option isn't there, open Xcode's **Window → Devices and Simulators** with the device plugged in, and it will appear.

#### Build and install

With the device plugged in and unlocked, run this in the project folder:

```bash
npx expo run:ios --device --configuration Release
```

Pick your device from the list. The command generates the `ios/` folder, which is ignored by git and regenerated as needed, so don't edit it by hand. `--configuration Release` packs the JavaScript into the app so it runs on its own. Without it you get a debug build, which only works while `npx expo start` is running on your Mac.

**Before the first build, choose your signing team in Xcode** ([Expo's guide](https://github.com/expo/fyi/blob/main/setup-xcode-signing.md)). If you skip this, the build stops and asks you to set up signing.

1. If there's no `ios/` folder yet, create it with `npx expo prebuild --platform ios`.
2. Run `open ios/CribbageBoard.xcworkspace`. Use the `.xcworkspace` file, not `.xcodeproj`.
3. Click the blue **CribbageBoard** icon at the top of the left sidebar (press ⌘1 if the sidebar shows something else).
4. Under **TARGETS** (not **PROJECT**), select **CribbageBoard**, then open the **Signing & Capabilities** tab.
5. Tick **Automatically manage signing** and choose your team under **Team**. With a free Apple ID, it's your name followed by **(Personal Team)**. If it isn't listed, choose **Add an Account…** and sign in.
6. When the errors on that tab clear, run the build command above.

Running `npx expo prebuild` can clear the team, so check this tab again after using it.

**Adding a second device (an iPad, say):** the signing profile covers only the devices Xcode already knew about. Do the device setup above for the new device. Then, in `ios/CribbageBoard.xcworkspace`, choose the new device as the run destination at the top of the window and press **Run** (⌘R), or click **Register Device** / **Try Again** on the **Signing & Capabilities** tab if it offers one. Xcode adds the device to the profile, and the build command works for it from then on.

#### Trust the app on the device

The first time you open the app, iOS blocks it. Go to **Settings → General → VPN & Device Management**, tap your Apple ID under **Developer App**, and tap **Trust**. After that the app opens normally.

#### Troubleshooting

- **`Timed out waiting for all destinations matching the provided destination specifier to become available`** (xcodebuild error code 70): the log further down shows the device with `error:Developer Mode disabled`. Turn on Developer Mode, restart the device, and confirm the prompt that appears afterwards.
- **`Provisioning profile ... doesn't include the currently selected device`** (error code 65): the device isn't in the signing profile yet. See *Adding a second device* above. If Xcode still won't add it, go to **Xcode → Settings → Accounts**, select your Personal Team, click **Download Manual Profiles**, and try again.
- **Repeated "codesign wants to access key … in your keychain" popups:** enter your Mac login password (the one you use to unlock the Mac, not your Apple ID password) and click **Always Allow**, not **Allow**. The build signs many frameworks, so **Allow** asks again for each one. If your Mac password isn't accepted, your login keychain has an older password. In **Keychain Access**, find the **Apple Development** key under **login → Keys**, open **Get Info → Access Control**, and choose **Allow all applications to access this item**.
- **The signing tab says there are no devices, or the bundle identifier can't be registered:** for devices, plug in and unlock the phone, choose it as the run destination at the top of the window, then click **Try Again**. For the identifier, it belongs to another Apple team: choose the team that owns it, or set a different `ios.bundleIdentifier` in [app.json](app.json) and run `npx expo prebuild --platform ios`.
- **The device isn't listed:** unlock it, check that you tapped **Trust**, and check that Developer Mode is on.
- **Odd path or CocoaPods errors:** CocoaPods and Xcode build scripts sometimes break on folder paths with spaces, such as a project kept in iCloud Drive. iCloud may also try to sync the large `ios/` build folder. Clone the repo to a plain local folder, such as `~/dev/cribbage`, and build from there.

## Development

```bash
npm test             # unit tests for the scoring rules and board geometry
npm run typecheck
npm run lint
npm run test:layouts # screenshot tests of the layouts
```

The screenshot tests draw every board with 2 and 3 players on nine screens, from a small phone to a 13-inch iPad. They compare each with its reference image in `screenshots/`, and check that all players' controls are the same size and that nothing overlaps or runs off the screen. They use the web build, so fonts differ slightly from a real device. Screen sizes are listed in [screenshots/devices.ts](screenshots/devices.ts).

- Before the first run, get the browser with `npx playwright install chromium`.
- After an intended change, run `npm run test:layouts:update` to replace the reference images.
- Each run also writes `screenshots/gallery.html`, a grid of all the images for leaving feedback.
- Reference images are per operating system. The ones here are from macOS.

| Path | What it holds |
| --- | --- |
| `src/game/logic.ts` | Scoring rules: pegs, hand bursts, leap-frog, undo, wins, crib |
| `src/board/geometry.ts` | Board layouts as pure geometry (one unit = one hole spacing) |
| `src/state/` | Settings and the Zustand store, persisted with AsyncStorage |
| `src/ui/layout.ts` | Sets the control size for the screen and chooses which edges the controls use |
| `screenshots/` | Screenshot tests of the layouts |
| `src/ui/` | Screen, Skia board, player controls, settings sheet, win banner |

To add a board layout, write a function in `geometry.ts` that returns a centre line and the 120 hole positions along it, then add it to `BOARD_STYLES`. Lanes, the progress fill, skunk lines and hit-testing all come from that data.

## Logo and icons

The logo is a "C" made of the app's own cribbage track, drawn to the board's proportions and colours: red and blue pegs race round it to the game hole, each lane coloured up to its front peg and faintly tinted ahead. There are light, dark and tinted versions. On iOS, **Settings → App icon** can keep the home screen icon light or dark; **Automatic** uses the icon style set on the Home Screen, which can be light, dark or automatic. [scripts/generate-brand.mjs](scripts/generate-brand.mjs) draws it and renders every icon, so edit that script rather than the images, then run:

```bash
npm run brand        # needs Google Chrome
```

App icons, the splash images and the favicon go in `assets/`; SVG logos and the Play Store icon go in `assets/brand/`. The wordmark is set in Fredoka SemiBold (SIL Open Font License).

Icons, the splash screen and the screen orientation settings are built into the native app. If you already have an `ios/` folder, run `npx expo prebuild --platform ios` before building again. Then check the signing team in Xcode, as described in [Build and install](#build-and-install), because prebuild can clear it.

## Releasing

- App Store: follow [docs/app-store-guide.md](docs/app-store-guide.md). The store screenshots are in `docs/app-store-screenshots/`, taken by [scripts/store-screenshots.mjs](scripts/store-screenshots.mjs).
- Google Play: see [TODO.md](TODO.md).
- The privacy policy and support page are in the `nibblybits` website repository.

The Nibbly Bits logo in Settings (`assets/nibbly-bits*.png`) is copied from `design/logo/apps/` in that repository. Change it there, not here.
