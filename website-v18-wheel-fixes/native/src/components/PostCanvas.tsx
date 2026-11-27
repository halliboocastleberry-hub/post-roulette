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
