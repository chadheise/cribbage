# Getting Cribbage Board onto the App Store

Checked on December 20, 2026 against the code and Apple's and Expo's documentation. This covers iOS and iPadOS. For Google Play, see [TODO.md](../TODO.md).

This is a brand new app, so there's no old listing to deal with. The app, web pages and screenshots are prepared. Part 1 can be done without an active Apple Developer membership. Part 2 needs one.

The bundle ID is `dev.nibblybits.cribbageboard`. You can't change it after uploading a build.

## What is already done

- [x] The type check, lint, unit tests and layout tests pass.
- [x] A Release build for the simulator succeeds with Xcode 27.3. Apple requires Xcode 26 or later.
- [x] The minimum iOS version is 16.4. Apple requires a target of iOS 13 or later.
- [x] The app icon is 1024 × 1024 with no transparency, and has dark and tinted versions.
- [x] The build includes a privacy manifest that declares no tracking and no collected data.
- [x] The version is 1.0.0, build 1.
- [x] `app.json` declares that the app uses no non-exempt encryption, which avoids a question on each upload.
- [x] `eas.json` has the build and submit profiles.
- [x] Settings links to the privacy policy and shows the Nibbly Bits logo.
- [x] Screenshots are taken for iPhone, iPad and both iPhone Duo displays.

## Part 1: Before you need the membership

### 1. Choose the App Store name

The name must be unique on the App Store, and **"Cribbage Board" is already used**, by at least two apps. Pick a different listing name. The name under the icon can stay "Cribbage Board", because that comes from `expo.name` in `app.json`.

Neither of these appeared in a US App Store search, but you can only confirm a name when you create the app:

- `Tabletop Cribbage Board`
- `Cribbage Board: Lay It Flat`

- [ ] Choose a name and one or two backups.

### 2. Publish the website changes

The privacy policy and support page are written in the `nibblybits` repository, in `src/content/projects/cribbageboard/docs/`. Pushing to its `main` branch publishes them.

- [x] Commit and push the changes, then confirm that both pages open:
  - `https://nibblybits.dev/cribbageboard/privacy/`
  - `https://nibblybits.dev/cribbageboard/support/`

Do this before submitting. The link in the app's settings goes to the privacy page, and Apple checks it.

### 3. Commit the app changes

- [x] Commit and push the app changes to the `app-store-prep` branch.
- [x] Merge that branch into `main`. EAS leaves out files that git ignores, such as `ios/`, and generates the native project itself.

### 4. Link the project to Expo

Pace Calc already uses your Expo account, `chadheise`. This app needs its own project there.

- [ ] In the project folder, run `npx eas-cli@latest init`. It creates the project and adds its ID to `app.json`. Commit that change.

### 5. Test on real devices

- [ ] Follow [the README](../README.md#on-your-own-iphone-or-ipad-with-a-free-apple-id) to install a Release build on an iPhone and an iPad. Regenerate `ios/` first with `npx expo prebuild --platform ios`, because the orientation settings have changed, then check the signing team in Xcode.
- [ ] On both, check the icon, splash screen, light and dark mode, and the two links in Settings.
- [ ] On both, try each choice in **Settings → App icon**. iOS shows a notice each time; check the home screen icon changes, and that **Automatic** follows the Home Screen's icon style.
- [ ] On the iPad, open the app while holding it upright. It should start in portrait, then stay in landscape once you turn it. Before iPadOS 26, the screen keeps turning with the iPad. Apple may review the app on an iPad.
- [ ] The app no longer requires the full screen on iPad, so also try it in a smaller window or beside another app.

### 6. Check the screenshots

The screenshots are in `docs/app-store-screenshots/`. Each folder has the spiral board, the 29 board, a three-player street board and a win. All are landscape, because that's how players see the board. You can upload up to 10 per size.

| Folder      | Size        | Needed for                                                                 |
| ----------- | ----------- | -------------------------------------------------------------------------- |
| `iphone`    | 2622 × 1206 | iPhone with Dynamic Island (medium display), which Apple lists as required |
| `ipad`      | 2752 × 2064 | iPad 13-inch display, required because the app supports iPad               |
| `duo-outer` | 2034 × 1398 | iPhone Duo, outer display                                                  |
| `duo-inner` | 2853 × 2007 | iPhone Duo, inner display                                                  |

From April 2027, Apple requires iPhone Duo screenshots for apps built with the iOS 27.1 SDK or later, which includes Xcode 27.3. Until then they're optional.

To retake them after a design change, start the simulators, make a Release build for the simulator, then run:

```bash
node scripts/store-screenshots.mjs path/to/CribbageBoard.app
```

That takes every set except the inner display. For that one, unfold the simulated iPhone Duo first, then add `duo-inner` to the end of the command. A UI test can unfold it by setting `XCUIDevice.shared.hinge?.angle = .pi`.

The iPad set was taken with the simulated iPad upright, then turned. In landscape, the three-player street board seats players 2 and 3 differently. To show that instead, choose Device > Rotate Left in the Simulator app before running the script with `ipad`.

- [ ] Review the screenshots and choose their order. The first ones matter most because they appear in search results.

### 7. Prepare the listing

Drafts to edit:

| Field                       | Limit          | Draft                                                                                                          |
| --------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| Name                        | 30 characters  | `Tabletop Cribbage Board`                                                                                      |
| Subtitle                    | 30 characters  | `Score real games, face to face`                                                                               |
| Keywords                    | 100 bytes      | `crib,peg,pegging,score,keeper,scorer,counter,skunk,29,card,game,two,three,player,pegboard,muggins`            |
| Promotional text (optional) | 170 characters | `Lay your iPhone or iPad between the players. Everyone gets a score and buttons facing them, on a real track.` |
| Category                    |                | Games (Board and Card), with Utilities as secondary                                                            |
| Price                       |                | Free                                                                                                           |
| Copyright                   |                | `[year] [your name]`                                                                                           |
| SKU (private, permanent)    |                | `cribbageboard-ios`                                                                                            |
| Support URL                 |                | `https://nibblybits.dev/cribbageboard/support/`                                                                |
| Marketing URL (optional)    |                | `https://nibblybits.dev/cribbageboard/`                                                                        |
| Privacy policy URL          |                | `https://nibblybits.dev/cribbageboard/privacy/`                                                                |

Description (4,000 characters maximum):

> Cribbage Board keeps score while you play with real cards. It replaces the wooden board, not the game.
>
> Lay your iPhone or iPad flat on the table. Each player's score and buttons sit at their own edge of the screen, facing them, so nobody has to read upside down.
>
> • Two or three players
> • Two pegs each, which leap-frog as you score
> • Tap to add points, or drag a peg along the track
> • Undo and redo for each player
> • Four boards: a spiral, straight rows, a track shaped like the number 29, and the classic four-row board for two players
> • Skunks and double skunks called out, with a running tally of wins
> • A crib marker that passes around the table
> • Light and dark appearance
> • Your game is saved automatically
>
> No account, no ads and no data collection. Works offline.

Notes for the reviewer:

> This is a scoreboard for a cribbage game played with physical cards. It does not deal cards or involve betting. No account is needed. Lay the device flat with a long edge facing you: on iPhone the game is drawn sideways on purpose, so that players sit along the long edges, and on iPad it is meant for landscape and stays there once turned. Tap +1 or +5 to score. The gear button opens Settings, which has the board styles, player names and privacy policy. The app works offline and collects no data.

- [ ] Finalize the text above.
- [ ] Choose the name, email and phone number that Apple should use for review questions.

### 8. Prepare your answers to Apple's questions

- **App privacy:** "No, we do not collect data from this app." Player names and scores stay on the device, and Apple doesn't count that as collection.
- **Age rating:** answer "No" or "None" throughout, provided that's still accurate. Expect 4+. Simulated gambling means betting or wagering, which this app doesn't have.
- **Third-party content:** No.
- **EU trader status:** you must declare whether you are a trader under the EU Digital Services Act. A free hobby app is often non-trader, but the decision is yours. Apple publishes a trader's contact details on EU listings.

## Part 2: With an active membership

### 1. Activate the membership

One membership covers all your apps, so renewing it for Pace Calc covers this one too.

- [ ] Before paying, recheck Apple's [upcoming requirements](https://developer.apple.com/news/upcoming-requirements/) and [screenshot sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).
- [ ] Renew as described in the Pace Calc guide (`pace-calc/docs/app-store-guide.md`). It costs US$99 a year in the United States. That guide also covers showing Nibbly Bits as the seller instead of your legal name.
- [ ] In App Store Connect, open Business. Accept any pending agreements and complete the EU trader declaration.

### 2. Create the app

- [ ] In Certificates, Identifiers & Profiles, register `dev.nibblybits.cribbageboard` with no extra capabilities. If Apple says it's unavailable, check whether your free Personal Team already registered it when you installed the app from Xcode.
- [ ] In App Store Connect, go to Apps > + > New App. Choose iOS, then enter your name, language, bundle ID and SKU.
- [ ] Copy the numeric **Apple ID** from the App Information page into `eas.json`:

  ```json
  "submit": {
    "production": {
      "ios": { "ascAppId": "1234567890" }
    }
  }
  ```

### 3. Build and upload

- [ ] From the project folder, run:

  ```bash
  npx eas-cli@latest build --platform ios --profile production
  npx eas-cli@latest submit --platform ios --profile production
  ```

  Sign in with your Apple account when asked, and let EAS create the certificate and profile.

- [ ] Wait for the build to finish processing, usually 10 to 15 minutes. Check your email for warnings from Apple.
- [ ] If you need to upload again, raise `ios.buildNumber` in `app.json` first. Each upload of a version needs a new number.

`eas submit` only uploads the build. It doesn't send the app for review.

### 4. Test with TestFlight

- [ ] Add yourself as an internal tester and install the build from TestFlight on an iPhone and an iPad. Play a full game in airplane mode, and check that the screen stays still when the device is nudged or turned. This is the exact build that Apple will review.

### 5. Complete the listing and submit

- [ ] Enter the listing text, URLs, screenshots, category, copyright, review contact and reviewer notes.
- [ ] Complete App Privacy and publish the answers.
- [ ] Complete the age rating questions, price and country availability.
- [ ] Select the uploaded build.
- [ ] Choose **Manually release this version** to control the launch date.
- [ ] Open the support and privacy links in a private browser window to confirm they work.
- [ ] Click **Add for Review**, then **Submit for Review**.

### 6. After review

- [ ] **If approved:** release it and install it from the store. In the `nibblybits` repository, edit `src/content/projects/cribbageboard/index.md`: remove `comingSoon: true` and add the App Store link under `links`.
- [ ] **If rejected:** read the message in App Store Connect. You can reply there, and listing problems can often be fixed without a new build.
- [ ] Turn on automatic membership renewal. If the membership lapses, your apps are removed from the store.

The likeliest objections are guideline 4.3 (spam), because there are many cribbage scoreboards, and questions about the sideways layout. If Apple raises either, point to the controls that face each player, the three board shapes, three-player seating, peg dragging and the reviewer notes above.

## Sources

- Apple: [enrollment](https://developer.apple.com/programs/enroll/), [upcoming requirements](https://developer.apple.com/news/upcoming-requirements/), [review guidelines](https://developer.apple.com/app-store/review/guidelines/), [app privacy](https://developer.apple.com/app-store/app-privacy-details/)
- App Store Connect: [screenshots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/), [EU trader status](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)
- Expo: [submitting to the App Store](https://docs.expo.dev/submit/ios/), [app versions](https://docs.expo.dev/build-reference/app-versions/), [app config](https://docs.expo.dev/versions/v58.0.0/config/app/)
