/**
 * H2 "Fill the shaker": the protein hero's meter is a shaker bottle that fills with each log.
 *
 * Liquid rises with a moving surface and a few bubbles; at the target the flip cap pops and
 * the label reads FULL. Reduce motion shows the level without movement.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts, palette } from '../../constants/theme';
import { haptics } from '../../utils/haptics';

const HARD = Easing.bezier(0.2, 0.9, 0.2, 1);
const BUBBLES = [
  { x: 0.18, s: 7, d: 0 },
  { x: 0.42, s: 5, d: 140 },
  { x: 0.62, s: 8, d: 70 },
  { x: 0.8, s: 5, d: 220 },
  { x: 0.3, s: 4, d: 300 },
];

function Bubble({ x, size, delay, run, bodyW, level }: { x: number; size: number; delay: number; run: number; bodyW: number; level: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!run) return;
    t.value = 0;
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
  }, [run]);
  const st = useAnimatedStyle(() => ({
    opacity: t.value > 0 && t.value < 1 ? 1 - t.value * 0.7 : 0,
    transform: [{ translateY: -t.value * Math.max(10, level - 8) }],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', bottom: 6, left: x * bodyW, width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,246,236,0.85)' },
        st,
      ]}
    />
  );
}

export function ShakerMeter({ value, target, height = 124 }: { value: number; target: number; height?: number }) {
  const reduce = useReducedMotion();
  const pct = target > 0 ? Math.max(0, value / target) : 0;
  const full = pct >= 1;
  const capH = Math.round(height * 0.16);
  const bodyH = height - capH - 6;
  const bodyW = Math.round(height * 0.62);
  const lvl = useSharedValue(reduce ? Math.min(1, pct) : 0);
  const wave = useSharedValue(0);
  const cap = useSharedValue(0);
  const prev = useRef<number | null>(null);
  const [bubbles, setBubbles] = useState(0);

  useEffect(() => {
    const to = Math.min(1, pct);
    const was = prev.current;
    prev.current = value;
    if (reduce) {
      lvl.value = to;
      return;
    }
    lvl.value = withTiming(to, { duration: was === null ? 900 : 800, easing: HARD });
    if (was !== null && value > was) {
      setBubbles((b) => b + 1);
      if (was < target && value >= target) {
        haptics.success();
        cap.value = withSequence(
          withDelay(650, withTiming(1, { duration: 160, easing: HARD })),
          withDelay(260, withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }))
        );
      }
    }
  }, [value, target, reduce]);

  useEffect(() => {
    if (reduce) {
      cancelAnimation(wave);
      wave.value = 0;
      return;
    }
    wave.value = 0;
    wave.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(wave);
  }, [reduce]);

  const liquid = useAnimatedStyle(() => ({ height: `${lvl.value * 100}%` }));
  const waveSt = useAnimatedStyle(() => ({
    opacity: lvl.value > 0.01 && lvl.value < 0.995 ? 1 : 0,
    transform: [{ translateX: -wave.value * bodyW }],
  }));
  const capSt = useAnimatedStyle(() => ({ transform: [{ translateY: -cap.value * 12 }, { rotate: `${-cap.value * 14}deg` }] }));

  const label = full ? 'FULL' : `${Math.round(pct * 100)}%`;
  const wavePath = `M0 6 Q${bodyW / 8} 0 ${bodyW / 4} 6 T${bodyW / 2} 6 T${(bodyW * 3) / 4} 6 T${bodyW} 6 T${(bodyW * 5) / 4} 6 T${(bodyW * 3) / 2} 6 T${(bodyW * 7) / 4} 6 T${bodyW * 2} 6 V12 H0 Z`;

  return (
    <View
      style={{ width: bodyW + 22, height, alignItems: 'center' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={full ? 'Protein shaker full: target hit' : `Protein shaker ${Math.round(pct * 100)} percent full`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, pct) * 100) }}
      testID="protein-shaker"
    >
      {/* Flip cap with spout and loop */}
      <Animated.View style={[{ height: capH + 6, width: bodyW + 4, alignItems: 'center', justifyContent: 'flex-end' }, capSt]}>
        <View style={[sh.spout, { width: bodyW * 0.28, height: capH * 0.5 }]} />
        <View style={[sh.cap, { width: bodyW + 4, height: capH }]}>
          <View style={sh.capRidge} />
        </View>
        <View style={[sh.loop, { height: capH * 0.9, width: capH * 0.9, borderRadius: capH, right: -capH * 0.55, bottom: capH * 0.1 }]} />
      </Animated.View>
      {/* Bottle */}
      <View style={[sh.body, { width: bodyW, height: bodyH }]}>
        <Animated.View style={[sh.liquid, liquid]}>
          <LinearGradient colors={[palette.sun, palette.orange]} style={StyleSheet.absoluteFill} />
          <Animated.View style={[{ position: 'absolute', top: -10, left: 0, width: bodyW * 2, height: 12 }, waveSt]}>
            <Svg width={bodyW * 2} height={12} viewBox={`0 0 ${bodyW * 2} 12`}>
              <Path d={wavePath} fill={palette.sun} />
            </Svg>
          </Animated.View>
          {BUBBLES.map((b, i) => (
            <Bubble key={i} x={b.x} size={b.s} delay={b.d} run={bubbles} bodyW={bodyW} level={bodyH * Math.min(1, pct)} />
          ))}
        </Animated.View>
        {/* Scale marks: 25 / 50 / 75 %, and the target line at the top */}
        {[0.25, 0.5, 0.75].map((m) => (
          <View key={m} style={[sh.mark, { bottom: `${m * 100}%`, width: m === 0.5 ? 14 : 9 }]} />
        ))}
        <View style={sh.sheen} />
        {/* the printed label band, like on a real shaker */}
        <View style={[sh.band, { top: bodyH * 0.1 }, full ? { backgroundColor: palette.sun } : null]}>
          <Text style={sh.label} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </View>
      </View>
    </View>
  );
}

const sh = StyleSheet.create({
  spout: { backgroundColor: palette.pink, borderTopLeftRadius: 4, borderTopRightRadius: 4, borderWidth: 2.5, borderBottomWidth: 0, borderColor: palette.chalk },
  cap: {
    backgroundColor: palette.pink,
    borderWidth: 2.5,
    borderColor: palette.chalk,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  capRidge: { height: 2, borderRadius: 1, backgroundColor: 'rgba(13,11,9,0.35)' },
  loop: { position: 'absolute', borderWidth: 2.5, borderColor: palette.chalk },
  body: {
    marginTop: 2,
    borderWidth: 3,
    borderColor: palette.chalk,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.heroInset,
  },
  liquid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  mark: { position: 'absolute', right: 0, height: 2, backgroundColor: 'rgba(255,246,236,0.45)' },
  sheen: { position: 'absolute', left: 6, top: 8, bottom: 14, width: 5, borderRadius: 3, backgroundColor: 'rgba(255,246,236,0.16)' },
  band: { position: 'absolute', left: 0, right: 0, height: 30, backgroundColor: palette.chalk, justifyContent: 'center', borderTopWidth: 2, borderBottomWidth: 2, borderColor: palette.ink },
  label: { textAlign: 'center', fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: palette.ink, paddingHorizontal: 4 },
});
