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
import { StudioScreen } from './src/studio/StudioScreen';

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
  // The full timeline editor, opened empty or with the photos from a spin or draft.
  const [studio, setStudio] = useState<Moment[] | null>(null);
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
  if (studio) return <StudioScreen moments={studio} onClose={() => setStudio(null)} />;
  if (editor) return <Editor key={editor.id} initial={editor} onClose={() => setEditor(null)} onSave={saveDraft} onOpenStudio={moments => { setEditor(null); setStudio(moments); }} />;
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
    <View style={s.nav}>{(['create','editor','templates','drafts','reminders'] as const).map(name => name === 'editor' ? <Pressable key="editor" accessibilityRole="button" accessibilityLabel="Open the full editor" onPress={() => setStudio([])} style={s.navItem}><Ionicons name="film-outline" size={23} color={t.muted} /><Text style={{ color: t.muted, fontSize: 11 }}>Editor</Text></Pressable> : <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} accessibilityLabel={name} onPress={() => setTab(name)} style={s.navItem}><Ionicons name={name === 'create' ? 'shuffle' : name==='templates'?'albums-outline':name === 'drafts' ? 'layers-outline' : 'notifications-outline'} size={23} color={tab === name ? t.lime : t.muted} /><Text style={{ color: tab === name ? t.lime : t.muted, fontSize: 11 }}>{name === 'create' ? 'Spin' : name==='templates'?'Templates':name === 'drafts' ? 'Drafts' : 'Reminders'}</Text></Pressable>)}</View>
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
