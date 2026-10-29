import React, { useRef, useState } from 'react';
import { Alert, Animated, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { encodeFrames, renderer } from '../video/renderer';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { looks, newLayer, type Moment, type OverlayLayer, type PostDraft } from '../models';
import { keepExport, keepImage } from '../storage/projects';
import { PostCanvas } from './PostCanvas';
import { Button, Chip, Control } from './controls';
import { fontName, theme as t } from './theme';
import { useReducedMotion } from './useReducedMotion';

type Tool = 'Type' | 'Effects' | 'Looks' | 'Frame' | 'Motion' | 'Clips' | 'Layers' | 'Caption';
const colors = ['#ffffff','#111111','#c5ff63','#dfb8ed','#f8dac3','#f5b94d','#ff907c','#79c8f8'];

export function Editor({ initial, onClose, onSave, onOpenStudio }: { initial: PostDraft; onClose: () => void; onSave: (draft: PostDraft) => Promise<void>; onOpenStudio?: (moments: Moment[]) => void }) {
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
      <View style={{ flexDirection: 'row' }}>{onOpenStudio && <Pressable accessibilityRole="button" accessibilityLabel="Open in the full editor" disabled={busy} onPress={() => onOpenStudio(current.current.moments?.length ? current.current.moments : [current.current.moment])} style={s.icon}><Ionicons name="film-outline" size={24} color={t.text} /></Pressable>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={save} style={s.icon}><Ionicons name="bookmark-outline" size={24} color={t.lime} /></Pressable></View></View>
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
