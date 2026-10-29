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

The browser studio imports selected photos/video clips, creates a styled post on spin, offers eight full-screen templates, edits text/effects/motion/clip timing, saves local drafts, transfers reusable template recipes, and exports photos or a silent video. MP4 availability depends on browser recording support; supported WebM fallback is labelled accurately. It is not native full-library Photos access. Photos and drafts are kept locally, and earlier drafts remain accessible in the retained /classic studio. Cloud sync, a public creator community, direct social posting, and automatic Metricool scheduling are not connected.

## Verification checkpoint — October 25, 2026

- Browser core: 6 passing checks.
- Native: TypeScript passes, 16 tests pass, iOS JS bundle exports, and the local encoder is discovered by Apple autolinking.
- Browser UI: a batch containing three valid photos and one invalid file preserved the three valid imports; a three-photo draft saved, survived reload, and reopened for editing; the MP4 export decoded in the browser at 1080 × 1920 with no media error (approximately 12 seconds).
- Native Swift compilation, Apple signing, installation, and physical iPhone verification remain outstanding. This repository does not contain an installable App Store product.
