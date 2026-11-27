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
