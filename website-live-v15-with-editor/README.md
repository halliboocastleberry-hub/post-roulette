# Post Roulette

## Project layout

- web/: full-screen browser studio, including the retained earlier studio at /classic.
- worker/: private hosted companion and session endpoint. The build embeds local assets.
- native/: Expo iPhone app source and local Swift MP4 encoder; see native/README.md for its verification limits.
- tests/: browser-independent shuffle, timeline, and reusable-template checks.

## Browser companion

```bash
npm test
npm run build
node scripts/validate-artifact.mjs
npm run dev
```

The browser studio imports selected photos/video clips, creates a styled post on spin, offers 24 distinct templates in a searchable gallery with full-screen previews, edits text/effects/motion/clip timing, saves local drafts, transfers reusable template recipes, and exports photos or a silent video. MP4 availability depends on browser recording support; supported WebM fallback is labelled accurately. It is not native full-library Photos access. Photos and drafts are kept locally, and earlier drafts remain accessible in the retained /classic studio. Creator templates can be saved to a signed-in account using the R2 BUCKET binding, shared in the community collection, and reused through a template link. Original media and captions are excluded from shared recipes. Photos and drafts remain device-local. The test Site keeps its existing owner-private access, so other creators cannot enter until access is deliberately opened. Direct social posting, creator payments, and automatic Metricool scheduling are not connected.

## Verification checkpoint — October 25, 2026

- Browser core and creator API: 13 passing checks, including selected-media retention, video trim bounds, ownership isolation, and shared-link revocation.
- Native: TypeScript passes, 16 tests pass, iOS JS bundle exports, and the local encoder is discovered by Apple autolinking.
- Browser UI: a batch containing three valid photos and one invalid file preserved the three valid imports; a three-photo draft saved, survived reload, and reopened for editing; the MP4 export decoded in the browser at 1080 × 1920 with no media error (approximately 12 seconds).
- Native Swift compilation, Apple signing, installation, and physical iPhone verification remain outstanding. This repository does not contain an installable App Store product.

## Creator update verification

- Added Photo spin (one photograph with the current look) and Auto Cut (the selected photos/clips in order, with a shuffled template and editable starting cut).
- Added 24 compositions, category/search controls, account sign-in, account templates, opt-in sharing, shared template links, and unshare/delete controls. Sharing does not change Site access.
- The browser gallery, single-photo preview, editor controls, and device-local custom template save/reopen have been checked.
- Import code now snapshots picker results on input/change, displays decoded moments before attempting device storage, times out stalled IndexedDB operations, reports per-file failures, and retries photo decoding through FileReader. The attempted mixed-file browser upload test was interrupted; this update has not been verified with the user's iPhone picker.
- Native app source was retained. These web changes do not establish a signed or device-tested iOS build.
