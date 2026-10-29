# Post Roulette — recovered native iPhone v1.0.0 authored code

Each authored text file follows in full. Raw source folders also include generated bundles, dependency lockfiles and binary assets.

## `.gitignore`

```text
node_modules/
.expo/
build-ios/
web-build/
/ios/
/android/
.env*
*.p12
*.mobileprovision
```

## `App.tsx`

```tsx
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { Inter_300Light, Inter_400Regular, Inter_700Bold, Inter_300Light_Italic, Inter_400Regular_Italic, Inter_700Bold_Italic } from '@expo-google-fonts/inter';
import { PlayfairDisplay_400Regular, PlayfairDisplay_700Bold, PlayfairDisplay_400Regular_Italic, PlayfairDisplay_700Bold_Italic } from '@expo-google-fonts/playfair-display';
import { SpaceMono_400Regular, SpaceMono_700Bold, SpaceMono_400Regular_Italic, SpaceMono_700Bold_Italic } from '@expo-google-fonts/space-mono';
import { DancingScript_400Regular, DancingScript_700Bold } from '@expo-google-fonts/dancing-script';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { newDraft, type Moment, type PostDraft } from './src/models';
import { keepImage, loadProjects, saveProjects, type Projects } from './src/storage/projects';
import { changeReminders, configureReminders, DONE_ACTION, doneForToday, refreshReminders, SNOOZE_ACTION, snoozeReminder, type ReminderStatus } from './src/reminders/service';
import { listenForReminderActions } from './src/reminders/responses';
import { CardDeck, type DeckHandle } from './src/components/CardDeck';
import { Editor } from './src/components/Editor';
import { RemindersScreen } from './src/components/RemindersScreen';
import { Button } from './src/components/controls';
import { theme as t } from './src/components/theme';
import { RouletteHome } from './src/components/RouletteHome';

export default function App() {
  const [fonts, fontError] = useFonts({ Inter_300Light, Inter_400Regular, Inter_700Bold, Inter_300Light_Italic, Inter_400Regular_Italic, Inter_700Bold_Italic,
    PlayfairDisplay_400Regular, PlayfairDisplay_700Bold, PlayfairDisplay_400Regular_Italic, PlayfairDisplay_700Bold_Italic,
    SpaceMono_400Regular, SpaceMono_700Bold, SpaceMono_400Regular_Italic, SpaceMono_700Bold_Italic, DancingScript_400Regular, DancingScript_700Bold });
  return <SafeAreaProvider><StatusBar style="light" />{fonts || fontError ? <Workspace /> : <View style={s.loading}><ActivityIndicator color={t.lime} /><Text style={s.small}>Opening your creative space…</Text></View>}</SafeAreaProvider>;
}

function Workspace() {
  const [projects, setProjects] = useState<Projects>({ moments: [], drafts: [] });
  const projectRef = useRef(projects);
  const [ready, setReady] = useState(false), [loadError, setLoadError] = useState(''), [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'create' | 'templates' | 'drafts' | 'reminders'>('create');
  const [editor, setEditor] = useState<PostDraft | null>(null), [selected, setSelected] = useState(0);
  const [status, setStatus] = useState<ReminderStatus | null>(null), [notice, setNotice] = useState('');
  const deck = useRef<DeckHandle>(null), importingShared = useRef(false);
  const incoming = Sharing.useIncomingShare();

  async function persist(next: Projects) {
    await saveProjects(next); projectRef.current = next; setProjects(next);
  }
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await loadProjects(); if (!active) return;
        projectRef.current = saved; setProjects(saved); setReady(true);
        await configureReminders();
        const refreshed = await refreshReminders(saved.drafts[0]); if (active) setStatus(refreshed);
      } catch (error) { if (active) setLoadError(String(error)); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let active = true, cleanup: (() => void) | undefined;
    listenForReminderActions(response => {
      if (response.actionIdentifier === SNOOZE_ACTION) {
        void snoozeReminder().then(setStatus).catch(error => setNotice(String(error))); setTab('reminders');
      } else if (response.actionIdentifier === DONE_ACTION) {
        void doneForToday().then(setStatus).catch(error => setNotice(String(error))); setTab('reminders');
      } else {
        const id = response.notification.request.content.data?.draftId;
        const saved = projectRef.current.drafts.find(draft => draft.id === id) ?? projectRef.current.drafts[0];
        if (saved) setEditor(saved); else setTab('create');
      }
    }).then(stop => { if (active) cleanup = stop; else stop(); }).catch(error => setNotice(String(error)));
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshReminders(projectRef.current.drafts[0]).then(value => active && setStatus(value)).catch(error => setNotice(String(error)));
    });
    return () => { active = false; cleanup?.(); appState.remove(); };
  }, [ready]);

  useEffect(() => {
    if (!ready || incoming.isResolving || importingShared.current || !incoming.resolvedSharedPayloads.length) return;
    const images = incoming.resolvedSharedPayloads.filter(payload => payload.contentType === 'image' && payload.contentUri).slice(0, 20);
    if (!images.length) { incoming.clearSharedPayloads(); setNotice('Share a photo to begin. Video imports are still being built.'); return; }
    importingShared.current = true; setBusy(true);
    (async () => {
      try {
        const imported: Moment[] = [];
        for (const image of images) {
          const uri = image.contentUri!;
          const size = await new Promise<{ width: number; height: number }>((resolve, reject) => Image.getSize(uri, (width, height) => resolve({ width, height }), reject));
          imported.push(await keepImage(uri, size.width, size.height));
        }
        const draft = newDraft(imported[0]);
        await persist({ moments: [...projectRef.current.moments, ...imported], drafts: [draft, ...projectRef.current.drafts] });
        incoming.clearSharedPayloads(); setEditor(draft);
      } catch (error) { Alert.alert('Shared photos were not imported', String(error)); }
      finally { importingShared.current = false; setBusy(false); }
    })();
  }, [ready, incoming.isResolving, incoming.resolvedSharedPayloads]);

  async function importPhotos(camera = false) {
    if (busy || !ready) return; setBusy(true);
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { Alert.alert('Camera access is off', 'You can still select photos from your library.'); return; }
      }
      const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: .95 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, orderedSelection: true, selectionLimit: 20, quality: .95, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
      if (result.canceled) return;
      const moments: Moment[] = [];
      let failed = 0;
      // One unreadable/iCloud photo must not discard every successful selection.
      for (const asset of result.assets) {
        try { moments.push(await keepImage(asset.uri, asset.width, asset.height)); }
        catch { failed++; }
      }
      if (!moments.length) { Alert.alert('Photos could not open', 'Try the selection again once the photos have downloaded from iCloud.'); return; }
      await persist({ ...projectRef.current, moments: [...projectRef.current.moments, ...moments] });
      setTab('create');
      setNotice(`${moments.length} photo${moments.length === 1 ? '' : 's'} added.${failed ? ` ${failed} could not open; your other photos are ready.` : ' Your post is ready to preview.'}`);
    } catch (error) { Alert.alert('Photos were not added', String(error)); } finally { setBusy(false); }
  }
  async function saveDraft(draft: PostDraft) {
    if (draft.moment.id.startsWith('demo-')) throw new Error('Add your own photos before saving a post.');
    const source=draft.moments?.length?draft.moments:[draft.moment];
    const moments:Moment[]=[];
    for(const item of source) moments.push(item.id.startsWith('library-')?await keepImage(item.uri,item.width,item.height):item);
    const pinned={...draft,moment:moments[0],moments};
    await persist({ ...projectRef.current, drafts: [pinned, ...projectRef.current.drafts.filter(item => item.id !== draft.id)] });
    // Saving succeeded even if notification scheduling fails; report the separate status.
    try { await refreshReminders(draft); setStatus(await doneForToday()); }
    catch { setNotice('Draft saved. Your reminder schedule needs another try.'); }
  }
  async function reminderTask(action: () => Promise<ReminderStatus>) {
    setBusy(true); try { setStatus(await action()); } catch (error) { Alert.alert('Reminders were not updated', String(error)); } finally { setBusy(false); }
  }
  if (loadError) return <SafeAreaView style={s.loading}><Text style={s.title}>Your saved work needs attention.</Text><Text style={s.small}>{loadError}</Text><Text style={s.small}>Existing projects have not been reset.</Text></SafeAreaView>;
  if (editor) return <Editor key={editor.id} initial={editor} onClose={() => setEditor(null)} onSave={saveDraft} />;
  return <SafeAreaView style={s.screen} edges={['left','right','bottom']}>
    {(tab === 'create'||tab==='templates') && <RouletteHome moments={projects.moments} onImport={()=>void importPhotos()} onEdit={setEditor} onKeep={saveDraft} busy={busy||!ready} templates={tab==='templates'} />}
    {tab === 'drafts' && <ScrollView contentContainerStyle={s.intro}><Text style={s.kicker}>PICK UP WHERE YOU LEFT OFF</Text><Text style={s.title}>Your creative space.</Text>
      {!projects.drafts.length && <Text style={s.description}>Your saved posts will live here. Start with one moment.</Text>}
      {projects.drafts.map(draft => <Pressable key={draft.id} accessibilityRole="button" accessibilityLabel={`Edit ${draft.layers[0]?.text || 'draft'}`} onPress={() => setEditor(draft)} style={s.draft}>
        <Image source={{ uri: draft.moment.uri }} style={{ width: 72, height: 86, borderRadius: 12 }} /><View style={{ flex: 1, gap: 7 }}><Text style={s.draftTitle}>{draft.layers[0]?.text || 'Untitled moment'}</Text><Text style={s.small}>{new Date(draft.updatedAt).toLocaleDateString()} · saved on this phone</Text></View><Ionicons name="arrow-forward" color={t.lime} size={22} /></Pressable>)}
      <Button secondary onPress={() => void Linking.openURL('https://i.mtr.cool/PostRoulette').catch(() => setNotice('Metricool could not be opened.'))}>Open Metricool</Button><Text style={s.small}>Export your content and upload it to Metricool to schedule. Automatic scheduling is not connected. Affiliate link: I may earn a commission from purchases.</Text>
    </ScrollView>}
    {tab === 'reminders' && <RemindersScreen status={status} busy={busy} onChange={(patch, ask) => void reminderTask(() => changeReminders(patch, ask))} onSnooze={() => void reminderTask(snoozeReminder)} onDone={() => void reminderTask(doneForToday)} />}
    {notice ? <Pressable onPress={() => setNotice('')} style={s.notice}><Text accessibilityLiveRegion="polite" style={{ color: t.text, fontSize: 12 }}>{notice}</Text></Pressable> : null}
    <View style={s.nav}>{(['create','templates','drafts','reminders'] as const).map(name => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} accessibilityLabel={name} onPress={() => setTab(name)} style={s.navItem}><Ionicons name={name === 'create' ? 'shuffle' : name==='templates'?'albums-outline':name === 'drafts' ? 'layers-outline' : 'notifications-outline'} size={23} color={tab === name ? t.lime : t.muted} /><Text style={{ color: tab === name ? t.lime : t.muted, fontSize: 11 }}>{name === 'create' ? 'Spin' : name==='templates'?'Templates':name === 'drafts' ? 'Drafts' : 'Reminders'}</Text></Pressable>)}</View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg }, loading: { flex: 1, backgroundColor: t.bg, justifyContent: 'center', padding: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 }, brand: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 23, letterSpacing: -1 },
  icon: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }, intro: { paddingHorizontal: 22, gap: 16, paddingTop: 14, paddingBottom: 12 },
  kicker: { color: t.muted, fontSize: 9, letterSpacing: 2, fontFamily: 'Inter_700Bold' }, title: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 35, lineHeight: 39, letterSpacing: -1.8 },
  description: { color: t.muted, fontSize: 14, lineHeight: 21 }, small: { color: t.muted, fontSize: 11, lineHeight: 18 }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  nav: { flexDirection: 'row', backgroundColor: t.panel, paddingVertical: 10, borderTopWidth: 1, borderColor: t.line }, navItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 6 },
  notice: { padding: 14, backgroundColor: t.elevated, borderTopWidth: 1, borderColor: t.line }, draft: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 13, backgroundColor: t.panel, borderRadius: 20 }, draftTitle: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 14 },
});
```

## `README.md`

````markdown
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
````

## `app.json`

```json
{
  "expo": {
    "name": "Post Roulette",
    "slug": "post-roulette-mobile",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "dark",
    "scheme": "postroulette",
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.hallicastleberry.postroulette",
      "infoPlist": {
        "ITSAppUsesNonExemptEncryption": false
      }
    },
    "android": {
      "package": "com.hallicastleberry.postroulette"
    },
    "plugins": [
      [
        "expo-image-picker",
        {
          "photosPermission": "Choose photos to turn your moments into posts.",
          "cameraPermission": "Take a photo for your next Post Roulette post.",
          "microphonePermission": false
        }
      ],
      "expo-notifications",
      [
        "expo-sharing",
        {
          "ios": {
            "enabled": true,
            "activationRule": {
              "supportsImageWithMaxCount": 20
            }
          },
          "android": {
            "enabled": true,
            "singleShareMimeTypes": [
              "image/*"
            ],
            "multipleShareMimeTypes": [
              "image/*"
            ]
          }
        }
      ],
      [
        "expo-file-system",
        {
          "enableFileSharing": true,
          "supportsOpeningDocumentsInPlace": true
        }
      ],
      [
        "expo-media-library",
        {
          "photosPermission": "Allow Post Roulette to randomly choose from your full library or only the photos you select, and turn them into posts.",
          "savePhotosPermission": "Save the posts you choose to your photo library.",
          "granularPermissions": [
            "photo"
          ],
          "preventAutomaticLimitedAccessAlert": true
        }
      ]
    ]
  }
}
```

## `docs/APP_REQUIREMENTS.md`

```markdown
# Approved direction and latest requests

- Product: Post Roulette; native iPhone app first, website as demo/laptop companion.
- Positioning: help people who intend to create but forget or fail to follow through.
- Preserve: "There's unclaimed money in your camera roll", camera header entry, selected-photo access, spinning selection, saved drafts, phone share-to-app goal and Metricool affiliate link.
- Design: sleek black, lime accent, modern creative studio; fun motion and 3D perspective, avoiding a generic static template.
- Keep the route from photo to post short and clear. Motion must serve the creative task and respect Reduce Motion.
- Editor needs real effects and typographic choice: different families, slim/bold weights, italics, spacing, colors, text effects, multiple layers and stickers, rotation, layer order and opacity.
- Provide photo framing and styling; preview photo motion and text motion separately.
- Notifications must be useful and restrained, with opt-in, quiet hours, snooze, frequency control, no sound and no badge clutter by default.
- Do not claim that preview animations are rendered MP4 exports, a share sheet is automatic posting, local saves are cloud backup, or a compiled JavaScript bundle is an installed iPhone app.
- User is busy and wants the assistant to execute the build without requiring routine implementation choices or repeating known requirements.
```

## `docs/RECOVERY_2026-10-26.md`

```markdown
# Post Roulette — original iPhone app recovery

Updated October 26, 2026, America/New_York.

## Continue the original phone app

Halli clarified that she wants the original Post Roulette **app**, rather than the hosted website. The original native source is Expo / React Native, version **1.0.0**, in `native/`. Preserve its existing design and functionality. The earlier phrase “Test of Virtue” was not matched to a saved project; do not invent or merge another app from that transcription.

The existing source project is `appgprj_6acee09d1c9c819186ab39ac24308123`. The hosted companion was confirmed active at version 14 before this recovery. Its version number is separate from the native app version. Website work already in progress in the previous checkout was preserved and excluded from this native recovery change.

## Recovered functionality

- Full-screen Spin and swipeable template views; eight bundled looks.
- Full or selected-photo access, random camera-roll selection without immediate repeats, and manual photo selection.
- Styled photo posts and sequences of up to six photos; editable text layers, stickers, fonts, framing, effects, timing and motion.
- Local drafts and retained local copies of their photos.
- PNG export and an iPhone MP4 encoder with a share sheet.
- Optional local reminders with quiet hours, snooze, pause and frequency controls.

The detailed approved direction remains in `APP_REQUIREMENTS.md`. The existing `../README.md` lists feature and device-verification limits.

## Recovery fix

The local MP4 encoder's Swift implementation and CocoaPods specification existed on disk, but the unanchored `ios/` ignore pattern also excluded their nested source folder. The ignore patterns now apply only to the generated top-level `native/ios` and `native/android` directories. Both custom encoder files are included in this source checkpoint so a fresh checkout or cloud build receives them.

## Verified during recovery

- All 16 native logic tests passed.
- TypeScript checking passed after restoring the locked dependencies.
- Native Apple signing and physical iPhone behavior remain unverified. There is no signed `.ipa`, TestFlight invite, or installable phone build to hand off from this environment.
- Expo CLI reported that this environment is not logged in. An Expo project and usable Apple signing credentials are still required for a device build.

## Remaining work

1. Connect the intended Expo project and Apple signing, then build and install the original app on an iPhone. Never request passwords or signing secrets in chat.
2. Verify Photos permissions, limited-library changes, spinning, editing, draft persistence, frame orientation and MP4 sharing on that phone.
3. Native video-clip import/trimming, creator accounts, community publishing, cloud draft sync, AI captions and direct Metricool/social posting remain unfinished. Photo sequences can produce motion videos; that does not mean native video-clip import exists.
4. Complete store/release disclosures, accessibility checks and production share-extension validation before an App Store release.

Halli's browser/chat archival problem is separate. No chats were unarchived by the assistant; Apple sign-in did not complete. Do not restart that authentication attempt as part of the app work.

Resume phrase: **Continue the original Post Roulette iPhone app from its October 26 recovery checkpoint.**
```

## `eas.json`

```json
{"cli":{"version":">= 16.0.0"},"build":{"development":{"developmentClient":true,"distribution":"internal"},"preview":{"distribution":"internal","ios":{"simulator":false}},"production":{"autoIncrement":true}},"submit":{"production":{}}}
```

## `index.ts`

```typescript
import { registerRootComponent } from 'expo';
import App from './App';
registerRootComponent(App);
```

## `modules/post-roulette-renderer/expo-module.config.json`

```json
{"platforms":["apple"],"apple":{"modules":["PostRouletteRendererModule"]}}
```

## `modules/post-roulette-renderer/index.ts`

```typescript
export { encodeFrames } from '../../src/video/renderer';
```

## `modules/post-roulette-renderer/ios/PostRouletteRenderer.podspec`

```ruby
Pod::Spec.new do |s|
  s.name = 'PostRouletteRenderer'
  s.version = '1.0.0'
  s.summary = 'Local MP4 encoder for Post Roulette'
  s.description = 'Encodes rendered Post Roulette frames as a silent H.264 MP4.'
  s.author = 'Halli Castleberry'
  s.homepage = 'https://post-roulette-halli.halliboo-castleberry.chatgpt.site'
  s.license = { :type => 'Proprietary' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation', 'CoreVideo', 'UIKit'
  s.source_files = '**/*.{h,m,mm,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
```

## `modules/post-roulette-renderer/ios/PostRouletteRendererModule.swift`

```swift
import ExpoModulesCore
import AVFoundation
import CoreVideo
import UIKit

public final class PostRouletteRendererModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PostRouletteRenderer")

    AsyncFunction("encode") { (frames: [String], fps: Int, width: Int, height: Int, promise: Promise) in
      let encoder = FrameEncoder(frames: frames, fps: fps, width: width, height: height, promise: promise)
      encoder.start()
    }
  }
}

// Each export has its own serial queue and settles its promise exactly once.
private final class FrameEncoder {
  private let frames: [String]
  private let fps: Int
  private let width: Int
  private let height: Int
  private let promise: Promise
  private let queue = DispatchQueue(label: "postroulette.mp4", qos: .userInitiated)
  private var writer: AVAssetWriter?
  private var output: URL?
  private var settled = false
  private var finishing = false
  private var index = 0
  private var timeout: DispatchWorkItem?

  init(frames: [String], fps: Int, width: Int, height: Int, promise: Promise) {
    self.frames = frames
    self.fps = fps
    self.width = width
    self.height = height
    self.promise = promise
  }

  func start() {
    queue.async { self.prepare() }
  }

  private func prepare() {
    do {
      guard (1...60).contains(fps), !frames.isEmpty, frames.count <= fps * 30,
        (2...1920).contains(width), (2...1920).contains(height), width % 2 == 0, height % 2 == 0 else {
        throw failure("Choose a video up to 30 seconds with even output dimensions.")
      }
      let manager = FileManager.default
      let documents = try manager.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      let directory = documents.appendingPathComponent("exports", isDirectory: true)
      try manager.createDirectory(at: directory, withIntermediateDirectories: true)
      let destination = directory.appendingPathComponent("post-\(UUID().uuidString).mp4")
      output = destination
      let writer = try AVAssetWriter(outputURL: destination, fileType: .mp4)
      self.writer = writer
      let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 6_000_000, AVVideoExpectedSourceFrameRateKey: fps]
      ])
      input.expectsMediaDataInRealTime = false
      guard writer.canAdd(input) else { throw failure("The phone could not prepare MP4 export.") }
      writer.add(input)
      let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferCGImageCompatibilityKey as String: true,
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
        kCVPixelBufferIOSurfacePropertiesKey as String: [:]
      ])
      guard writer.startWriting() else { throw writer.error ?? failure("MP4 export could not start.") }
      writer.startSession(atSourceTime: .zero)
      let watchdog = DispatchWorkItem { self.fail(self.failure("The MP4 encoder took too long. Try a shorter video.")) }
      timeout = watchdog
      queue.asyncAfter(deadline: .now() + 120, execute: watchdog)
      input.requestMediaDataWhenReady(on: queue) {
        guard !self.settled, !self.finishing else { return }
        while input.isReadyForMoreMediaData && !self.settled {
          if self.index == self.frames.count {
            self.finishing = true
            input.markAsFinished()
            writer.endSession(atSourceTime: CMTime(value: Int64(self.frames.count), timescale: Int32(self.fps)))
            writer.finishWriting {
              self.queue.async {
                guard !self.settled else { return }
                if writer.status == .completed {
                  self.settled = true
                  self.timeout?.cancel()
                  self.timeout = nil
                  self.promise.resolve(destination.absoluteString)
                } else {
                  self.fail(writer.error ?? self.failure("The MP4 file could not finish saving."))
                }
              }
            }
            return
          }
          do {
            try autoreleasepool {
              let value = self.frames[self.index]
              let url = value.hasPrefix("/") ? URL(fileURLWithPath: value) : URL(string: value)
              guard let url, url.isFileURL, let image = UIImage(contentsOfFile: url.path)?.cgImage else {
                throw self.failure("A rendered frame could not open. Please export again.")
              }
              guard let pool = adaptor.pixelBufferPool else { throw self.failure("The video frame pool is unavailable.") }
              var optionalBuffer: CVPixelBuffer?
              guard CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &optionalBuffer) == kCVReturnSuccess,
                let buffer = optionalBuffer else { throw self.failure("The phone ran out of video memory.") }
              CVPixelBufferLockBaseAddress(buffer, [])
              defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
              let bitmapInfo = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
              guard let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: self.width, height: self.height,
                bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: bitmapInfo) else { throw self.failure("A video frame could not be drawn.") }
              context.interpolationQuality = .high
              context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(self.width), height: CGFloat(self.height)))
              guard adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(self.index), timescale: Int32(self.fps))) else {
                throw writer.error ?? self.failure("A video frame could not be encoded.")
              }
            }
            self.index += 1
          } catch {
            self.fail(error)
            return
          }
        }
      }
    } catch {
      fail(error)
    }
  }

  private func failure(_ message: String) -> NSError {
    NSError(domain: "PostRouletteRenderer", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }

  private func fail(_ error: Error) {
    guard !settled else { return }
    settled = true
    timeout?.cancel()
    timeout = nil
    writer?.cancelWriting()
    if let output { try? FileManager.default.removeItem(at: output) }
    promise.reject("ERR_POST_ROULETTE_VIDEO", error.localizedDescription)
  }
}
```

## `modules/post-roulette-renderer/package.json`

```json
{"name":"post-roulette-renderer","version":"1.0.0","private":true,"main":"index.ts","peerDependencies":{"expo":"*"}}
```

## `package.json`

```json
{
  "name": "post-roulette-mobile",
  "version": "1.0.0",
  "private": true,
  "main": "index.ts",
  "scripts": {
    "start": "expo start",
    "ios": "expo run:ios",
    "typecheck": "tsc --noEmit",
    "test": "node --test --experimental-strip-types tests/*.test.ts",
    "export:ios": "expo export --platform ios --output-dir build-ios"
  },
  "dependencies": {
    "@expo-google-fonts/dancing-script": "^0.4.2",
    "@expo-google-fonts/inter": "^0.4.2",
    "@expo-google-fonts/playfair-display": "^0.4.2",
    "@expo-google-fonts/space-mono": "^0.4.2",
    "@expo/vector-icons": "^15.1.1",
    "@react-native-async-storage/async-storage": "^2.2.0",
    "@react-native-community/datetimepicker": "^9.2.1",
    "@react-native-community/slider": "^5.2.1",
    "expo": "~58.0.19",
    "expo-clipboard": "~58.0.4",
    "expo-file-system": "~58.0.11",
    "expo-font": "~58.0.10",
    "expo-haptics": "~58.0.7",
    "expo-image-manipulator": "~58.0.15",
    "expo-image-picker": "~58.0.10",
    "expo-linear-gradient": "~58.0.3",
    "expo-media-library": "~58.0.12",
    "expo-notifications": "~58.1.6",
    "expo-sharing": "~58.0.20",
    "expo-status-bar": "~58.0.4",
    "react": "19.3.0",
    "react-native": "0.88.0",
    "react-native-safe-area-context": "~5.10.1",
    "react-native-view-shot": "^6.1.1"
  },
  "devDependencies": {
    "@types/react": "~19.3.0",
    "typescript": "~6.0.3"
  },
  "expo": {
    "autolinking": {
      "nativeModulesDir": "./modules"
    }
  }
}
```

## `src/components/CardDeck.tsx`

```tsx
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { Moment } from '../models';
import { theme as t } from './theme';
import { useReducedMotion } from './useReducedMotion';

export type DeckHandle = { spin: () => void };
export const CardDeck = forwardRef<DeckHandle, { moments: Moment[]; selected: number; onSelect: (index: number) => void; onEdit: (moment: Moment) => void }>(
  function CardDeck({ moments, selected, onSelect, onEdit }, ref) {
    const { width } = useWindowDimensions();
    const cardWidth = Math.min(width * 0.68, 340), gap = 18, stride = cardWidth + gap;
    const scroll = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
    const x = useRef(new Animated.Value(0)).current;
    const float = useRef(new Animated.Value(0)).current;
    const reduced = useReducedMotion();
    const cards = moments.length ? moments : [null, null, null];
    useEffect(() => {
      if (reduced) { float.setValue(0); return; }
      const animation = Animated.loop(Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ]));
      animation.start(); return () => animation.stop();
    }, [reduced, float]);
    useImperativeHandle(ref, () => ({ spin() {
      if (!moments.length) return;
      const alternatives = moments.map((_, index) => index).filter(index => index !== selected);
      const index = alternatives.length ? alternatives[Math.floor(Math.random() * alternatives.length)] : 0;
      onSelect(index);
      scroll.current?.scrollTo({ x: index * stride, animated: !reduced });
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } }), [moments, selected, stride, reduced, onSelect]);
    return <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }] }}>
      <Animated.ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} snapToInterval={stride} decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: (width - cardWidth) / 2, paddingVertical: 22, gap }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })} scrollEventThrottle={16}
        onMomentumScrollEnd={event => onSelect(Math.max(0, Math.min(cards.length - 1, Math.round(event.nativeEvent.contentOffset.x / stride))))}>
        {cards.map((moment, index) => {
          const range = [(index - 1) * stride, index * stride, (index + 1) * stride];
          return <Animated.View key={moment?.id ?? `empty-${index}`} style={[styles.card, { width: cardWidth, height: cardWidth * 1.24,
            transform: [{ perspective: 900 }, { rotateY: x.interpolate({ inputRange: range, outputRange: reduced ? ['0deg', '0deg', '0deg'] : ['24deg', '0deg', '-24deg'], extrapolate: 'clamp' }) },
              { scale: x.interpolate({ inputRange: range, outputRange: reduced ? [1, 1, 1] : [0.86, 1, 0.86], extrapolate: 'clamp' }) }],
          }]}><Pressable accessibilityRole="button" accessibilityLabel={moment ? `Edit photo ${index + 1}` : 'Import photos to start creating'} onPress={() => moment && onEdit(moment)} style={{ flex: 1 }}>
            <LinearGradient colors={index % 2 === 0 ? ['#524779', '#202727', '#536039'] : ['#744635', '#252833', '#223f40']} style={StyleSheet.absoluteFill} />
            {moment && <Image source={{ uri: moment.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
            <LinearGradient colors={['#00000000', '#080b0cdd']} style={StyleSheet.absoluteFill} />
            <View style={styles.cardHeader}><Text style={styles.small}>MOMENT {String(index + 1).padStart(2, '0')}</Text><Text style={styles.star}>✳</Text></View>
            {!moment && <View style={styles.orbit}><View style={styles.orbitInner}><Text style={styles.orbitStar}>✳</Text></View></View>}
            <View style={styles.cardFooter}><Text style={styles.cardTitle}>{moment ? 'Make this\nyour next post.' : 'Your life.\nRemixed.'}</Text><Text style={styles.small}>{moment ? 'TAP TO MAKE IT YOURS  ↗' : 'ADD YOUR PHOTOS TO START  ↗'}</Text></View>
          </Pressable></Animated.View>;
        })}
      </Animated.ScrollView>
    </Animated.View>;
  },
);

const styles = StyleSheet.create({
  card: { borderRadius: 30, overflow: 'hidden', backgroundColor: t.panel, borderWidth: 1, borderColor: '#647056', boxShadow: '0 14px 30px #00000066' },
  cardHeader: { padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  small: { color: '#ffffffdd', fontSize: 9, letterSpacing: 1.5, fontFamily: 'Inter_700Bold' },
  star: { color: t.lime, fontSize: 30 },
  cardFooter: { position: 'absolute', bottom: 22, left: 22, right: 22, gap: 15 },
  cardTitle: { color: 'white', fontSize: 35, letterSpacing: -1.6, lineHeight: 37, fontFamily: 'Inter_700Bold' },
  orbit: { width: 175, height: 175, borderWidth: 1, borderColor: '#c5ff6360', borderRadius: 100, position: 'absolute', top: 48, alignSelf: 'center', transform: [{ rotateX: '30deg' }, { rotateZ: '-25deg' }], justifyContent: 'center', alignItems: 'center' },
  orbitInner: { width: 125, height: 125, borderWidth: 1, borderColor: '#c5ff63aa', borderRadius: 90, alignItems: 'center', justifyContent: 'center' },
  orbitStar: { color: t.lime, fontSize: 98 },
});
```

## `src/components/Editor.tsx`

```tsx
import React, { useRef, useState } from 'react';
import { Alert, Animated, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { encodeFrames, renderer } from '../video/renderer';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { looks, newLayer, type OverlayLayer, type PostDraft } from '../models';
import { keepExport, keepImage } from '../storage/projects';
import { PostCanvas } from './PostCanvas';
import { Button, Chip, Control } from './controls';
import { fontName, theme as t } from './theme';
import { useReducedMotion } from './useReducedMotion';

type Tool = 'Type' | 'Effects' | 'Looks' | 'Frame' | 'Motion' | 'Clips' | 'Layers' | 'Caption';
const colors = ['#ffffff','#111111','#c5ff63','#dfb8ed','#f8dac3','#f5b94d','#ff907c','#79c8f8'];

export function Editor({ initial, onClose, onSave }: { initial: PostDraft; onClose: () => void; onSave: (draft: PostDraft) => Promise<void> }) {
  const [draft, setDraft] = useState(initial), current = useRef(initial);
  const [tool, setTool] = useState<Tool>('Type');
  const [selected, setSelected] = useState(initial.layers[0]?.id ?? '');
  const [playing, setPlaying] = useState(false), [busy, setBusy] = useState(false), [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');
  const [frameTime,setFrameTime]=useState<number|undefined>();
  const undo = useRef<PostDraft[]>([]), redo = useRef<PostDraft[]>([]);
  const canvas = useRef<React.ComponentRef<typeof View>>(null), tray = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const ratio = draft.ratio === 'square' ? 1 : draft.ratio === 'story' ? 9 / 16 : 4 / 5;
  const width = Math.min(window.width - 36, Math.max(220, window.height * 0.46) * ratio), height = width / ratio;
  const layer = draft.layers.find(item => item.id === selected) ?? draft.layers[0];

  function change(patch: Partial<PostDraft>) {
    undo.current = [...undo.current.slice(-49), current.current]; redo.current = [];
    const next = { ...current.current, ...patch, updatedAt: new Date().toISOString() };
    current.current = next; setDraft(next); setMessage('');
  }
  function changeLayer(patch: Partial<OverlayLayer>, id = layer?.id) {
    if (!id) return;
    change({ layers: current.current.layers.map(item => item.id === id ? { ...item, ...patch } : item) });
  }
  function history(direction: 'undo' | 'redo') {
    const from = direction === 'undo' ? undo : redo, to = direction === 'undo' ? redo : undo;
    const next = from.current.pop(); if (!next) return;
    to.current.push(current.current); current.current = next; setDraft(next);
    if (!next.layers.some(item => item.id === selected)) setSelected(next.layers[0]?.id ?? '');
  }
  function chooseTool(next: Tool) {
    setTool(next); if (reduced) return;
    tray.setValue(1); Animated.spring(tray, { toValue: 0, useNativeDriver: true, damping: 20 }).start();
  }
  async function save() {
    setBusy(true); try { await onSave(current.current); setMessage('Draft saved on this phone.'); }
    catch (error) { Alert.alert('Draft was not saved', String(error)); } finally { setBusy(false); }
  }
  async function exportPhoto() {
    setBusy(true); setPlaying(false); setExporting(true);
    try {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const uri = await captureRef(canvas, { format: 'png', quality: 1, width: 1080, height: Math.round(1080 / ratio), result: 'tmpfile' });
      const output = await keepExport(uri);
      await onSave(current.current);
      setMessage('Photo exported. Sharing does not automatically publish it.');
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(output, { mimeType: 'image/png', UTI: 'public.png' });
      else Alert.alert('Photo exported', 'Your exported photo is in Post Roulette’s exports folder in Files.');
    } catch (error) { Alert.alert('Export needs another try', String(error)); }
    finally { setBusy(false); setExporting(false); }
  }
  async function exportVideo(){
    if(busy)return;
    if(!renderer){Alert.alert('Install the iPhone build','MP4 export uses the native encoder and needs an installed Post Roulette build.');return;}
    setBusy(true);setPlaying(false);setExporting(true);
    const frames:string[]=[];
    const fps=24,duration=Math.min(30,current.current.duration||6),outputWidth=720;
    const outputHeight=Math.round(outputWidth/ratio/2)*2;
    try{
      const count=Math.round(duration*fps);
      for(let i=0;i<count;i++){
        if(AppState.currentState!=='active')throw new Error('Keep Post Roulette open while exporting, then try again.');
        setFrameTime(i/fps);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        frames.push(await captureRef(canvas,{format:'jpg',quality:.95,width:outputWidth,height:outputHeight,result:'tmpfile'}));
        if(i%6===0)setMessage(`Rendering your video… ${Math.round(i/count*80)}%`);
      }
      setMessage('Finishing your MP4…');
      const uri=await encodeFrames(frames,fps,outputWidth,outputHeight);
      try{await onSave(current.current);}catch{setMessage('Video exported. The draft could not save; keep the exported file.');}
      if(await Sharing.isAvailableAsync())await Sharing.shareAsync(uri,{mimeType:'video/mp4',UTI:'public.mpeg-4'});
      setMessage('Your MP4 is saved in Post Roulette’s exports folder in Files.');
    }catch(error){Alert.alert('Video could not export',String(error));}
    finally{for(const uri of frames)releaseCapture(uri);setFrameTime(undefined);setBusy(false);setExporting(false);}
  }
  async function transformImage(operation: 'rotate' | 'flip') {
    setBusy(true);
    try {
      const context = ImageManipulator.manipulate(current.current.moment.uri);
      if (operation === 'rotate') context.rotate(90); else context.flip(FlipType.Horizontal);
      const rendered = await context.renderAsync();
      const image = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
      const moment = await keepImage(image.uri, image.width, image.height);
      change({ moment, zoom: 1, panX: 0, panY: 0 });
      context.release(); rendered.release();
    } catch (error) { Alert.alert('Photo could not be adjusted', String(error)); } finally { setBusy(false); }
  }
  function addText(text: string) {
    const next = { ...newLayer(text), y: 0.5 };
    change({ layers: [...current.current.layers, next] }); setSelected(next.id); chooseTool('Type');
  }
  function applyLook(id: PostDraft['look']) {
    const look = looks.find(item => item.id === id)!;
    change({ look: id, photoEffect: id === 'golden-hour' ? 'warm' : id === 'soft-sunday' ? 'light-leak' : 'none',
      layers: [{ ...newLayer(look.text, 'title'), font: id === 'soft-sunday' || id === 'the-cover' ? 'editorial' : 'modern', color: id === 'something-coming' ? t.lime : '#ffffff' }, ...current.current.layers.filter(item => item.id !== 'title')] });
    setSelected('title');
  }
  function close() {
    if (JSON.stringify(current.current) === JSON.stringify(initial)) { onClose(); return; }
    Alert.alert('Keep your work?', 'Save this post as a draft before leaving.', [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard changes', style: 'destructive', onPress: onClose },
      { text: 'Save draft', onPress: async () => { try { await onSave(current.current); onClose(); } catch (error) { Alert.alert('Draft was not saved', String(error)); } } },
    ]);
  }

  const row = (children: React.ReactNode) => <View style={s.row}>{children}</View>;
  return <SafeAreaView style={s.screen}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
    <View style={s.top}><Pressable accessibilityRole="button" accessibilityLabel="Close editor" onPress={close} style={s.icon}><Ionicons name="close" size={25} color={t.text} /></Pressable>
      <View><Text style={s.eyebrow}>POST ROULETTE</Text><Text style={s.heading}>Your creative studio.</Text></View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={save} style={s.icon}><Ionicons name="bookmark-outline" size={24} color={t.lime} /></Pressable></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={s.canvasArea}><PostCanvas ref={canvas} draft={draft} width={width} height={height} selected={selected} editing={!exporting && !playing} playing={playing} frameTime={frameTime}
        onSelect={setSelected} onLayerMove={(id, x, y) => changeLayer({ x, y }, id)} onImageMove={change} /></View>
      <View style={s.transport}><Pressable accessibilityLabel="Undo" accessibilityRole="button" onPress={() => history('undo')} style={s.icon}><Ionicons name="arrow-undo" size={21} color={undo.current.length ? t.text : t.muted} /></Pressable>
        <Pressable accessibilityLabel="Redo" accessibilityRole="button" onPress={() => history('redo')} style={s.icon}><Ionicons name="arrow-redo" size={21} color={redo.current.length ? t.text : t.muted} /></Pressable>
        <Text style={s.hint}>{playing ? `MOTION PREVIEW · ${draft.duration||6}s` : 'DRAG TEXT TO PLACE IT'}</Text>
        <Pressable accessibilityLabel={playing ? 'Pause motion preview' : 'Play motion preview'} accessibilityRole="button" onPress={() => setPlaying(!playing)} style={s.icon}><Ionicons name={playing ? 'pause' : 'play'} size={23} color={t.lime} /></Pressable></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tools}>{(['Type','Effects','Looks','Frame','Motion','Clips','Layers','Caption'] as Tool[]).map(name => <Chip key={name} label={name} active={tool === name} onPress={() => chooseTool(name)} />)}</ScrollView>
      <Animated.View style={[s.tray, { transform: [{ translateY: tray.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }]}>
        {tool === 'Type' && <>
          {layer ? <><Text style={s.label}>Words on your post</Text><TextInput accessibilityLabel="Selected text layer" multiline value={layer.text} onChangeText={text => changeLayer({ text })} style={s.input} />
            {row((['modern','editorial','script','mono'] as const).map(font => <Pressable accessibilityRole="button" accessibilityState={{ selected: layer.font === font }} key={font} onPress={() => changeLayer({ font, weight: font !== 'modern' && layer.weight === 'light' ? 'regular' : layer.weight })} style={[s.font, layer.font === font && { borderColor: t.lime }]}><Text style={{ color: t.text, fontFamily: fontName({ font, weight: 'regular', italic: false }), fontSize: 18 }}>{font === 'modern' ? 'Modern' : font === 'editorial' ? 'Editorial' : font === 'script' ? 'Script' : 'Typewriter'}</Text></Pressable>))}
            {row(<>{(layer.font === 'modern' ? ['light','regular','bold'] as const : ['regular','bold'] as const).map(weight => <Chip label={weight === 'light' ? 'Slim' : weight === 'bold' ? 'Bold' : 'Regular'} key={weight} active={layer.weight === weight} onPress={() => changeLayer({ weight })} />)}{layer.font !== 'script' && <Chip label="Italic" active={layer.italic} onPress={() => changeLayer({ italic: !layer.italic })} />}</>)}
            <Control label="Text size" min={14} max={96} value={layer.size} onChange={size => changeLayer({ size })} />
            <Control label="Spacing" min={-2} max={12} value={layer.spacing} onChange={spacing => changeLayer({ spacing })} />
            <Control label="Line height" min={0.9} max={1.8} step={0.05} value={layer.lineHeight} onChange={lineHeight => changeLayer({ lineHeight })} />
            {row(colors.map(color => <Pressable key={color} accessibilityRole="button" accessibilityLabel={`Text color ${color}`} accessibilityState={{ selected: layer.color === color }} onPress={() => changeLayer({ color })} style={[s.swatch, { backgroundColor: color, borderColor: layer.color === color ? t.text : t.line }]} />))}
            <TextInput accessibilityLabel="Custom text color hex" placeholder="Custom color, e.g. #C5FF63" placeholderTextColor={t.muted} autoCapitalize="characters" maxLength={7} style={s.input} onChangeText={color => /^#[0-9a-f]{6}$/i.test(color) && changeLayer({ color })} />
          </> : <Text style={s.hint}>Add a text layer to start styling.</Text>}
          <Button secondary icon="add" onPress={() => addText('Your words here')}>Add text layer</Button>
        </>}
        {tool === 'Effects' && <>
          <Text style={s.label}>Text effects</Text>{row((['plain','shadow','outline','glow','highlight'] as const).map(effect => <Chip key={effect} label={effect} active={layer?.effect === effect} onPress={() => changeLayer({ effect })} />))}
          {layer && <Control label="Text opacity" min={0.1} max={1} step={0.05} value={layer.opacity} onChange={opacity => changeLayer({ opacity })} />}
          <Text style={s.label}>Photo effects</Text>{row((['none','warm','cool','light-leak','vignette','lightning','film','sparkles'] as const).map(photoEffect => <Chip key={photoEffect} label={photoEffect.replace('-', ' ')} active={draft.photoEffect === photoEffect} onPress={() => change({ photoEffect })} />))}
          <Control label="Effect starts at (seconds)" min={0} max={Math.max(0,(draft.duration||6)-.5)} step={.1} value={draft.effectStart||0} onChange={effectStart=>change({effectStart,effectEnd:Math.max(effectStart+.5,draft.effectEnd||draft.duration||6)})}/>
          <Control label="Effect ends at (seconds)" min={(draft.effectStart||0)+.5} max={draft.duration||6} step={.1} value={draft.effectEnd||draft.duration||6} onChange={effectEnd=>change({effectEnd})}/>
        </>}
        {tool === 'Looks' && row(looks.map(look => <Pressable accessibilityRole="button" key={look.id} onPress={() => applyLook(look.id)} style={[s.look, { borderColor: draft.look === look.id ? look.accent : t.line }]}><Text style={{ color: look.accent, fontSize: 30 }}>✳</Text><Text style={s.label}>{look.name}</Text></Pressable>))}
        {tool === 'Frame' && <>
          {row((['portrait','square','story'] as const).map(value => <Chip key={value} label={value === 'portrait' ? '4:5 Feed' : value === 'square' ? '1:1 Square' : '9:16 Story'} active={draft.ratio === value} onPress={() => change({ ratio: value })} />))}
          <Control label="Photo zoom" min={1} max={3} step={0.05} value={draft.zoom} onChange={zoom => change({ zoom })} />
          <Control label="Left / right" min={-1} max={1} step={0.05} value={draft.panX} onChange={panX => change({ panX })} />
          <Control label="Up / down" min={-1} max={1} step={0.05} value={draft.panY} onChange={panY => change({ panY })} />
          {row(<><Chip label="Rotate 90°" onPress={() => !busy && void transformImage('rotate')} /><Chip label="Flip photo" onPress={() => !busy && void transformImage('flip')} /></>)}
        </>}
        {tool === 'Motion' && <>
          <Text style={s.label}>Photo movement</Text>{row((['still','slow-zoom','pan'] as const).map(photoMotion => <Chip key={photoMotion} label={photoMotion.replace('-', ' ')} active={draft.photoMotion === photoMotion} onPress={() => { change({ photoMotion }); setPlaying(true); }} />))}
          <Text style={s.label}>Words in motion</Text>{row((['still','float','reveal','pop'] as const).map(textMotion => <Chip key={textMotion} label={textMotion} active={draft.textMotion === textMotion} onPress={() => { change({ textMotion }); setPlaying(true); }} />))}
          <Text style={s.label}>Transitions</Text>{row((['fade','wipe','slide','cut'] as const).map(transition=><Chip key={transition} label={transition} active={(draft.transition||'fade')===transition} onPress={()=>{change({transition});setPlaying(true);}}/>))}
          {reduced && <Text style={s.hint}>Your phone’s Reduce Motion setting pauses animation.</Text>}
        </>}
        {tool==='Clips'&&<>
          <Text style={s.label}>Your photo sequence</Text>
          {(draft.moments?.length?draft.moments:[draft.moment]).map((moment,index,list)=><View key={moment.id} style={s.row}><Text style={s.label}>Clip {index+1}</Text><Chip label="Move left" onPress={()=>{if(!index)return;const moments=[...list];[moments[index-1],moments[index]]=[moments[index],moments[index-1]];change({moments,moment:moments[0]});}}/>{list.length>1&&<Chip label="Remove" onPress={()=>{const moments=list.filter((_,i)=>i!==index);change({moments,moment:moments[0]});}}/>}</View>)}
          <Control label="Video length (seconds)" min={3} max={30} value={draft.duration||6} onChange={duration=>change({duration,effectStart:Math.min(draft.effectStart||0,duration-.5),effectEnd:duration})}/>
          <Text style={s.hint}>Choose Life in Frames before spinning to create a sequence of up to six photos.</Text>
        </>}
        {tool === 'Layers' && <>
          {row(draft.layers.map(item => <Chip key={item.id} label={item.text.slice(0, 16) || 'Empty text'} active={selected === item.id} onPress={() => setSelected(item.id)} />))}
          <Text style={s.label}>Stickers</Text>{row(['♡','✦','↗','◯','✳','★'].map(sticker => <Chip key={sticker} label={sticker} onPress={() => addText(sticker)} />))}
          {layer && <><Control label="Rotation" min={-180} max={180} value={layer.rotation} onChange={rotation => changeLayer({ rotation })} />
            {row(<><Chip label="Bring forward" onPress={() => { const layers = [...draft.layers], index = layers.findIndex(item => item.id === layer.id); if (index < layers.length - 1) { [layers[index], layers[index + 1]] = [layers[index + 1], layers[index]]; change({ layers }); } }} /><Chip label="Send back" onPress={() => { const layers = [...draft.layers], index = layers.findIndex(item => item.id === layer.id); if (index > 0) { [layers[index], layers[index - 1]] = [layers[index - 1], layers[index]]; change({ layers }); } }} /><Chip label="Remove layer" onPress={() => { const layers = draft.layers.filter(item => item.id !== layer.id); change({ layers }); setSelected(layers[0]?.id ?? ''); }} /></>)}
          </>}
        </>}
        {tool === 'Caption' && <><Text style={s.label}>Your caption</Text><TextInput accessibilityLabel="Post caption" value={draft.caption} onChangeText={caption => change({ caption })} placeholder="Tell the story behind your moment…" placeholderTextColor={t.muted} multiline style={[s.input, { minHeight: 100 }]} />
          <Button secondary onPress={() => void Clipboard.setStringAsync(draft.caption).then(() => setMessage('Caption copied.'))}>Copy caption</Button></>}
      </Animated.View>
      {message ? <Text accessibilityLiveRegion="polite" style={s.message}>{message}</Text> : null}
      <View style={s.actions}><View style={{ flex: 1 }}><Button secondary disabled={busy} onPress={save}>Save draft</Button></View><View style={{ flex: 1 }}><Button icon="arrow-up" disabled={busy} onPress={exportPhoto}>Export photo</Button></View></View>
      <View style={{paddingHorizontal:18,paddingTop:12}}><Button icon="videocam-outline" disabled={busy} onPress={()=>void exportVideo()}>Export MP4 video</Button></View>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 7 },
  eyebrow: { color: t.lime, fontSize: 9, letterSpacing: 2, textAlign: 'center' }, heading: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 15, marginTop: 5 },
  icon: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  canvasArea: { alignItems: 'center', paddingVertical: 14 }, transport: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  hint: { color: t.muted, fontSize: 11, lineHeight: 17, flexShrink: 1 }, tools: { paddingHorizontal: 18, gap: 8, paddingVertical: 12 },
  tray: { marginHorizontal: 18, padding: 17, borderRadius: 24, backgroundColor: t.panel, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, label: { color: t.text, fontSize: 12, fontFamily: 'Inter_400Regular' },
  input: { borderColor: t.line, borderWidth: 1, borderRadius: 12, padding: 12, color: t.text, fontSize: 16, backgroundColor: t.bg },
  font: { padding: 11, borderRadius: 12, borderColor: t.line, borderWidth: 1, minWidth: '45%', flexGrow: 1, minHeight: 46 },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 2 }, look: { borderWidth: 1, borderRadius: 18, padding: 13, flexGrow: 1, minWidth: '44%', gap: 7 },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 18 }, message: { color: t.lime, padding: 18, fontSize: 12 },
});
```

## `src/components/PostCanvas.tsx`

```tsx
import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { OverlayLayer, PostDraft } from '../models';
import { fontName, theme as t } from './theme';
import { useReducedMotion } from './useReducedMotion';
import { frameAt } from '../video/timeline';

function Layer({ layer, width, height, selected, editable, onSelect, onMove, float }: {
  layer: OverlayLayer; width: number; height: number; selected: boolean; editable: boolean;
  onSelect: () => void; onMove: (x: number, y: number) => void; float: Animated.AnimatedInterpolation<number> | number;
}) {
  const position = useRef(new Animated.ValueXY({ x: layer.x * width, y: layer.y * height })).current;
  const current = useRef(layer); current.current = layer;
  const handlers = useRef({ onSelect, onMove }); handlers.current = { onSelect, onMove };
  const [textHeight, setTextHeight] = useState(layer.size);
  useEffect(() => { position.setValue({ x: layer.x * width, y: layer.y * height }); }, [layer.x, layer.y, width, height, position]);
  const gesture = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => editable,
    onPanResponderGrant: () => handlers.current.onSelect(),
    onPanResponderMove: (_, state) => position.setValue({ x: current.current.x * width + state.dx, y: current.current.y * height + state.dy }),
    onPanResponderRelease: (_, state) => handlers.current.onMove(Math.max(0.03, Math.min(0.97, current.current.x + state.dx / width)), Math.max(0.03, Math.min(0.97, current.current.y + state.dy / height))),
    onPanResponderTerminationRequest: () => false,
  }), [width, height, editable, position]);
  const size = layer.size * width / 360;
  const style: TextStyle = {
    color: layer.color, fontFamily: fontName(layer), fontSize: size, lineHeight: size * layer.lineHeight,
    letterSpacing: layer.spacing, textAlign: 'center',
    ...(layer.effect === 'shadow' ? { textShadowColor: '#000000bb', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } } : {}),
    ...(layer.effect === 'glow' ? { textShadowColor: layer.color, textShadowRadius: 15, textShadowOffset: { width: 0, height: 0 } } : {}),
    ...(layer.effect === 'highlight' ? { backgroundColor: '#141817d9', padding: 7 } : {}),
  };
  return <Animated.View {...gesture.panHandlers} accessible accessibilityRole={editable ? 'button' : 'text'} accessibilityLabel={`Text layer: ${layer.text}`} accessibilityHint={editable ? 'Drag to reposition. Use the text tray to edit.' : undefined}
    style={{ position: 'absolute', left: 0, top: 0, width: width * 0.88, opacity: layer.opacity,
      transform: [{ translateX: Animated.subtract(position.x, width * 0.44) }, { translateY: Animated.subtract(position.y, textHeight / 2) }, { rotate: `${layer.rotation}deg` }],
      borderWidth: selected && editable ? 1 : 0, borderStyle: 'dashed', borderColor: t.lime }}>
    <Animated.View style={{ transform: [{ translateY: float }] }}>
      {layer.effect === 'outline' && [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]].map(([x,y]) =>
        <Text key={`${x},${y}`} accessible={false} style={[style, { position: 'absolute', top: y * 1.3, left: x * 1.3, right: -x * 1.3, color: '#101314' }]}>{layer.text}</Text>)}
      <Text onLayout={event => setTextHeight(event.nativeEvent.layout.height)} style={style}>{layer.text}</Text>
    </Animated.View>
  </Animated.View>;
}

export const PostCanvas = forwardRef<React.ComponentRef<typeof View>, {
  draft: PostDraft; width: number; height: number; selected: string; editing: boolean; playing: boolean;
  onSelect: (id: string) => void; onLayerMove: (id: string, x: number, y: number) => void;
  onImageMove: (patch: Partial<PostDraft>) => void;
  frameTime?: number;
}>(function PostCanvas({ draft, width, height, selected, editing, playing, onSelect, onLayerMove, onImageMove, frameTime }, ref) {
  const phase = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const [clock,setClock]=useState(0);
  useEffect(()=>{if(!playing||reduced||frameTime!==undefined)return;const started=Date.now();const timer=setInterval(()=>setClock((Date.now()-started)/1000),40);return()=>clearInterval(timer);},[playing,reduced,frameTime,draft.id]);
  const elapsed=frameTime??clock;
  const scene=frameAt(draft,elapsed);
  const moment=scene.moments[scene.index];
  const nextMoment=scene.moments[scene.next];
  const transition=Math.max(0,(scene.progress-.82)/.18);
  const current = useRef(draft); current.current = draft;
  const callbacks = useRef({ onImageMove }); callbacks.current = { onImageMove };
  const imageGesture = useRef({ distance: 0, zoom: 1, panX: 0, panY: 0 });
  useEffect(() => {
    phase.setValue(0);
    if (!playing || reduced || (draft.photoMotion === 'still' && draft.textMotion === 'still')) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(phase, { toValue: 1, duration: 3000, useNativeDriver: true }),
      Animated.timing(phase, { toValue: 0, duration: 3000, useNativeDriver: true }),
    ]));
    animation.start(); return () => animation.stop();
  }, [playing, reduced, draft.photoMotion, draft.textMotion, phase]);
  const imageHandlers = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (event, state) => editing && (event.nativeEvent.touches.length > 1 || Math.abs(state.dx) + Math.abs(state.dy) > 5),
    onPanResponderGrant: event => {
      const touches = event.nativeEvent.touches;
      imageGesture.current = { distance: touches.length > 1 ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY) : 0, zoom: current.current.zoom, panX: current.current.panX, panY: current.current.panY };
    },
    onPanResponderRelease: (event, state) => {
      const touches = event.nativeEvent.changedTouches;
      if (imageGesture.current.distance && touches.length > 1) {
        const distance = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
        callbacks.current.onImageMove({ zoom: Math.max(1, Math.min(3, imageGesture.current.zoom * distance / imageGesture.current.distance)) });
      } else callbacks.current.onImageMove({ panX: Math.max(-1, Math.min(1, imageGesture.current.panX + state.dx / width * 2)), panY: Math.max(-1, Math.min(1, imageGesture.current.panY + state.dy / height * 2)) });
    },
  }), [editing, width, height]);
  const imageAspect = moment.width / Math.max(1, moment.height);
  const baseWidth = Math.max(width, height * imageAspect), baseHeight = baseWidth / imageAspect;
  const imageWidth = baseWidth * draft.zoom, imageHeight = baseHeight * draft.zoom;
  const left = (width - imageWidth) / 2 + draft.panX * (imageWidth - width) / 2;
  const top = (height - imageHeight) / 2 + draft.panY * (imageHeight - height) / 2;
  const moving = (playing && !reduced)||frameTime!==undefined;
  const float = moving && draft.textMotion === 'float' ? Math.sin(elapsed*1.7)*13 : 0;
  const reveal=moving?Math.min(1,scene.time/.7):1;
  const effectActive=elapsed>=(draft.effectStart||0)&&elapsed<=(draft.effectEnd??scene.duration);
  return <View ref={ref} collapsable={false} style={{ width, height, overflow: 'hidden', backgroundColor: '#131718' }}>
    <View {...imageHandlers.panHandlers} style={StyleSheet.absoluteFill}>
      <Image source={{ uri: moment.uri }} resizeMode="stretch" style={{ position: 'absolute', width: imageWidth, height: imageHeight, left, top,
        transform: [{ scale: moving && draft.photoMotion === 'slow-zoom' ? 1+scene.progress*.12 : draft.photoMotion==='pan'?1.15:1 },{translateX:moving&&draft.photoMotion==='pan'?(scene.progress-.5)*width*.14:0}] }} />
      {scene.moments.length>1&&transition>0&&draft.transition!=='cut'&&<Image source={{uri:nextMoment.uri}} resizeMode="cover" style={{position:'absolute',width,height,left:draft.transition==='slide'?width*(1-transition):0,opacity:draft.transition==='fade'||!draft.transition?transition:1,...(draft.transition==='wipe'?{width:width*transition}:{} )}} />}
      {draft.photoEffect === 'warm' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#fba34d', opacity: 0.18 }]} />}
      {draft.photoEffect === 'cool' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#487ae2', opacity: 0.18 }]} />}
      {draft.photoEffect === 'light-leak' && <LinearGradient pointerEvents="none" colors={['#ff8b4e77', '#f6d3fc22', '#00000000']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.8 }} style={StyleSheet.absoluteFill} />}
      {draft.photoEffect === 'vignette' && <>
        <LinearGradient pointerEvents="none" colors={['#000000b0', '#00000000', '#000000b0']} style={StyleSheet.absoluteFill} />
        <LinearGradient pointerEvents="none" colors={['#00000090', '#00000000', '#00000090']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </>}
      {draft.look === 'the-cover' && <View pointerEvents="none" style={{ position: 'absolute', inset: 13, borderColor: '#ffffff99', borderWidth: 1 }} />}
      {effectActive&&draft.photoEffect==='lightning'&&[.08,.8].map((x,i)=><Text key={i} pointerEvents="none" style={{position:'absolute',left:width*x,top:height*.15,fontSize:height*.44,color:'#d4f7ff',textShadowColor:'#77dfff',textShadowRadius:18,opacity:.6+Math.sin(elapsed*3)*.2,transform:[{rotate:i?'12deg':'-12deg'}]}}>ϟ</Text>)}
      {effectActive&&draft.photoEffect==='sparkles'&&Array.from({length:12},(_,i)=><Text key={i} pointerEvents="none" style={{position:'absolute',left:(i*73%100)/100*width,top:(i*29%100)/100*height,fontSize:16+i%3*6,color:'#fff1d2',opacity:.5+Math.sin(elapsed*2+i)*.35}}>✦</Text>)}
      {effectActive&&draft.photoEffect==='film'&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:'#ffedba10',borderLeftWidth:width*.025,borderRightWidth:width*.025,borderColor:'#141312'}]}/>}
    </View>
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: moving && draft.textMotion === 'reveal' ? reveal : 1,transform:[{translateY:moving&&draft.textMotion==='reveal'?(1-reveal)*25:0},{scale:moving&&draft.textMotion==='pop'?.8+.2*reveal:1}] }]}>
      {draft.layers.map(layer => <Layer key={layer.id} layer={layer} width={width} height={height} selected={selected === layer.id} editable={editing} onSelect={() => onSelect(layer.id)}
        onMove={(x, y) => onLayerMove(layer.id, x, y)} float={float} />)}
    </View>
  </View>;
});
```

## `src/components/RemindersScreen.tsx`

```tsx
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { ReminderStatus } from '../reminders/service';
import { defaultPreferences, displayTime, effectiveMinute, type ReminderPreferences } from '../reminders/planner';
import { Button, Chip } from './controls';
import { theme as t } from './theme';

export function RemindersScreen({ status, busy, onChange, onSnooze, onDone }: {
  status: ReminderStatus | null; busy: boolean;
  onChange: (patch: Partial<ReminderPreferences>, ask?: boolean) => void; onSnooze: () => void; onDone: () => void;
}) {
  const prefs = status?.preferences ?? defaultPreferences;
  const [picker, setPicker] = useState<'minuteOfDay' | 'quietStart' | 'quietEnd' | null>(null);
  const pickerDate = new Date(); pickerDate.setHours(Math.floor(prefs[picker ?? 'minuteOfDay'] / 60), prefs[picker ?? 'minuteOfDay'] % 60, 0, 0);
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.kicker}>A LITTLE FOLLOW-THROUGH</Text><Text style={s.title}>Your moments.\nA gentle nudge.</Text>
    <Text style={s.description}>You already have something worth sharing. Choose when you want a little encouragement.</Text>
    <View style={s.panel}><View style={s.switchRow}><View style={{ flex: 1 }}><Text style={s.label}>Creative reminders</Text><Text style={s.small}>Silent · no badge count · your schedule</Text></View>
      <Switch accessibilityLabel="Enable creative reminders" value={prefs.enabled} disabled={busy} onValueChange={enabled => onChange({ enabled }, enabled)} trackColor={{ false: t.line, true: t.lime }} thumbColor={prefs.enabled ? t.bg : t.muted} />
    </View></View>
    <Text style={s.label}>Your rhythm</Text><View style={s.row}><Chip label="3 times a week" active={JSON.stringify(prefs.days) === '[1,3,5]'} onPress={() => onChange({ days: [1,3,5] })} /><Chip label="Daily" active={prefs.days.length === 7} onPress={() => onChange({ days: [0,1,2,3,4,5,6] })} /></View>
    <View style={s.row}>{['S','M','T','W','T','F','S'].map((name, index) => <Pressable accessibilityRole="button" key={index} accessibilityLabel={['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][index]} accessibilityState={{ selected: prefs.days.includes(index) }} onPress={() => {
      if (prefs.days.length === 1 && prefs.days.includes(index)) return;
      onChange({ days: prefs.days.includes(index) ? prefs.days.filter(day => day !== index) : [...prefs.days, index].sort() });
    }} style={[s.day, prefs.days.includes(index) && { backgroundColor: t.lime }]}><Text style={{ color: prefs.days.includes(index) ? t.bg : t.text }}>{name}</Text></Pressable>)}</View>
    <View style={s.panel}>{(['minuteOfDay','quietStart','quietEnd'] as const).map(field => <Pressable accessibilityRole="button" key={field} onPress={() => setPicker(picker === field ? null : field)} style={s.timeRow}><Text style={s.label}>{field === 'minuteOfDay' ? 'Nudge me at' : field === 'quietStart' ? 'Quiet hours begin' : 'Quiet hours end'}</Text><Text style={s.time}>{displayTime(prefs[field])}</Text></Pressable>)}
      {picker && <DateTimePicker value={pickerDate} mode="time" display="spinner" themeVariant="dark" onChange={(_, value) => value && onChange({ [picker]: value.getHours() * 60 + value.getMinutes() })} />}
    </View>
    {effectiveMinute(prefs) !== prefs.minuteOfDay && <Text style={s.small}>Your selected time is quiet. Your reminder will wait until {displayTime(effectiveMinute(prefs))}.</Text>}
    {status?.permission === 'blocked' && <Button secondary onPress={() => void Linking.openSettings()}>Open notification settings</Button>}
    <Text accessibilityLiveRegion="polite" style={s.small}>{!prefs.enabled ? 'Reminders are off. Turn them on whenever you want.' : prefs.pausedUntil && Date.parse(prefs.pausedUntil) > Date.now() ? `Paused until ${new Date(prefs.pausedUntil).toLocaleDateString()}.` : status?.nextDate ? `Next nudge: ${new Date(status.nextDate).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'No reminder is currently scheduled.'}</Text>
    <View style={s.row}><Chip label="Done for today" onPress={onDone} /><Chip label="In an hour" onPress={onSnooze} /></View>
    <Button secondary disabled={busy || !prefs.enabled} onPress={() => { const date = new Date(); date.setDate(date.getDate() + 7); onChange({ pausedUntil: prefs.pausedUntil ? null : date.toISOString() }); }}>{prefs.pausedUntil ? 'Resume reminders' : 'Pause for a week'}</Button>
    <Text style={s.small}>One routine reminder per chosen day. No missed-day guilt. Saving a draft also clears today’s reminder.</Text>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 19, paddingBottom: 36 }, kicker: { color: t.lime, fontSize: 10, letterSpacing: 1.6 },
  title: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 32, lineHeight: 35, letterSpacing: -1.2 },
  description: { color: t.muted, fontSize: 14, lineHeight: 22 }, panel: { backgroundColor: t.panel, padding: 17, borderRadius: 22, gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 15 }, label: { color: t.text, fontSize: 13, fontFamily: 'Inter_700Bold' },
  small: { color: t.muted, fontSize: 12, lineHeight: 19, marginTop: 4 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { minWidth: 36, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.elevated },
  timeRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, time: { color: t.lime, fontSize: 16 },
});
```

## `src/components/RouletteHome.tsx`

```tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, Image, Linking, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type * as MediaLibrary from 'expo-media-library/legacy';
import { looks, type Moment, type PostDraft } from '../models';
import { accessScope, allowedPhotos, askForPhotos, changeSelectedPhotos, photosPermission, resolvePhoto, watchPhotoChanges, type PhotoAccess } from '../photos/library';
import { PhotoBag } from '../photos/shuffle';
import { createPost } from '../photos/createPost';
import { PostCanvas } from './PostCanvas';
import { theme as t } from './theme';

const sampleSource = Image.resolveAssetSource(require('../../assets/template-neon.jpg'));
if (!sampleSource) throw new Error('The bundled template photo is missing.');
const sample: Moment = { id: 'demo-neon', uri: sampleSource.uri, width: sampleSource.width ?? 1080, height: sampleSource.height ?? 1920, importedAt: '' };
const noop = () => undefined;

export function RouletteHome({ moments, onImport, onEdit, onKeep, busy, templates = false }: {
  moments: Moment[]; onImport: () => void; onEdit: (draft: PostDraft) => void;
  onKeep: (draft: PostDraft) => Promise<void>; busy: boolean; templates?: boolean;
}) {
  const { width } = useWindowDimensions(), insets = useSafeAreaInsets();
  const [height, setHeight] = useState(650), [access, setAccess] = useState<PhotoAccess>('none');
  const [assets, setAssets] = useState<MediaLibrary.Asset[]>([]), [draft, setDraft] = useState(() => createPost(sample, 'main-character'));
  const [working, setWorking] = useState(false), [message, setMessage] = useState(''), [lookIndex, setLookIndex] = useState(0);
  const bag = useRef(new PhotoBag()), assetsRef = useRef(assets), draftRef = useRef(draft), operation = useRef(false);
  const spinAnimation = useRef(new Animated.Value(0)).current, swipeStart = useRef(0), refreshVersion = useRef(0);
  const mounted = useRef(true);
  assetsRef.current = assets; draftRef.current = draft;
  const reload = useCallback(async () => {
    const version = ++refreshVersion.current;
    const permission = await photosPermission();
    const scope = accessScope(permission);
    if (!mounted.current || version !== refreshVersion.current) return [];
    setAccess(scope);
    const next = scope === 'none' ? [] : await allowedPhotos();
    if (!mounted.current || version !== refreshVersion.current) return [];
    assetsRef.current = next; setAssets(next);
    // A withdrawn library selection must not remain as the current preview.
    if (draftRef.current.moment.id.startsWith('library-') && !next.some(a => 'library-' + a.id === draftRef.current.moment.id)) setDraft(createPost(sample));
    return next;
  }, []);
  useEffect(() => {
    mounted.current = true;
    void reload().catch(() => setMessage('Photos access needs another try. You can still add photos.'));
    const app = AppState.addEventListener('change', state => { if (state === 'active') void reload().catch(() => setMessage('Your library could not refresh.')); });
    const library = watchPhotoChanges(() => { void reload().catch(() => setMessage('Your library could not refresh.')); });
    return () => { mounted.current = false; ++refreshVersion.current; app.remove(); library.remove(); };
  }, [reload]);
  useEffect(() => {
    if (moments.length) { setDraft(createPost(moments[moments.length - 1])); setMessage(`${moments.length} photos ready. Spin to create another post.`); }
  }, [moments]);

  async function connect() {
    if (operation.current) return;
    operation.current = true; setWorking(true);
    try {
      const current = await photosPermission();
      if (!current.canAskAgain && accessScope(current) === 'none') {
        Alert.alert('Choose your Photos access', 'Open Settings to allow full or limited photo access. You can also add photos without changing access.', [{ text: 'Add photos', onPress: onImport }, { text: 'Settings', onPress: () => void Linking.openSettings() }, { text: 'Cancel', style: 'cancel' }]);
        return;
      }
      const permission = await askForPhotos();
      if (accessScope(permission) === 'none') { setAccess('none'); setMessage('Photos access is off. Add selected photos to spin instead.'); return; }
      const next = await reload();
      setMessage(next.length ? `${next.length.toLocaleString()} allowed photos ready to spin.` : 'No photos are allowed yet. Choose photos to start.');
    } catch { setMessage('Photos could not connect. Try Add photos, or check Photos access in Settings.'); }
    finally { operation.current = false; setWorking(false); }
  }
  async function spin() {
    if (operation.current || busy) return;
    if (!assetsRef.current.length && !moments.length) { await connect(); return; }
    operation.current = true; setWorking(true); setMessage('Finding your next post…');
    spinAnimation.setValue(0);
    Animated.timing(spinAnimation, { toValue: 1, duration: 950, useNativeDriver: true }).start();
    try {
      let moment: Moment | undefined;
      if (assetsRef.current.length) {
        const permission = await photosPermission();
        if (accessScope(permission) === 'none') { await reload(); setMessage('Photos access changed. Add photos or reconnect your library.'); return; }
        // Retry unavailable or withdrawn library assets without losing the rest of the set.
        const candidates = [...assetsRef.current];
        for (let attempts = 0; attempts < Math.min(8, candidates.length); attempts++) {
          const id = bag.current.next(candidates.map(a => a.id));
          const asset = candidates.find(a => a.id === id);
          if (!asset) break;
          try { moment = await resolvePhoto(asset); break; }
          catch { candidates.splice(candidates.indexOf(asset), 1); }
        }
      } else {
        const id = bag.current.next(moments.map(m => m.id)); moment = moments.find(m => m.id === id);
      }
      if (!moment) { setMessage('That photo could not open. Try another spin or add photos.'); return; }
      const look=templates?looks[lookIndex].id:looks[Math.floor(Math.random()*looks.length)].id;
      const extra:Moment[]=[];
      if(look==='life-in-frames'||look==='after-hours'||look==='golden-hour'||look==='the-details'){
        const shuffled=[...assetsRef.current].filter(a=>'library-'+a.id!==moment!.id).sort(()=>Math.random()-.5).slice(0,5);
        for(const asset of shuffled){try{extra.push(await resolvePhoto(asset));}catch{}}
        if(!extra.length)extra.push(...moments.filter(m=>m.id!==moment!.id));
      }
      const next = createPost(moment,look,extra);
      setLookIndex(looks.findIndex(l=>l.id===look));
      // The spin produces the styled post, not a selection that requires opening the editor.
      setDraft(next); setMessage('Your post is ready. Keep it, edit it, or spin again.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(noop);
    } catch { setMessage('This spin needs another try. Your photos and saved drafts are safe.'); }
    finally { operation.current = false; setWorking(false); }
  }
  function browse(direction: number) {
    const index = (lookIndex + direction + looks.length) % looks.length;
    setLookIndex(index); setDraft(createPost(draft.moment, looks[index].id, moments));
  }
  async function manage() {
    try { if (access === 'limited') { await changeSelectedPhotos(); await reload(); } else await Linking.openSettings(); }
    catch { setMessage('Open Settings to change Photos access.'); }
  }
  async function keep() {
    if (working || draft.moment.id.startsWith('demo-')) { if (!working) onImport(); return; }
    setWorking(true);
    try { await onKeep(draft); setMessage('Draft saved. Keep spinning whenever you want.'); }
    catch { setMessage('Your draft could not save. Please try again before leaving.'); }
    finally { setWorking(false); }
  }
  return <View style={s.root} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
    <View onTouchStart={event => { swipeStart.current = event.nativeEvent.pageY; }} onTouchEnd={event => { const distance = event.nativeEvent.pageY - swipeStart.current; if (templates && Math.abs(distance) > 70) browse(distance < 0 ? 1 : -1); }} style={StyleSheet.absoluteFill}>
      <PostCanvas key={draft.id} draft={draft} width={width} height={height} selected="" editing={false} playing={!working} onSelect={noop} onLayerMove={noop} onImageMove={noop} />
    </View>
    <LinearGradient pointerEvents="none" colors={['#07090bd9', '#07090b00', '#07090b00', '#07090bfa']} locations={[0, .24, .55, 1]} style={StyleSheet.absoluteFill} />
    <View style={[s.top, { paddingTop: Math.max(10, insets.top) }]}>
      <View><Text style={s.brand}><Text style={{ color: t.lime }}>✳</Text> post roulette</Text><Text style={s.eyebrow}>{templates ? 'SWIPE TO FIND YOUR LOOK' : 'YOUR LIFE. ALREADY CONTENT.'}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Add photos" style={s.add} disabled={working || busy} onPress={onImport}><Ionicons name="images-outline" color="white" size={18} /><Text style={s.addText}>Add photos</Text></Pressable>
    </View>
    {working && <View style={s.spinning} pointerEvents="none"><Animated.View style={[s.ring, { transform: [{ perspective: 800 }, { rotateX: '30deg' }, { rotate: spinAnimation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1080deg'] }) }] }]}><Text style={s.ringStar}>✳</Text></Animated.View><ActivityIndicator color={t.lime} /><Text style={s.ready}>Creating your next post…</Text></View>}
    <View style={s.side}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous template" onPress={() => browse(-1)} style={s.icon}><Ionicons name="chevron-up" size={25} color="white" /></Pressable>
      <Text style={s.position}>{lookIndex + 1} / {looks.length}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next template" onPress={() => browse(1)} style={s.icon}><Ionicons name="chevron-down" size={25} color="white" /></Pressable>
    </View>
    <View style={s.bottom}>
      <View style={s.status}><View style={s.dot} /><Text style={s.statusText}>{draft.moment.id.startsWith('demo-') ? 'SAMPLE TEMPLATE' : 'CREATED FROM YOUR PHOTOS'} · {draft.duration||6} SEC · {draft.moments?.length||1} PHOTOS</Text></View>
      <Text style={s.name}>{looks.find(l => l.id === draft.look)?.name}</Text>
      <Text style={s.caption}>{draft.caption}</Text>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" disabled={working || busy} onPress={() => void spin()} style={[s.spin, working && { opacity: .5 }]}><Ionicons name="shuffle" color="#10200c" size={24} /><Text style={s.spinText}>{templates ? 'Use template' : 'Spin my camera roll'}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Keep this post" onPress={() => void keep()} style={s.keep}><Ionicons name="bookmark-outline" size={25} color="white" /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit this post" onPress={() => onEdit(draft)} style={s.keep}><Ionicons name="options-outline" size={25} color="white" /></Pressable>
      </View>
      {access === 'none' ? <Pressable onPress={() => void connect()} accessibilityRole="button"><Text style={s.access}>Connect Photos · choose full or limited access</Text></Pressable> : <Pressable onPress={() => void manage()} accessibilityRole="button"><Text style={s.access}>{access === 'limited' ? 'Selected photos' : 'Full Photos access'} · {assets.length.toLocaleString()} in your mix · Manage</Text></Pressable>}
      {message ? <Text accessibilityLiveRegion="polite" style={s.message}>{message}</Text> : null}
    </View>
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08090b', overflow: 'hidden' }, top: { position: 'absolute', top: 0, left: 0, right: 0, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: 'white', fontFamily: 'Inter_700Bold', fontSize: 22, letterSpacing: -.9 }, eyebrow: { fontSize: 8, color: '#d7e2d7', letterSpacing: 2, marginTop: 7 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, minHeight: 44, borderWidth: 1, borderColor: '#ffffff55', borderRadius: 24, backgroundColor: '#0c161c55' }, addText: { color: 'white', fontSize: 12, fontFamily: 'Inter_700Bold' },
  side: { position: 'absolute', right: 16, top: '40%', alignItems: 'center', gap: 5 }, icon: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#07090b55' }, position: { color: 'white', fontSize: 10 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 14, gap: 10 }, status: { flexDirection: 'row', gap: 7, alignItems: 'center' }, dot: { width: 5, height: 5, backgroundColor: t.lime, borderRadius: 3 }, statusText: { color: '#d6e3d0', letterSpacing: 1.4, fontSize: 8 }, name: { color: 'white', fontFamily: 'Inter_700Bold', fontSize: 29, letterSpacing: -1.1 }, caption: { color: '#d8dada', fontSize: 12, maxWidth: '85%', lineHeight: 18 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 }, spin: { flex: 1, minHeight: 58, borderRadius: 18, backgroundColor: t.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, boxShadow: '0 4px 24px #b4ff5325' }, spinText: { color: '#10200c', fontFamily: 'Inter_700Bold', fontSize: 14 }, keep: { width: 48, minHeight: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderColor: '#ffffff33', borderWidth: 1, backgroundColor: '#18201c66' },
  access: { color: '#c4cec1', fontSize: 10, textAlign: 'center', paddingVertical: 8 }, message: { color: '#d9f6cb', fontSize: 11, lineHeight: 15, textAlign: 'center' },
  spinning: { ...StyleSheet.absoluteFill, zIndex: 2, backgroundColor: '#07110be8', justifyContent: 'center', alignItems: 'center', gap: 20 }, ring: { width: 240, height: 240, borderRadius: 140, borderColor: t.lime, borderWidth: 3, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', boxShadow: '0 0 80px #b6f56a44' }, ringStar: { color: t.lime, fontSize: 110 }, ready: { color: 'white', fontFamily: 'Inter_700Bold', fontSize: 18 },
});
```

## `src/components/controls.tsx`

```tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { theme as t } from './theme';

export function Button({ children, onPress, secondary = false, disabled = false, icon }: {
  children: string; onPress: () => void; secondary?: boolean; disabled?: boolean; icon?: React.ComponentProps<typeof Ionicons>['name'];
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, pressed && { transform: [{ scale: 0.97 }] }, disabled && { opacity: 0.4 }]}>
    {icon && <Ionicons name={icon} color={secondary ? t.text : t.bg} size={20} />}
    <Text style={[styles.buttonText, secondary && { color: t.text }]}>{children}</Text>
  </Pressable>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress} style={[styles.chip, active && { backgroundColor: t.lime, borderColor: t.lime }]}>
    <Text style={[styles.chipText, active && { color: t.bg }]}>{label}</Text>
  </Pressable>;
}

export function Control({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void;
}) {
  return <View style={styles.control}><Text style={styles.label}>{label}</Text>
    <Slider accessibilityLabel={label} minimumValue={min} maximumValue={max} value={value} step={step}
      onValueChange={onChange} minimumTrackTintColor={t.lime} maximumTrackTintColor={t.line} thumbTintColor={t.lime} style={{ flex: 1 }} />
    <Text style={styles.value}>{Math.round(value * (step < 1 ? 100 : 1))}{step < 1 ? '%' : ''}</Text>
  </View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 18, backgroundColor: t.lime, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  secondary: { backgroundColor: t.elevated, borderWidth: 1, borderColor: t.line },
  buttonText: { color: t.bg, fontFamily: 'Inter_700Bold', fontSize: 14 },
  chip: { minHeight: 44, borderRadius: 15, borderColor: t.line, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: t.text, fontFamily: 'Inter_400Regular', fontSize: 12 },
  control: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  label: { color: t.muted, width: 82, fontSize: 12 }, value: { color: t.text, width: 40, fontSize: 11, textAlign: 'right' },
});
```

## `src/components/theme.ts`

```typescript
import type { OverlayLayer } from '../models';

export const theme = {
  bg: '#090b0c', panel: '#16191c', elevated: '#22272b', line: '#30373b',
  text: '#f6f7f3', muted: '#a7b0b1', lime: '#c5ff63', lilac: '#c3afff', coral: '#ff907c',
};

export function fontName(layer: Pick<OverlayLayer, 'font' | 'weight' | 'italic'>): string {
  if (layer.font === 'editorial') {
    if (layer.italic) return layer.weight === 'bold' ? 'PlayfairDisplay_700Bold_Italic' : 'PlayfairDisplay_400Regular_Italic';
    return layer.weight === 'bold' ? 'PlayfairDisplay_700Bold' : 'PlayfairDisplay_400Regular';
  }
  if (layer.font === 'script') return layer.weight === 'bold' ? 'DancingScript_700Bold' : 'DancingScript_400Regular';
  if (layer.font === 'mono') {
    if (layer.italic) return layer.weight === 'bold' ? 'SpaceMono_700Bold_Italic' : 'SpaceMono_400Regular_Italic';
    return layer.weight === 'bold' ? 'SpaceMono_700Bold' : 'SpaceMono_400Regular';
  }
  const prefix = layer.weight === 'light' ? 'Inter_300Light' : layer.weight === 'bold' ? 'Inter_700Bold' : 'Inter_400Regular';
  return layer.italic ? `${prefix}_Italic` : prefix;
}
```

## `src/components/useReducedMotion.ts`

```typescript
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => setReduced(true));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);
  return reduced;
}
```

## `src/models.ts`

```typescript
export type Moment = {
  id: string;
  uri: string;
  width: number;
  height: number;
  importedAt: string;
};

export type Look = 'main-character' | 'soft-sunday' | 'the-cover' | 'golden-hour' | 'something-coming' | 'after-hours' | 'life-in-frames' | 'the-details';
export type OverlayLayer = {
  id: string; text: string; x: number; y: number; size: number;
  color: string; font: 'modern' | 'editorial' | 'mono' | 'script';
  weight: 'light' | 'regular' | 'bold'; italic: boolean;
  spacing: number; lineHeight: number; rotation: number; opacity: number;
  effect: 'plain' | 'shadow' | 'outline' | 'glow' | 'highlight';
};
export type PostDraft = {
  id: string;
  moment: Moment;
  caption: string;
  look: Look;
  ratio: 'portrait' | 'square' | 'story';
  layers: OverlayLayer[];
  zoom: number;
  panX: number;
  panY: number;
  photoMotion: 'still' | 'slow-zoom' | 'pan';
  textMotion: 'still' | 'float' | 'reveal' | 'pop';
  photoEffect: 'none' | 'warm' | 'cool' | 'light-leak' | 'vignette' | 'lightning' | 'film' | 'sparkles';
  moments?: Moment[];
  duration?: number;
  transition?: 'fade' | 'wipe' | 'slide' | 'cut';
  effectStart?: number;
  effectEnd?: number;
  createdAt: string;
  updatedAt: string;
};

export const looks: { id: Look; name: string; accent: string; text: string }[] = [
  { id: 'main-character', name: 'Main Character', accent: '#c5ff63', text: 'Main character energy.' },
  { id: 'soft-sunday', name: 'Soft Sunday', accent: '#f1d9cb', text: 'A little more of this.' },
  { id: 'the-cover', name: 'The Cover', accent: '#ddd2fc', text: 'This is your moment.' },
  { id: 'golden-hour', name: 'Golden Hour', accent: '#f0b66c', text: 'Good things take their time.' },
  { id: 'something-coming', name: 'Something Coming', accent: '#ff907c', text: 'Watch this space.' },
  { id: 'after-hours', name: 'After Hours', accent: '#77dbdf', text: 'AFTER\nHOURS.' },
  { id: 'life-in-frames', name: 'Life in Frames', accent: '#ff916c', text: 'LIFE\nLATELY.' },
  { id: 'the-details', name: 'The Details', accent: '#f0e4cb', text: 'IT’S IN\nTHE DETAILS.' },
];

export function newDraft(moment: Moment): PostDraft {
  const now = new Date().toISOString();
  return { id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, moment,
    caption: '', look: 'main-character', ratio: 'portrait', zoom: 1, panX: 0, panY: 0, photoMotion: 'still', textMotion: 'still', photoEffect: 'none',
    layers: [newLayer('Main character energy.', 'title')],
    createdAt: now, updatedAt: now };
}

export function newLayer(text: string, id = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`): OverlayLayer {
  return { id, text, x: 0.5, y: 0.73, size: 36, color: '#ffffff', font: 'modern',
    weight: 'bold', italic: false, spacing: 0, lineHeight: 1.1, rotation: 0, opacity: 1, effect: 'shadow' };
}
```

## `src/photos/createPost.ts`

```typescript
import { looks, newDraft, newLayer, type Look, type Moment, type PostDraft } from '../models';

const words: Record<Look, string> = {
  'main-character': 'MAIN\nCHARACTER.', 'soft-sunday': 'a little more\nof this.',
  'the-cover': 'THE\nMOMENT.', 'golden-hour': 'Life,\nbeautifully.',
  'something-coming': 'NEXT\nCHAPTER.',
  'after-hours': 'AFTER\nHOURS.', 'life-in-frames': 'LIFE\nLATELY.', 'the-details': 'IT’S IN\nTHE DETAILS.',
};
const captions = ['Some moments deserve to leave the camera roll. ✨', 'A little piece of life, worth keeping.', 'The everyday deserves its own spotlight.'];

export function createPost(moment: Moment, look: Look = looks[Math.floor(Math.random() * looks.length)].id, extra: Moment[] = []): PostDraft {
  const draft = newDraft(moment);
  const title = { ...newLayer(words[look], 'title'), y: .43, size: look === 'main-character' ? 51 : 46,
    font: look === 'soft-sunday' || look === 'the-cover' || look === 'golden-hour' ? 'editorial' as const : 'modern' as const,
    color: look === 'something-coming' ? '#c5ff63' : '#ffffff' };
  const count=look==='life-in-frames'?6:look==='after-hours'||look==='golden-hour'||look==='the-details'?3:1;
  const moments=[moment,...extra.filter(m=>m.id!==moment.id)].slice(0,count);
  return { ...draft, look, moments, duration: count===6?12:count===3?9:6, transition:look==='after-hours'?'wipe':'fade', ratio: 'story', photoMotion:look==='after-hours'?'pan':'slow-zoom', textMotion: 'reveal',
    photoEffect: look==='after-hours'?'lightning':look==='life-in-frames'?'film':look==='the-details'?'sparkles':look === 'golden-hour' ? 'warm' : look === 'soft-sunday' ? 'light-leak' : 'vignette',
    caption: captions[Math.floor(Math.random() * captions.length)],
    layers: [title, { ...newLayer('A MOMENT WORTH SHARING', 'subtitle'), y: .62, size: 10, spacing: 3, weight: 'regular' }],
  };
}
```

## `src/photos/library.ts`

```typescript
import * as MediaLibrary from 'expo-media-library/legacy';
import type { Moment } from '../models';

export type PhotoAccess = 'all' | 'limited' | 'none';
export const photosPermission = () => MediaLibrary.getPermissionsAsync(false, ['photo']);
export const askForPhotos = () => MediaLibrary.requestPermissionsAsync(false, ['photo']);
export function accessScope(permission: MediaLibrary.PermissionResponse): PhotoAccess {
  return permission.accessPrivileges === 'limited' ? 'limited' : permission.granted ? 'all' : 'none';
}

export async function allowedPhotos(): Promise<MediaLibrary.Asset[]> {
  if (accessScope(await photosPermission()) === 'none') return [];
  const assets = new Map<string, MediaLibrary.Asset>();
  let after: string | undefined;
  for (;;) {
    const page = await MediaLibrary.getAssetsAsync({ first: 500, after, mediaType: ['photo'], sortBy: [[MediaLibrary.SortBy.creationTime, false]] });
    // Keep only rendering metadata. Do not retain GPS or copy the entire library.
    for (const asset of page.assets) assets.set(asset.id, {
      id: asset.id, uri: asset.uri, filename: asset.filename, width: asset.width,
      height: asset.height, mediaType: asset.mediaType, duration: asset.duration,
      creationTime: asset.creationTime, modificationTime: asset.modificationTime,
      albumId: asset.albumId,
    });
    if (!page.hasNextPage) break;
    if (!page.endCursor || page.endCursor === after) throw new Error('Your photo library could not finish loading. Please try again.');
    after = page.endCursor;
  }
  return [...assets.values()];
}

export async function resolvePhoto(asset: MediaLibrary.Asset): Promise<Moment> {
  if (accessScope(await photosPermission()) === 'none') throw new Error('Photos access is off. Allow access or add selected photos.');
  const info = await MediaLibrary.getAssetInfoAsync(asset.id, { shouldDownloadFromNetwork: true });
  if (!info.localUri && !info.uri) throw new Error('This photo is not available on your phone yet. Try another spin.');
  return { id: 'library-' + asset.id, uri: info.localUri || info.uri, width: info.width, height: info.height, importedAt: new Date().toISOString() };
}

export async function changeSelectedPhotos() {
  if (accessScope(await photosPermission()) === 'limited') await MediaLibrary.presentPermissionsPickerAsync(['photo']);
}
export const watchPhotoChanges = (refresh: () => void) => MediaLibrary.addListener(refresh);
```

## `src/photos/shuffle.ts`

```typescript
// A shuffled bag visits every allowed photo once before starting another cycle.
// The previous photo cannot be the first photo in the next cycle when alternatives exist.
export function shuffledIds(ids: string[], previous?: string, random = Math.random): string[] {
  const bag = [...new Set(ids)];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  if (bag.length > 1 && bag[bag.length - 1] === previous) {
    [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  return bag;
}

export class PhotoBag {
  private bag: string[] = [];
  private signature = '';
  private previous?: string;
  next(ids: string[], random = Math.random): string | undefined {
    const unique = [...new Set(ids)];
    const signature = JSON.stringify(unique.slice().sort());
    if (signature !== this.signature || !this.bag.length) {
      this.bag = shuffledIds(unique, this.previous, random);
      this.signature = signature;
    }
    this.previous = this.bag.pop();
    return this.previous;
  }
  reset() { this.bag = []; this.signature = ''; this.previous = undefined; }
}
```

## `src/reminders/planner.ts`

```typescript
export type ReminderPreferences = {
  enabled: boolean;
  days: number[];
  minuteOfDay: number;
  quietStart: number;
  quietEnd: number;
  pausedUntil: string | null;
  snoozedUntil: string | null;
  completedDate: string | null;
};

export const defaultPreferences: ReminderPreferences = {
  enabled: false, days: [1, 3, 5], minuteOfDay: 18 * 60,
  quietStart: 21 * 60, quietEnd: 9 * 60,
  pausedUntil: null, snoozedUntil: null, completedDate: null,
};

export type PlannedReminder = { id: string; date: Date; kind: 'routine' | 'snooze' };
export const REMINDER_PREFIX = 'postroulette_';
export const HORIZON_DAYS = 56;

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function validPreferences(value: Partial<ReminderPreferences>): ReminderPreferences {
  const defaults = defaultPreferences;
  const minute = (n: unknown, fallback: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1440 ? n : fallback;
  const date = (s: unknown) => typeof s === 'string' && Number.isFinite(Date.parse(s)) ? s : null;
  return {
    enabled: value.enabled === true,
    days: Array.isArray(value.days) ? [...new Set(value.days.filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [...defaults.days],
    minuteOfDay: minute(value.minuteOfDay, defaults.minuteOfDay),
    quietStart: minute(value.quietStart, defaults.quietStart), quietEnd: minute(value.quietEnd, defaults.quietEnd),
    pausedUntil: date(value.pausedUntil), snoozedUntil: date(value.snoozedUntil),
    completedDate: typeof value.completedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.completedDate) ? value.completedDate : null,
  };
}

export function isQuiet(minute: number, prefs: ReminderPreferences): boolean {
  if (prefs.quietStart === prefs.quietEnd) return false;
  return prefs.quietStart < prefs.quietEnd
    ? minute >= prefs.quietStart && minute < prefs.quietEnd
    : minute >= prefs.quietStart || minute < prefs.quietEnd;
}

export function effectiveMinute(prefs: ReminderPreferences): number {
  return isQuiet(prefs.minuteOfDay, prefs) ? prefs.quietEnd : prefs.minuteOfDay;
}

function atLocalMinute(day: Date, minute: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minute / 60), minute % 60, 0, 0);
}

export function snoozeDate(now: Date, prefs: ReminderPreferences): Date {
  const result = new Date(now.getTime() + 60 * 60_000);
  if (!isQuiet(result.getHours() * 60 + result.getMinutes(), prefs)) return result;
  const end = atLocalMinute(result, prefs.quietEnd);
  if (end <= result) end.setDate(end.getDate() + 1);
  return end;
}

export function buildReminderPlan(raw: ReminderPreferences, now: Date = new Date()): PlannedReminder[] {
  const prefs = validPreferences(raw);
  if (!prefs.enabled || prefs.days.length === 0) return [];
  const start = Math.max(now.getTime(), prefs.pausedUntil ? Date.parse(prefs.pausedUntil) : 0);
  const byDay = new Map<string, PlannedReminder>();
  for (let offset = 0; offset < HORIZON_DAYS; offset++) {
    // Construct local dates, rather than adding 24h: preserve the chosen wall time across DST.
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    if (!prefs.days.includes(day.getDay())) continue;
    const date = atLocalMinute(day, effectiveMinute(prefs));
    const key = localDateKey(date);
    // A spring-forward gap can normalize into quiet hours. Skip rather than wake the user.
    if (date.getTime() <= start || key === prefs.completedDate || isQuiet(date.getHours() * 60 + date.getMinutes(), prefs)) continue;
    byDay.set(key, { id: `${REMINDER_PREFIX}${key}`, date, kind: 'routine' });
  }
  if (prefs.snoozedUntil) {
    const date = new Date(prefs.snoozedUntil);
    const key = localDateKey(date);
    if (date.getTime() > start && key !== prefs.completedDate && !isQuiet(date.getHours() * 60 + date.getMinutes(), prefs)) {
      byDay.set(key, { id: `${REMINDER_PREFIX}${key}`, date, kind: 'snooze' });
    }
  }
  return [...byDay.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, HORIZON_DAYS);
}

export function displayTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
```

## `src/reminders/responses.ts`

```typescript
import * as Notifications from 'expo-notifications';

// Register before React mounts so notification launches are captured on iOS.
const pending: Notifications.NotificationResponse[] = [];
let consume: ((response: Notifications.NotificationResponse) => void) | undefined;
const seen = new Set<string>();

function receive(response: Notifications.NotificationResponse): void {
  if (response.notification.request.content.data?.feature !== 'creative-reminder') return;
  const id = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
  if (seen.has(id)) return;
  seen.add(id);
  if (consume) consume(response); else pending.push(response);
}

Notifications.addNotificationResponseReceivedListener(receive);

export async function listenForReminderActions(handler: (response: Notifications.NotificationResponse) => void): Promise<() => void> {
  consume = handler;
  const last = await Notifications.getLastNotificationResponseAsync();
  if (last) receive(last);
  for (const response of pending.splice(0)) handler(response);
  await Notifications.clearLastNotificationResponseAsync();
  return () => { if (consume === handler) consume = undefined; };
}
```

## `src/reminders/service.ts`

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PostDraft } from '../models';
import { buildReminderPlan, defaultPreferences, localDateKey, REMINDER_PREFIX, snoozeDate, validPreferences, type ReminderPreferences } from './planner';

const key = 'postroulette_reminders_v1';
export const category = 'POSTROULETTE_CREATIVE';
export const CREATE_ACTION = 'CREATE_POST';
export const SNOOZE_ACTION = 'SNOOZE_HOUR';
export const DONE_ACTION = 'DONE_TODAY';
export type ReminderStatus = { preferences: ReminderPreferences; permission: 'allowed' | 'blocked' | 'not-requested'; scheduled: number; nextDate: string | null };
let work: Promise<unknown> = Promise.resolve();
let latestDraft: PostDraft | undefined;

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = work.then(fn);
  work = next.catch(() => undefined);
  return next;
}

// No sound, no badges, no foreground banner while a person is already creating.
Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false,
}) });

export async function configureReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync(category, [
    { identifier: CREATE_ACTION, buttonTitle: 'Create a post', options: { opensAppToForeground: true } },
    { identifier: SNOOZE_ACTION, buttonTitle: 'In an hour', options: { opensAppToForeground: true } },
    { identifier: DONE_ACTION, buttonTitle: 'Done for today', options: { opensAppToForeground: true } },
  ]);
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('creative', {
    name: 'Creative reminders', importance: Notifications.AndroidImportance.LOW,
    sound: null, enableVibrate: false, showBadge: false,
  });
}

async function readPreferences(): Promise<ReminderPreferences> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? validPreferences(JSON.parse(raw)) : { ...defaultPreferences, days: [...defaultPreferences.days] };
}

async function apply(preferences: ReminderPreferences): Promise<ReminderStatus> {
  const permission = await Notifications.getPermissionsAsync();
  const allowed = permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  const status: ReminderStatus['permission'] = allowed ? 'allowed' : permission.canAskAgain ? 'not-requested' : 'blocked';
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
  const plan = allowed ? buildReminderPlan(preferences) : [];
  try {
    for (const item of plan) await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: {
        title: 'Your next post is in there.',
        body: latestDraft ? 'Pick up a draft, or spin for a fresh idea. A few minutes is enough.' : 'One photo. One small creative step. Spin when you are ready.',
        sound: false, threadIdentifier: 'postroulette_creative',
        interruptionLevel: 'passive', categoryIdentifier: category,
        data: { feature: 'creative-reminder', draftId: latestDraft?.id ?? null },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: 'creative' },
    });
  } catch (error) {
    // Never leave a partial, misleading schedule after a native scheduling failure.
    const remaining = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of remaining) if (request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    throw error;
  }
  return { preferences, permission: status, scheduled: plan.length, nextDate: plan[0]?.date.toISOString() ?? null };
}

export function refreshReminders(draft?: PostDraft): Promise<ReminderStatus> {
  latestDraft = draft;
  return serial(async () => apply(await readPreferences()));
}

export function changeReminders(patch: Partial<ReminderPreferences>, askPermission = false): Promise<ReminderStatus> {
  return serial(async () => {
    let preferences = validPreferences({ ...await readPreferences(), ...patch });
    if (askPermission && patch.enabled) {
      const permission = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } });
      if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) preferences = { ...preferences, enabled: false };
    }
    // Persist off before cancelling, so the next launch also honours a pause or opt-out.
    await AsyncStorage.setItem(key, JSON.stringify(preferences));
    return apply(preferences);
  });
}

export function snoozeReminder(): Promise<ReminderStatus> {
  return serial(async () => {
    const prefs = await readPreferences();
    const preferences = { ...prefs, snoozedUntil: snoozeDate(new Date(), prefs).toISOString() };
    await AsyncStorage.setItem(key, JSON.stringify(preferences));
    return apply(preferences);
  });
}

export async function doneForToday(): Promise<ReminderStatus> {
  const result = await changeReminders({ completedDate: localDateKey(new Date()), snoozedUntil: null });
  const delivered = await Notifications.getPresentedNotificationsAsync();
  for (const notification of delivered) if (notification.request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.dismissNotificationAsync(notification.request.identifier);
  return result;
}
```

## `src/storage/projects.ts`

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import type { Moment, PostDraft } from '../models';

const key = 'postroulette_projects_v1';
export type Projects = { moments: Moment[]; drafts: PostDraft[] };
let writes = Promise.resolve();

export async function loadProjects(): Promise<Projects> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return { moments: [], drafts: [] };
  const value = JSON.parse(raw) as Projects;
  if (!Array.isArray(value.moments) || !Array.isArray(value.drafts)) throw new Error('Saved projects could not be read. Existing data has not been overwritten.');
  return value;
}

export async function saveProjects(projects: Projects): Promise<void> {
  const serialized = JSON.stringify(projects);
  const operation = writes.then(() => AsyncStorage.setItem(key, serialized));
  writes = operation.catch(() => undefined);
  return operation;
}

export async function keepImage(uri: string, width: number, height: number): Promise<Moment> {
  const directory = new Directory(Paths.document, 'moments');
  directory.create({ intermediates: true, idempotent: true });
  const id = `moment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const source = new File(uri);
  const ext = source.extension || '.jpg';
  const dest = new File(directory, id + ext);
  await source.copy(dest);
  return { id, uri: dest.uri, width, height, importedAt: new Date().toISOString() };
}

export async function keepExport(uri: string): Promise<string> {
  const directory = new Directory(Paths.document, 'exports');
  directory.create({ intermediates: true, idempotent: true });
  const dest = new File(directory, `post-${Date.now()}.png`);
  await new File(uri).copy(dest);
  return dest.uri;
}
```

## `src/video/renderer.ts`

```typescript
import { requireOptionalNativeModule } from 'expo';
type Renderer={encode(frames:string[],fps:number,width:number,height:number):Promise<string>};
export const renderer=requireOptionalNativeModule<Renderer>('PostRouletteRenderer');
export async function encodeFrames(frames:string[],fps:number,width:number,height:number){
  if(!renderer)throw new Error('Video export needs the installed Post Roulette iPhone build. It is unavailable in Expo Go.');
  return renderer.encode(frames,fps,width,height);
}
```

## `src/video/timeline.ts`

```typescript
import type { PostDraft } from '../models';
export function frameAt(draft:PostDraft,time:number){
  const moments=draft.moments?.length?draft.moments:[draft.moment];
  const duration=Math.max(1,Math.min(30,draft.duration||6));
  const position=((time%duration)+duration)%duration/duration*moments.length;
  const index=Math.min(moments.length-1,Math.floor(position));
  return{moments,index,next:(index+1)%moments.length,progress:position-index,time:(position-index)*duration/moments.length,duration};
}
```

## `tests/reminders.test.ts`

```typescript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReminderPlan, defaultPreferences, displayTime, effectiveMinute, isQuiet, localDateKey, snoozeDate, validPreferences } from '../src/reminders/planner.ts';

const enabled = () => ({ ...defaultPreferences, enabled: true, days: [1, 3, 5] });

test('reminders start off; disabled and empty schedules have no pending notifications', () => {
  assert.deepEqual(buildReminderPlan(defaultPreferences), []);
  assert.deepEqual(buildReminderPlan({ ...enabled(), days: [] }), []);
});

test('default rhythm is three selected weekdays with at most one reminder per local day', () => {
  const plan = buildReminderPlan(enabled(), new Date(2026, 9, 25, 10));
  assert.equal(plan.length, 24);
  assert.equal(new Set(plan.map(p => localDateKey(p.date))).size, plan.length);
  for (const item of plan) {
    assert.ok([1, 3, 5].includes(item.date.getDay()));
    assert.equal(item.date.getHours(), 18);
    assert.equal(item.date.getMinutes(), 0);
  }
});

test('quiet hours work across midnight and in the daytime', () => {
  const prefs = enabled();
  assert.equal(isQuiet(21 * 60, prefs), true);
  assert.equal(isQuiet(8 * 60 + 59, prefs), true);
  assert.equal(isQuiet(9 * 60, prefs), false);
  assert.equal(isQuiet(20 * 60 + 59, prefs), false);
  assert.equal(isQuiet(13 * 60, { ...prefs, quietStart: 12 * 60, quietEnd: 14 * 60 }), true);
  assert.equal(isQuiet(13 * 60, { ...prefs, quietStart: 12 * 60, quietEnd: 12 * 60 }), false);
});

test('a reminder selected during quiet hours moves to the end of quiet hours', () => {
  const prefs = { ...enabled(), minuteOfDay: 23 * 60 };
  assert.equal(effectiveMinute(prefs), 9 * 60);
  const plan = buildReminderPlan(prefs, new Date(2026, 9, 25, 10));
  assert.ok(plan.every(p => p.date.getHours() === 9));
});

test('done for today removes today, without disabling the next scheduled day', () => {
  const prefs = { ...enabled(), completedDate: '2026-10-26' };
  const plan = buildReminderPlan(prefs, new Date(2026, 9, 26, 10));
  assert.equal(localDateKey(plan[0].date), '2026-10-28');
  assert.equal(plan.length, 23);
});

test('pause excludes all earlier dates and resume restores the rhythm', () => {
  const now = new Date(2026, 9, 25, 10);
  const pausedUntil = new Date(2026, 10, 1, 10).toISOString();
  const plan = buildReminderPlan({ ...enabled(), pausedUntil }, now);
  assert.ok(plan.every(p => p.date.getTime() > Date.parse(pausedUntil)));
  assert.equal(buildReminderPlan(enabled(), now).length - plan.length, 3);
});

test('snooze crosses into quiet hours and waits until morning', () => {
  const now = new Date(2026, 9, 26, 20, 30);
  const date = snoozeDate(now, enabled());
  assert.equal(localDateKey(date), '2026-10-27');
  assert.equal(date.getHours(), 9);
  assert.equal(date.getMinutes(), 0);
});

test('snooze replaces that day’s routine reminder rather than duplicating it', () => {
  const now = new Date(2026, 9, 26, 10);
  const date = new Date(2026, 9, 26, 11);
  const plan = buildReminderPlan({ ...enabled(), snoozedUntil: date.toISOString() }, now);
  const today = plan.filter(p => localDateKey(p.date) === '2026-10-26');
  assert.equal(today.length, 1);
  assert.equal(today[0].kind, 'snooze');
  assert.equal(today[0].date.getHours(), 11);
});

test('stale snooze cannot revive an opted-out, paused, or completed day', () => {
  const now = new Date(2026, 9, 26, 10);
  const snoozedUntil = new Date(2026, 9, 26, 11).toISOString();
  assert.deepEqual(buildReminderPlan({ ...enabled(), enabled: false, snoozedUntil }, now), []);
  const plan = buildReminderPlan({ ...enabled(), snoozedUntil, completedDate: '2026-10-26' }, now);
  assert.ok(plan.every(p => localDateKey(p.date) !== '2026-10-26'));
});

test('daily plans fit inside iOS pending-notification limits', () => {
  const plan = buildReminderPlan({ ...enabled(), days: [0, 1, 2, 3, 4, 5, 6] }, new Date(2026, 9, 25, 10));
  assert.equal(plan.length, 56);
  assert.ok(plan.length < 64);
});

test('fall daylight-saving transition keeps 18:00 wall time', () => {
  const plan = buildReminderPlan({ ...enabled(), days: [0, 1, 2, 3, 4, 5, 6] }, new Date(2026, 9, 30, 10));
  assert.ok(plan.every(p => p.date.getHours() === 18));
  assert.equal(localDateKey(plan[0].date), '2026-10-30');
  assert.equal(localDateKey(plan[3].date), '2026-11-02');
});

test('invalid persisted preference values cannot create invalid dates', () => {
  const prefs = validPreferences({ enabled: true, days: [-1, 1, 1, 8], minuteOfDay: NaN, quietStart: -1, pausedUntil: 'invalid' });
  assert.deepEqual(prefs.days, [1]);
  assert.equal(prefs.minuteOfDay, 18 * 60);
  assert.equal(prefs.pausedUntil, null);
  assert.equal(displayTime(9 * 60 + 5), '09:05');
});
```

## `tests/shuffle.test.ts`

```typescript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PhotoBag } from '../src/photos/shuffle.ts';

test('each allowed photo is drawn once before any photo repeats', () => {
  const bag = new PhotoBag(), ids = ['a', 'b', 'c', 'd'];
  const cycle = ids.map(() => bag.next(ids));
  assert.equal(new Set(cycle).size, ids.length);
  assert.notEqual(bag.next(ids), cycle.at(-1));
});
test('withdrawn limited-access photos are immediately removed from the bag', () => {
  const bag = new PhotoBag(); bag.next(['private', 'allowed']);
  for (let i = 0; i < 10; i++) assert.equal(bag.next(['allowed']), 'allowed');
  assert.equal(bag.next([]), undefined);
});
test('empty, duplicate and single-photo libraries remain usable', () => {
  const bag = new PhotoBag(); assert.equal(bag.next([]), undefined);
  assert.equal(bag.next(['one', 'one']), 'one'); assert.equal(bag.next(['one']), 'one');
});
```

## `tests/timeline.test.ts`

```typescript
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameAt} from '../src/video/timeline.ts';
import type {PostDraft} from '../src/models.ts';
test('multi-photo export and preview choose the same frame, including loop boundaries',()=>{
 const draft={moment:{id:'a'},moments:[{id:'a'},{id:'b'},{id:'c'}],duration:9} as PostDraft;
 assert.equal(frameAt(draft,0).index,0);assert.equal(frameAt(draft,3).index,1);assert.equal(frameAt(draft,6).index,2);assert.equal(frameAt(draft,9).index,0);assert.equal(frameAt(draft,-.1).index,2);
});
```

## `tsconfig.json`

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "types": ["react", "node"],
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "include": [
    "**/*.ts",
    "**/*.tsx"
  ],
  "exclude": [
    "node_modules",
    "build-ios"
  ]
}
```

