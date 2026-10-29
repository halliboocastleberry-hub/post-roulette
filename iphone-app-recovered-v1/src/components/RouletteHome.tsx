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
