# TODO: shipping the app

For the App Store, follow [docs/app-store-guide.md](docs/app-store-guide.md). It has every remaining iOS step, including accounts, EAS setup, the listing text and screenshots.

## Google Play

Shared with iOS and already done: the app ID (`dev.nibblybits.cribbageboard`), icons, splash screen, `eas.json`, and the privacy policy and support pages (to be published with the website).

- [ ] Create a Google Play Console account (one-time fee).
- [ ] Test on a real Android phone, in both light and dark mode.
- [ ] Fill in the Play Console: store listing, content rating questionnaire and the Data safety form ("no data collected").
- [ ] Upload the Play Store icon, `assets/brand/play-store-icon.png`, and make the 1024 × 500 feature graphic.
- [ ] Take Android phone screenshots.
- [ ] `npx eas-cli@latest build --profile production --platform android`
- [ ] `npx eas-cli@latest submit --platform android`: needs a Google service account key. Google requires the first upload to be done by hand in the Play Console; a closed test with testers may also be required before a production release.

## Optional

- [ ] Set up over-the-air updates with `npx eas-cli@latest update:configure`.
