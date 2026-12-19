# TODO: shipping the app

Steps still needed to publish to the App Store and Google Play.

## App identity

- [x] Set the app ID in `app.json` (`ios.bundleIdentifier` and `android.package`) to `dev.nibblybits.cribbageboard`. It can't change once the app is published.
- [ ] Confirm the display name (`expo.name`, currently "Cribbage Board") and the `slug`.
- [x] Replace the template icons in `assets/` (drawn by `npm run brand`).
- [x] Set up a splash screen (`expo-splash-screen` in `app.json`).
- [ ] Check the icon and splash screen on a real device, using a release build: development builds don't show the splash screen faithfully.

## Accounts

- [ ] Create an Expo account and run `npx eas-cli@latest login`.
- [ ] Join the Apple Developer Program (paid, yearly) for iOS builds on devices and App Store release.
- [ ] Create a Google Play Console account (one-time fee) for Android release.

## EAS setup

- [ ] Run `npx eas-cli@latest build:configure` to create `eas.json` with development, preview and production profiles, and link the project to EAS (this adds `extra.eas.projectId` to `app.json`).
- [ ] Decide how versions are managed: either bump `version` in `app.json` by hand, or set `"appVersionSource": "remote"` with `autoIncrement` in `eas.json` so EAS manages build numbers.
- [ ] Optional: set up over-the-air updates with `npx eas-cli@latest update:configure`.

## Test builds

- [ ] Register test iPhones with `npx eas-cli@latest device:create` and make a `preview` (internal distribution) build for friends to try.
- [ ] Test on a real iPhone, an iPad and an Android phone, in both light and dark mode.

## Store listings

- [ ] Write a privacy policy and host it at a public URL. The app collects no data (it only saves to the device), so it can be short.
- [ ] Fill in App Store Connect: description, keywords, category (Games › Board or Utilities), age rating and the App Privacy section ("Data not collected").
- [ ] Fill in the Play Console: store listing, content rating questionnaire and the Data safety form.
- [ ] Upload the Play Store icon, `assets/brand/play-store-icon.png`, and make the 1024 × 500 feature graphic.
- [ ] Take landscape screenshots at the sizes each store requires (iPhone, iPad and Android phone).

## Build and submit

- [ ] `npx eas-cli@latest build --profile production --platform all`
- [ ] `npx eas-cli@latest submit --platform ios`: uploads to App Store Connect, then release through TestFlight and App Review.
- [ ] `npx eas-cli@latest submit --platform android`: needs a Google service account key. Google requires the first upload to be done by hand in the Play Console; a closed test with testers may also be required before a production release.
