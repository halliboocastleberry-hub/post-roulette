# Post Roulette — complete project handoff

Prepared October 26, 2026, America/New_York, for Halli Castleberry and the next assistant/developer.

## Start here

Post Roulette is Halli Castleberry’s content-creation product. It helps people turn the photos and videos they already have into something worth posting: allow or upload media, spin to find a moment, keep spinning or choose manually, apply a strong editable template, add a caption, preview, save a draft, and export.

**The native iPhone app is the primary product. The hosted website is a browser companion and a way to test the idea. They are separate implementations, with different feature coverage and version numbers. Preserve both.** The latest request is a handoff, not authorization to redesign, publish, connect social accounts, or send posts.

Read this document before making changes. It supersedes older recovery notes where the newer verified source differs. Do not ask Halli to explain the concept again, replace the project with a generic caption generator, or call a website an installed iPhone app.

### What is included in the accompanying ZIP

| Folder/file | What it contains | Authority |
| --- | --- | --- |
| `website-published-v15/` | Complete source snapshot, assets, tests, scripts, native source as tracked, and generated deployment files for saved website version 15 | Exact published Git commit |
| `iphone-app-recovered-v1/` | Standalone native source version 1.0.0, including the recovered Swift encoder, podspec, corrected ignore rules, and recovery note | Exact available native recovery working tree; includes changes not committed in its original checkout |
| `website-unpublished-working-copy/` | Available web work extending roulette to single photos **or videos**, with upload-first presentation | Unpublished working source; not the deployed website |
| `02_WEBSITE_AUTHORED_CODE.md` | Full authored website files, each in a labeled code block | Published version 15 |
| `03_IPHONE_APP_AUTHORED_CODE.md` | Full authored native source, including both recovered exporter files | Recovered native version 1.0.0 |
| `04_UNPUBLISHED_WEB_AUTHORED_CODE.md` | Full authored files from the unpublished web working copy | Preserve and review before merging |
| `05_UNPUBLISHED_WEB_VS_V15.patch` | Authored-file differences between the published and working web copies | Review aid; excludes generated bundles |
| `06_VERIFICATION_AND_PROVENANCE.json` | Source identifiers, export boundaries, and fresh check results | Handoff evidence |
| `07_TEMPLATE_CATALOG.json` | Exact 24-template web catalog and eight native looks | Extracted from the included source |
| `FILE_MANIFEST.json` | Paths, sizes, and SHA-256 hashes of packaged files | Export integrity |

Generated worker bundles, the dependency lockfile, fonts, and photographs are included as their actual files. They are not duplicated into the authored-code Markdown appendices. There is no signed iPhone binary, TestFlight invitation, App Store release, personal camera-roll backup, or browser draft database in this package.

## 1. Product, audience, and intended experience

For creators, people with unused camera-roll content, busy people who intend to create but forget to follow through, and small-business owners who need an easier path from a moment to a post. The original idea is content discovery and creation together, with an element of surprise.

The intended short workflow:

1. Start with a prominent upload/Photos-access entry. Support the phone experience and a laptop companion.
2. On iPhone, explain full or selected-photo access and respect the choice. On the website, import only files the user chooses; a web picker is not permission to roam the entire camera roll.
3. Roulette surfaces a permitted moment. Keep spinning until one feels right, or choose directly.
4. Keep photo/media roulette and template shuffling distinct. Changing the look must not unexpectedly replace a carefully selected Auto Cut sequence.
5. A single photo can become a six-second styled motion video. Auto Cut can make an editable sequence from selected media.
6. Edit the actual result: words, fonts, colors, layout, effects, motion, clip timing, and caption.
7. Preview, keep a draft, export/download, or open the device’s sharing options.
8. For now, manually upload the exported post and caption to Metricool or a social platform. Scheduling and direct posting are future integrations.

The desired result is a useful, strong content-creation tool with full-screen, CapCut-like presentation and varied motion. It should feel modern and creative. A few recolored cards or a small caption form do not meet the brief.

## 2. Website, app, links, and exact checkpoints

| Item | Current verified information |
| --- | --- |
| Website / private test URL | https://post-roulette-halli.halliboo-castleberry.chatgpt.site |
| Earlier retained studio | https://post-roulette-halli.halliboo-castleberry.chatgpt.site/classic |
| Project/Site ID | `appgprj_6acee09d1c9c819186ab39ac24308123` |
| Latest saved website version at export | **15** |
| Exact published source commit | `1918c9f1b7f5b2d511ec8b46c2cc61495e0b804f` |
| Saved version ID | `appgprj_6acee09d1c9c819186ab39ac24308123~appgver_f056d482f6208191a3a3e12e669ee0ce` |
| Deployment ID | `appgdep_6adf9f02f1888191bdbcf260ee91f696` |
| Deployment verification | `succeeded`, October 26, 2026, 18:44:43 UTC / 2:44:43 p.m. New York time |
| Audience | Owner-private; no external visitors configured at export |
| Native source/package version | **1.0.0**; this is not website version 15 |
| Native bundle identifier | `com.hallicastleberry.postroulette`; Apple registration not verified |
| Native URL scheme | `postroulette` |
| Metricool affiliate link | https://i.mtr.cool/PostRoulette |

Claude may not be able to open the private website. The source and assets in the ZIP are the continuation materials; a website link alone does not transfer the editable project or hosting access. Do not change the audience merely to make a handoff easier.

Earlier website checkpoints retained in the project history include version 14 at `6de623eb34df44feca21c86fac1f53f383a0992d` and version 13 at `35341bea54d293e19922124d24e6fccc3c8c13b0`. Older notes mentioning version 13 or 14 describe historical states. The export uses version 15 as the published baseline.

## 3. What exists now: website

### Published version 15

The inspected source contains:

- A full-screen dark studio with Spin, Templates, Drafts, editing sheets, export preview, and menu/account controls; responsive phone and larger-screen layouts.
- Browser-selected photo and video imports, media thumbnails, selection controls, and bundled sample images.
- **Photo spin**, which selects a single still photograph, and **Auto Cut**, which keeps the chosen photo/video sequence in order while shuffling a look.
- A shuffled media bag that exhausts its current pool before repeating and avoids an immediate repeat when possible. Pool changes discard unavailable selections.
- **24 distinct template compositions**, category/search controls, and full-screen previews.
- Editing for main text and added layers/stickers; font/style/color choices; placement, scale, rotation, opacity, and layer order; framing and crop controls; brightness/effect strength; photo/text movement; transitions; clip order, duration, and video trim controls; undo/redo.
- Story, feed, and square outputs: 1080×1920, 1080×1350, and 1080×1080 respectively in the web renderer.
- Editable captions, copying, and built-in caption suggestions. No image-understanding or external AI caption service is connected.
- Device-local media, drafts, and saved template recipes in IndexedDB; reopening and deleting drafts; JSON template export/import.
- JPEG photo export, silent video export using browser recording capabilities, downloadable results, video playback preview, and native sharing when the browser supports it. MP4 is selected when supported; otherwise a supported WebM format is labeled. This is not a universal MP4 guarantee.
- A signed-in creator-template API and UI, with R2-backed personal templates, opt-in community sharing, links, and unshare/delete controls. Account template recipes exclude the source media and caption; user-entered reusable template text/layers are part of a shared recipe and must be reviewed by the creator.
- ChatGPT-hosted sign-in/session plumbing. The project’s private audience still prevents arbitrary creators from entering. Account-template source and mocked API tests do not establish a publicly tested community.
- The older studio remains at `/classic`, keeping its earlier interface and local-draft path available.
- A web app manifest, icon, service worker source, and reduced-motion handling. A home-screen web experience is distinct from the native app.

### Important gaps in the published source

The published studio initializes `creationMode` to `autocut`. Its Photo spin filters out videos. That differs from Halli’s latest upload-first, single-photo-or-video roulette request. A separate working copy addresses this; it must not be described as already deployed.

Photo-spin output uses the current template’s duration, so a universal six-second single-photo result is not enforced across every published template. The working copy adds that rule for roulette.

Imported media and drafts remain on that device/browser. Clearing site data can remove them. Account template syncing does **not** mean media or draft syncing.

There are no connected social-publishing APIs, automatic Metricool transfer, paid subscriptions, billing entitlements, creator payouts, or connected image-recognition service in the inspected implementation. No native mobile video-import feature should be inferred from the web’s clip support.

### Unpublished web working copy

The separate preserved working copy adds `makeRoulettePost`, a default single-media roulette mode, direct photo/video selection behavior, upload-first presentation, and six-second single-photo roulette output. A video’s initial cut is bounded by its duration, up to six seconds. Auto Cut and separate look shuffling remain available.

Its 16 logic checks pass in this handoff session, including video roulette, six-second photo output across all templates, and respecting a changed media pool. It is an **unpublished source snapshot** with uncommitted changes, not a new saved version or live URL. Its README is older than some of its code. Its generated bundles may not match its current authored files; rebuild after review. Review its changes against version 15, because the working copy also lacks a small published `/api/session` field and contains older documentation. Do not replace the published tree wholesale without reconciling those differences.

## 4. What exists now: original native iPhone app

The recovered Expo/React Native app is version 1.0.0. Its current source contains:

- Full-screen Spin, swipeable Templates, Drafts, and Reminders tabs.
- Full/limited Photos permission handling, selected-library changes, permission refresh on return to the app, and safeguards for revoked or unreadable assets.
- Camera-roll photo roulette without immediate repeats; manual photo import; a camera entry; incoming image-share handling in source/configuration.
- A styled post produced from the selected photo; eight bundled looks; certain looks create sequences of up to six photos.
- Multi-layer text and stickers, four font families, slim/regular/bold and italic options where supported, spacing, colors, text treatments, rotation, opacity, layer order, crop/framing, photo effects, effect timing, separate photo/text motion, sequence ordering, and transitions.
- 4:5 feed, square, and 9:16 story ratios; editable video length from 3 to 30 seconds in the editor.
- Local drafts and local copies of photos used in saved library-based drafts. Storage uses AsyncStorage plus app file storage.
- PNG export and a **source implementation** of silent MP4 export: render frames at 24 fps, encode them through a custom Swift AVFoundation module, retain the file, and open a sharing sheet.
- Optional local reminders: off until enabled, selected weekdays/frequency, quiet hours, snooze, pause, done-for-today behavior, silent notifications and no badge clutter by default. The bounded schedule is refreshed when the app opens; this is not server-side, indefinite background automation.
- Metricool affiliate entry with disclosure and an explicit manual-export/manual-upload workflow.

### Native work still unfinished or unverified

- There is **no signed `.ipa`, TestFlight link, installed device build, or App Store release** included or verified.
- Apple signing, Expo project/account connection, Swift compilation, and physical iPhone tests remain necessary.
- The native app has **eight** looks. The web has **24**. The request for at least 20 varied editable templates has not yet been carried into this native source.
- Native video-clip import/trimming is not implemented. Its motion videos currently use still photos. Incoming share support is configured for images and needs real-device validation.
- Native creator accounts, community publishing, cloud draft sync, AI-generated captions, direct social posting, and automatic Metricool scheduling are unfinished.
- Validate camera/Photos prompts, limited-access updates, import reliability, render orientation, timing, transitions, memory/performance, share-sheet saving, local data retention, and notifications on a real iPhone.
- The local Swift MP4 module needs a custom native build; Expo Go cannot provide it.

## 5. Design and layout decisions to preserve

**Overall direction:** sleek black, modern, robot-inspired creative studio, with motion, depth/3D perspective, full-screen CapCut-like templates, a camera entry in the header, upload first, a clear drafts area, and practical phone controls. The native app should feel like the product, with the website useful for testing and laptop work.

Halli explicitly disliked old-fashioned, boring templates and a tiny selection of nearly identical looks. She asked for at least 20 genuinely different templates, stronger effects and motion, more colors and fonts, editable timing/text, and support for uploaded videos as well as photos. Green, brown, and tan must not limit the template palette. Keep the dark studio shell and allow the content templates to vary.

The recovered implementation uses lime as a shell accent, with lilac and coral supporting colors. These are implementation values, not proof of a separately approved formal brand guide:

| Use | Current source colors |
| --- | --- |
| Web background | `#080a0b` |
| Web surface / primary ink | `#111718` / `#f7f7ef` |
| Web muted text | `#a7b3ad` |
| Shared lime accent | `#c5ff63` |
| Native background / panels | `#090b0c`, `#16191c`, `#22272b` |
| Native text / muted / borders | `#f6f7f3`, `#a7b0b1`, `#30373b` |
| Native lilac / coral | `#c3afff`, `#ff907c` |

Typography: Inter for modern sans-serif, Playfair Display for editorial serif, Space Mono for monospaced looks, Dancing Script for script. The web carries local font assets; the native app uses the corresponding Expo Google Fonts packages. The retained classic web studio uses DM Sans and Playfair Display, with an older cream/coral/lilac design. Preserve it as a legacy destination, not the current design target.

Keep media roulette separate from template shuffle. Auto Cut must retain selected moments in order when the template changes. All template results remain editable. Avoid forcing a user to restart after choosing media. Motion should respect Reduce Motion. Remove the dependency on music for making a post: current exports are silent, and music was previously requested removed because of platform concerns.

No standalone final custom Post Roulette logo file was recovered. The sources include typographic branding, marks, icons and an app icon. Do not invent a historical approved logo or replace another brand’s logo to fill the gap.

## 6. Names, wording, and copy to retain

### User-established product and marketing wording

- **Post Roulette** — canonical name. Occasional voice-transcription variations do not establish a rename.
- **“There’s unclaimed money in your camera roll.”**
- **“Monetize your life.”**
- **“Don’t forget that content.”**
- Earlier personal-site description: “There’s unclaimed money in your camera roll. Explore a content-creation project made to help you turn a moment into your next post.”

“Monetize your life” is positioning, not a promise that the present prototype earns or distributes money.

### Existing interface wording, preserved as source copy

These lines exist in the recovered product/site materials; their presence is not evidence that Halli separately approved every line as a final tagline:

- “Creative Autopilot”
- “Your content. Our next move.”
- “Your moments. A whole new look.”
- “Load your photos. Find your moment. Make something worth posting.”
- “Your next post is in there.”
- “Your next post. One spin away.”
- “Your life. Remixed.”
- “Let the machine pick.”
- “Your moments, remixed into your next move.”
- “Make a 6-second photo video”
- “Create here. Schedule with Metricool.”
- Native reminders: “A little follow-through” and “Your moments. A gentle nudge.”

Existing caption suggestions include “Some moments deserve to leave the camera roll. ✨”, “A little piece of life, worth sharing. ✨”, “Life lately. Keeping the good parts.” and “The everyday deserves a little spotlight.” These are built-in suggestions, not AI image analysis or a complete approved social campaign. No definitive brand hashtag set was recovered; do not invent one and call it previously approved.

### Exact 24-template web catalog

| Name | Category | Distinct layout |
| --- | --- | --- |
| Main Character | Bold | Full-frame |
| After Hours | Cinematic | Spotlight |
| Soft Sunday | Lifestyle | Polaroid |
| Life in Frames | Collage | Filmstrip |
| The Cover | Editorial | Magazine |
| Golden Hour | Lifestyle | Window |
| Next Chapter | Bold | Poster |
| The Details | Business | Split |
| Photo Booth | Collage | Contact sheet |
| Weekend Receipt | Lifestyle | Ticket |
| Soft Notes | Editorial | Letter |
| Product Drop | Business | Ribbon |
| Three of a Kind | Collage | Triptych |
| Night Drive | Cinematic | Letterbox |
| Scrapbook Club | Collage | Scrapbook |
| Breaking My News | Editorial | Newspaper |
| In My Orbit | Lifestyle | Circle |
| Double Take | Bold | Duotone |
| The Gallery | Editorial | Gallery |
| Quick Cut | Bold | Countdown |
| Brand Story | Business | Brand |
| Memory Stack | Collage | Stack |
| Less, but Better | Editorial | Minimal |
| Neon Signal | Cinematic | Neon |

Native eight-look catalog: Main Character, Soft Sunday, The Cover, Golden Hour, Something Coming, After Hours, Life in Frames, The Details. “Something Coming” is a native/earlier look; do not silently delete it when porting the web catalog. Earlier classic cards also include “A Little Wisdom.” Full template headlines, tags, timings, colors and layer definitions remain in the source and `07_TEMPLATE_CATALOG.json`.

## 7. Business ideas and planned integrations

- The original social targets were Instagram, Facebook, TikTok and X, with scheduling through Metricool.
- Halli wanted three paid offerings named **Pro**, **Creator**, and **Business**, differentiated by useful features. No final pricing, quotas, entitlements, billing provider or approved feature matrix was recovered. Preserve the names as planning, not existing subscriptions.
- Save/sign-in/drafts and phone support were requested early. Later requests added signed-in creator template saving/sharing, a more substantial template ecosystem, and editable Auto Cut output.
- Phone share-to-app is a product goal. Image-share handling exists in native source/configuration, but production behavior remains a device test.
- Future AI captioning must be a real integration with accurately described capabilities. Current caption ideas are built in.
- Metricool affiliate link: **https://i.mtr.cool/PostRoulette**. Retain a clear disclosure, such as the existing “I may earn a commission if you purchase through this link.” The link is not an authenticated scheduling connection.
- Creator payments/payouts and automatic scheduling are not implemented. The current request authorizes only a handoff; it does not authorize external publishing, account changes, or new spending.

## 8. Tools, languages, architecture, and how to run

### Browser companion

HTML, CSS, JavaScript ES modules, Canvas 2D, IndexedDB, MediaRecorder, browser sharing/clipboard APIs, Node.js scripts and Node’s built-in test runner. Cloudflare Worker-style hosted server code and an R2 `BUCKET` binding support creator template records. This browser implementation does not use React or CapCut’s engine.

Important authored files:

- `web/index.html`, `web/roulette.css`, `web/roulette.js`: current full-screen interface and orchestration.
- `web/roulette-core.mjs`: 24 templates, shuffle bag, post creation, timing and recipe validation.
- `web/roulette-render.mjs`: shared preview/export drawing and output dimensions.
- `web/roulette-media.mjs`: selected-file snapshot and photo decoding.
- `web/roulette-store.mjs`: IndexedDB media/draft/recipe storage with timeouts.
- `web/roulette-community.mjs`: account templates, gallery, sharing/link UI.
- `worker/template-api.mjs`, `worker/handler.js`: template storage/session API and routing.
- `web/classic.html`, `web/app.js`, `web/studio.js`, `web/style.css`: retained earlier studio and its draft path.
- `scripts/compile-worker.mjs`: embeds web assets and authored API code into generated `worker/index.js`.
- `scripts/build.sh`: copies the generated worker and hosting manifest into `dist/`.
- `.openai/hosting.json`: existing project identity and R2 binding; keep it for this hosted project.

From the website folder:

```bash
npm test
npm run build
node scripts/validate-artifact.mjs
npm run dev
```

`npm run build` rewrites generated `worker/index.js` and `dist/`; make authored changes in `web/`, `worker/handler.js`, and `worker/template-api.mjs`, then rebuild. Do not edit only the generated files. Follow the target host’s rules before deploying; the source package does not include account credentials or hosting permissions.

The hosted session API relies on trusted `oai-authenticated-*` headers and ChatGPT sign-in routes supplied by its current hosting environment. If moving to a different host, implement an appropriate trusted authentication layer and storage binding. Copying the code does not provision those services.

### Native app

Expo / React Native with React, TypeScript/TSX, AsyncStorage, Expo Photos/media-library/image-picker, file system, sharing, notifications, haptics, fonts, gradients, clipboard, view capture, sliders and date/time controls. The custom iOS encoder is Swift with AVFoundation/CoreVideo/UIKit and a CocoaPods specification. Exact dependency versions and lockfile are included; the package currently declares Expo `~58.0.19`, React `19.3.0`, React Native `0.88.0`, and TypeScript `~6.0.3`. These are recorded source values, not a recommendation to upgrade.

From `iphone-app-recovered-v1/`:

```bash
npm ci
npm run typecheck
TZ=America/New_York npm test
npm run export:ios
```

The package also defines `npm start` and `npm run ios`. A Mac/Xcode with Apple signing, or the intended Expo/EAS build setup and signing, is needed for an installable iPhone build. `eas.json` contains development, preview/internal and production profiles. No usable signing account, signing secrets or installable build is included. Do not ask Halli to paste passwords or signing secrets into a chat.

## 9. Assets and data

The ZIP includes actual local sample photos, native sample image, fonts, SVG template thumbnails, app icon, manifests, configs and code. Preserve the existing Unsplash credit links in the web menu. The bundled samples are demonstration content, not Halli’s own camera roll or proof that someone created a post.

| Asset | Location |
| --- | --- |
| Web sample photos | `web/media/neon.jpg`, `arcade.jpg`, `city.jpg` |
| Native sample photo | `assets/template-neon.jpg` inside the recovered native app |
| Web font files | `web/media/inter-regular.ttf`, `inter-light.ttf`, `inter-bold.ttf`, `editorial.ttf`, `mono.ttf`, `script.ttf` |
| Web icon and app metadata | `web/app-icon.svg`, `web/manifest.webmanifest`, `web/sw.js` |
| Earlier SVG template cards | `web/templates/` |

Existing personal media/drafts live in their original browser or device, outside the source repository. Do not say this export backs up those drafts. Account template records in hosted storage are also separate from source and were not exported as private user data. Keep `/classic` available until its drafts can be deliberately migrated.

## 10. Problems encountered and what actually addressed them

| Problem | Evidence / current treatment | Remaining work |
| --- | --- | --- |
| Website work was confused with the actual iPhone app | Halli explicitly asked to recover the original app; both implementations are now included and separately labeled | Continue native product deliberately; do not substitute a web URL for installation |
| Templates felt boring, dated and too similar | Web source now has 24 different compositions and editable motion/effects | Native still has eight; validate quality and port the richer catalog |
| Selected photos sometimes did not import | Web snapshots picker selections on input/change, shows decoded media before storage, applies decode/storage timeouts, preserves good files in mixed batches, and retries photo decoding | Real iPhone picker behavior still needs verification; the latest recorded browser mixed-file attempt was interrupted |
| A video was excluded from Photo spin and the app opened Auto Cut | These behaviors still exist in published v15 | Unpublished working source adds media roulette and upload-first behavior; review, test and merge |
| Changing a look could interfere with intentional media selection | Auto Cut source preserves the chosen sequence; tests check that behavior | Device/UI regression check after integration |
| Native MP4 source disappeared from checkpoints | Unanchored `ios/` ignore rules excluded the nested custom encoder folder even though its Swift file and podspec existed on disk | Recovered app includes both files and anchored `/ios/`, `/android/` ignores; ensure both files are committed before a new build |
| An animation preview was mistaken for a downloadable video | Web uses actual canvas recording and a playback/download result; native has a Swift encoder source pipeline | Native Swift/device encoding remains unverified; browser codec support varies |
| Local drafts were confused with syncing | Source explicitly keeps media/drafts locally; account templates have separate storage | Do not promise draft cloud backup; plan real sync separately |
| A shared template could expose content | Recipe export omits source media, personal caption and source trims; API tests check ownership and link revocation | Reusable title/layer text is intentionally retained; creators must review what they share |
| “Test of Virtue” appeared in a voice transcription | No matching saved app was recovered; Post Roulette’s original native source was found | Do not invent another app or rename the project from this transcription |

The source also contains older documentation claims about historical checks. Do not read a prior “passed” statement as a current physical iPhone test or assume the corrected native files were committed into the published website snapshot: they are explicitly supplied in the separate recovered native folder.

## 11. Verification at this handoff

Fresh checks performed on the exported sources’ originating checkouts, October 26, 2026:

| Check | Result | What it establishes |
| --- | --- | --- |
| Published website `npm test` | **13/13 passed** | Core media/timeline/template behavior and mocked creator API rules |
| Published `node scripts/validate-artifact.mjs` | **Passed** | Generated routes, media assets, studio entry and basic HTTP behavior |
| Unpublished web working copy `npm test` | **16/16 passed** | Above plus single video roulette, six-second photo output and pool changes |
| Recovered native `npm test` | **16/16 passed** | Photo shuffle, timeline and reminder logic |
| Recovered native `npm run typecheck` | **Could not run: `tsc` not installed in this checkout** | Dependency/environment gap; not evidence of a TypeScript source failure |
| Latest website deployment | **Succeeded**, saved version 15 | Hosting reports the private publication is active |

Earlier October 25/26 notes report native TypeScript success, an iOS JavaScript/Hermes bundle export, and encoder autolinking. They also report a browser draft surviving reload and an MP4 decoding at 1080×1920. Those are historical recorded results. This handoff session did not repeat browser interactions, run a new iOS bundle export, compile Swift, sign/install an app, test a physical phone, or test real multi-account community use. Logic tests do not cover those gaps.

## 12. Next steps, in priority order

1. **Preserve this export and read the native app’s recovery note and requirements.** Use the original Post Roulette identity. Treat published v15, recovered native v1.0.0, and unpublished web changes as different checkpoints.
2. **Get the original iPhone app onto Halli’s phone.** Confirm the intended Expo/EAS project and Apple signing through secure account flows; install exact dependencies; repeat typecheck, tests and bundle export; include both recovered encoder files in the durable source checkpoint; create a signed internal/TestFlight build. No App Store launch is implied.
3. **Test the real phone flow.** Full/limited Photos permission, selection changes, denied access, import/camera/share-in, spin/re-spin/manual selection, editing, draft reopen, six-second photo output, MP4 orientation/timing/share, and reminder opt-in/quiet hours. Fix observed issues before calling it usable.
4. **Bring the native experience up to the approved feature brief.** At least 20 varied full-screen templates (the 24 web compositions are a starting point), separate media/template shuffle, editable Auto Cut, and native video import/trimming. Preserve existing native looks and data intentionally.
5. **Finish the browser companion from the preserved working copy.** Reconcile it with v15 rather than dropping v15 changes. Verify upload-first, random photo/video roulette, six-second photo behavior, direct selection, Auto Cut retention, edits, caption, exports and draft reload, including iPhone Safari. Then save/deploy to the same private project when that work is authorized.
6. **Validate creator account/template features using real sessions.** Confirm storage availability, ownership separation, opt-in sharing, link reuse/revocation and the private-access boundary. Keep media/draft sync separate from recipe sync.
7. **Add real AI captions or Metricool/social integration only as an explicit next phase.** Keep the current export/copy/manual-upload path truthful. Do not send or schedule posts without Halli’s authorization.
8. **Define Pro / Creator / Business before charging.** Agree on concrete feature differences, prices and limits, then implement billing/entitlements. No prices or earning claims are established by this handoff.
9. **Prepare for release.** Complete original branding/store assets, data/privacy disclosures, accessibility and performance testing, production share-extension validation, support/recovery plans, and App Store submission work after the prototype succeeds on device.

## Copy/paste instruction for the next assistant

> I am Halli Castleberry. This is my complete Post Roulette handoff. Read the handoff and the included source before changing anything. The original iPhone app is the primary product; the website is its separate companion. Preserve the existing project, sleek black modern direction, camera-roll roulette, manual selection, editable full-screen templates, Auto Cut, captions and drafts. The ZIP has published website v15, native app v1.0.0 with recovered exporter files, and a separate unpublished web working copy. Tell me the exact checkpoint you are continuing and show verified progress. Do not make me repeat decisions, call a web page an installed iPhone app, invent connected features, or publish to social platforms without my approval.
