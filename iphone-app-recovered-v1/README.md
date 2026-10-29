# Post Roulette — native iPhone source

The iPhone app is the primary product. The hosted web studio is its testable browser companion. This folder contains source, not an installable or signed iPhone binary.

## Implemented

- Full-screen Spin and swipeable Templates views, with eight bundled looks.
- Native full/limited Photos permission handling, selection changes, camera-roll shuffle without immediate repeats, and manual photo selection.
- Manual imports preserve readable photos when another selection fails.
- Automatic styled posts and sequences of up to six photos.
- Local drafts and local photo copies; saving a library-based draft copies its photos into the app.
- Text layers, stickers, four font families, text styling, framing, timed effects, photo and text motion, transitions, and photo sequence ordering.
- PNG export and a silent MP4 source pipeline: render frames at 24fps and encode with the local Swift AVFoundation module. MP4 output is written to Documents/exports and offered through the share sheet.
- Opt-in local reminders with quiet hours, snooze, pause, and frequency controls.

## Verified on October 25, 2026

- TypeScript check passed.
- All 16 tests passed under America/New_York, including photo shuffle, multi-photo timing, reminder opt-out, daylight saving, quiet hours, and deduplication.
- The iOS JavaScript/Hermes export completed with 913 modules and bundled assets.
- Expo Apple autolinking resolves PostRouletteRendererModule and its podspec.
- Swift compilation, MP4 encoding on a phone, photo permissions, share extension behavior, and notifications have NOT been verified on an iPhone. No signed .ipa or TestFlight build exists from this environment.

## Run and build

Requires Node and npm. Install the exact lockfile dependencies:

```bash
npm ci
npm run typecheck
TZ=America/New_York npm test
npm run export:ios
```

A Mac with Xcode and Apple signing is needed for `npm run ios`. A configured Expo account can alternatively create a signed cloud build using the included eas.json. The bundle identifier is com.hallicastleberry.postroulette; its Apple registration is not verified. The local MP4 module needs a custom native build and is unavailable in Expo Go. Add or change native files before generating the iOS project; regenerate/install pods after native module changes.

## Release work remaining

1. Build and sign the native app, install it on an iPhone, and verify the real permission, selection, animation, draft, notification, and export flows. Specifically check exported frame orientation, timing, text, transitions, memory use, and share-sheet saving.
2. Native video import/trimming is not implemented. This source uses still photos for multi-photo motion videos; the web companion also accepts video clips.
3. Creator accounts, a public template community, native template publishing, account recovery, and cloud draft sync are not connected. The web companion can save and transfer template recipes locally.
4. Automatic captions from an AI service and direct social publishing/Metricool scheduling are not connected. The Metricool affiliate link opens that service and does not transfer a post.
5. Complete privacy disclosures, final store assets, accessibility testing, production share-extension validation, and App Store submission.

Photos and drafts are stored on the device; they are not cloud backups. Uninstalling the app or clearing its data can remove them. Reminders are off until explicitly enabled and use a bounded local schedule refreshed when the app opens. No server notifications or indefinite background business automation is configured.

The app source is also tracked in the existing Post Roulette source repository under native/ so future work can resume from the saved source.
