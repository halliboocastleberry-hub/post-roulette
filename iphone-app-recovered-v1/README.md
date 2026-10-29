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

## Full editor (added October 28, 2026)

The **Editor** tab (and the film button in the post editor) opens the same timeline editor as the website: photos and videos, trim/split/speed, original sound, voiceover, music with a rights check, text, stickers, filters, effects, transitions, 34 looks, 9:16/4:5/1:1/16:9, drafts and export. It runs in a web view from `src/studio/editorHtml.ts`, a single file generated from the website source with `npm run build:editor`. Finished videos and frames come back to the app, which saves them to Photos or opens the share sheet (`src/studio/bridge.ts`).

One extra package is needed before running: `npx expo install react-native-webview` (it picks the version that matches this Expo SDK and updates the lockfile). It is included in Expo Go, so the editor can be tried on an iPhone without an Apple Developer account:

```bash
npm ci
npx expo install react-native-webview
TZ=America/New_York npm test
npx expo start        # scan the QR code with the Expo Go app on the iPhone
```

Not yet verified on an iPhone: video export inside the web view (uses Safari's MediaRecorder), microphone voiceovers, saving to Photos, and very long videos (exports pass through the app in 512 KB parts held in memory; long vlogs should move to a native exporter next). The original Swift MP4 exporter is unchanged and still needs a custom native build.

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
