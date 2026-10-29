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

## Timeline editor — October 28, 2026 (unpublished)

`web/editor.html` (`editor.js`, `editor.css`) is a phone-first timeline editor linked from the studio as **Full editor**. It uses the same post format, `drawPost()` renderer, 24 templates and device storage as the studio.

- Full-screen preview with a finger-scroll timeline and centre playhead; pinch or buttons zoom the timeline.
- Clips: add photos/videos, trim by dragging edges (video trims its start), split at the playhead, speed 0.25–4× for video, duplicate, replace, reorder, delete, per-clip frame (drag/pinch zoom, rotate, mirror), per-clip filters, per-cut transitions.
- Text and stickers as timeline bars: drag on the preview to place, pinch or corner handle to resize/rotate, fonts, weights, italic, colours, finishes, spacing, line height, opacity, entrance animation, split.
- Effects bar with start/end and strength; Looks swap the whole style while keeping clips, order and timing; 9:16, 4:5 and 1:1; caption with copy; undo/redo; drafts shared with the studio; silent MP4/WebM export and still frames.
- `roulette-render.mjs` gained one additive line: an optional per-clip `filter` (CSS filter functions only).

Checked in headless Chromium at 390, 820 and 1280 px: split/undo/redo, text, looks, a generated WebM clip imported, set to 2×, trimmed, played and exported as 1080×1920 MP4; no page errors. Not checked on a physical iPhone or in Safari.

### Editor update — sound, long videos, creator templates (October 28, 2026, unpublished)

- Sound: video clips keep their original sound (per-clip volume 0–200% and mute, master on/off); music and voiceover live on an Audio track with drag, trim, split, volume, fade in/out and mute. Voiceovers record from the microphone (or import a voice memo). Adding music requires confirming the user owns it, licensed it or has permission. Exports mix everything into the MP4/WebM.
- Long videos: clips import at full length (the per-clip cap is now one hour in `clipDurations`), photos up to 60 s, and the ruler switches to minute marks.
- 16:9 (`wide`, 1920×1080) joins 9:16, 4:5 and 1:1; text scales by the short side so it sizes correctly in every format.
- Ten creator templates (Get Ready With Me, Day in My Life, Before & After, POV, Top 3, Quote Card, Honest Review, Storytime, Channel Intro, Monetize Your Life) with new layouts; 34 templates total. Looks now use 15 typefaces (Google Fonts with fallbacks) and new photo motions (zoom out, punch, Ken Burns, tilt). Template previews use their own sample framing.
- Checked in headless Chromium: an 8-second clip with its own sound imported at full length; music was blocked until the rights box was ticked; the export decoded with an audio track (≈7.9 s, audible level); five new templates applied at phone width (Channel Intro switched to 16:9); no page errors. Not checked: microphone recording on a device, Safari/iPhone export, Google Fonts rendering (fonts are blocked in the test environment).

### Whole app together — October 28, 2026 (unpublished)

- The studio's bottom bar has an **Editor** tab, and the upload screen links to the full editor.
- Editor drafts save automatically about a second after each change once your own photos or videos are in, and right away with **Save** in the top bar. They include music and voiceovers. Reopening the editor offers **Continue** on the latest draft; all drafts are under **Drafts**.
- `scripts/build-embed.mjs` packs the editor into one HTML file for the iPhone app (`embed/editor.html` and `../iphone-app-recovered-v1/src/studio/editorHtml.ts`). Inside the app, exports go to Photos or the share sheet, the ✕ returns to the app, and photos from a spin open in the editor.
- Checked in headless Chromium: autosave, reload and Continue restored a 2-clip draft with edited text; the packed editor started in a simulated app web view, imported a handed-over photo, sent an export back in parts and closed; studio → Editor tab opened the editor. Web tests 16/16, build and artifact validation pass.
