/**
 * H2 "Fill the shaker": the protein hero's meter is a shaker bottle that fills with each log.
 *
 * v2 drawing (Dec 2026): a real shaker silhouette in the hero's own language. Chalk outline on
 * ink, a knurled screw ring, a chalk flip cap that hinges at the back, a printed scale on the
 * bottle and the sunset stripe from the hero card as the "print" on the bottle. The percent no
 * longer sits on a label band: a chalk level tag rides beside the bottle at the liquid line.
 *
 * Motion is the same as before: the liquid rises with a moving surface and a few bubbles on
 * each log; at the target the flip cap pops open and the tag turns sun and reads FULL.
 * Reduce motion shows the level without movement.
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
const LINE = palette.chalk;
const STROKE = 2.5;
const TAG_W = 46;
const TAG_H = 24;
const BUBBLES = [
  { x: 0.2, s: 6, d: 0 },
  { x: 0.45, s: 4, d: 140 },
  { x: 0.62, s: 7, d: 70 },
  { x: 0.34, s: 4, d: 300 },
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
        { position: 'absolute', bottom: 6, left: x * bodyW, width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: 'rgba(255,246,236,0.9)' },
        st,
      ]}
    />
  );
}

export function ShakerMeter({ value, target, height = 124 }: { value: number; target: number; height?: number }) {
  const reduce = useReducedMotion();
  const pct = target > 0 ? Math.max(0, value / target) : 0;
  const full = pct >= 1;

  // Geometry: flip cap, screw ring, bottle. Everything scales with height.
  const capH = Math.round(height * 0.15);
  const ringH = Math.round(height * 0.12);
  const bodyH = height - capH - ringH;
  const bodyW = Math.round(height * 0.54);
  const ringW = bodyW + 6;
  const lidW = bodyW - 8;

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
          withDelay(320, withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }))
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

  const inner = bodyH - STROKE * 2;
  const liquid = useAnimatedStyle(() => ({ height: `${lvl.value * 100}%` }));
  const waveSt = useAnimatedStyle(() => ({
    opacity: lvl.value > 0.01 && lvl.value < 0.995 ? 1 : 0,
    transform: [{ translateX: -wave.value * bodyW }],
  }));
  // The flip lid hinges at its back (right) edge
  const capSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${cap.value * 38}deg` }] }));
  // The tag's pointer sits on the liquid line, clamped so the tag stays beside the bottle
  const tagSt = useAnimatedStyle(() => {
    const y = STROKE + lvl.value * inner - TAG_H / 2;
    return { transform: [{ translateY: -Math.max(0, Math.min(bodyH - TAG_H, y)) }] };
  });

  const label = full ? 'FULL' : `${Math.round(pct * 100)}%`;
  const wavePath = `M0 6 Q${bodyW / 8} 0 ${bodyW / 4} 6 T${bodyW / 2} 6 T${(bodyW * 3) / 4} 6 T${bodyW} 6 T${(bodyW * 5) / 4} 6 T${(bodyW * 3) / 2} 6 T${(bodyW * 7) / 4} 6 T${bodyW * 2} 6 V12 H0 Z`;
  const knurls = Math.floor((ringW - 8) / 6);

  return (
    <View
      style={{ width: TAG_W + 6 + ringW, height, flexDirection: 'row', alignItems: 'flex-end' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={full ? 'Protein shaker full: target hit' : `Protein shaker ${Math.round(pct * 100)} percent full`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, pct) * 100) }}
      testID="protein-shaker"
    >
      {/* Level tag: rides at the liquid line */}
      <View style={{ width: TAG_W, height: bodyH, marginRight: 6 }}>
        <Animated.View style={[sh.tagWrap, tagSt]}>
          <View style={[sh.tag, full ? { backgroundColor: palette.sun } : null]}>
            <Text style={sh.tagText} numberOfLines={1} adjustsFontSizeToFit>
              {label}
            </Text>
          </View>
          <View style={[sh.pointer, full ? { borderLeftColor: palette.sun } : null]} />
        </Animated.View>
      </View>

      <View style={{ width: ringW, height, alignItems: 'center' }}>
        {/* Flip cap: lid with a spout at the front, hinged at the back */}
        <View style={{ width: ringW, height: capH, alignItems: 'center', justifyContent: 'flex-end' }}>
          <Animated.View style={[{ width: lidW, height: capH, transformOrigin: 'right bottom' } as any, capSt]}>
            <View style={[sh.spout, { left: 6, bottom: Math.round(capH * 0.55) - 1, width: Math.round(bodyW * 0.22), height: Math.round(capH * 0.45) + 1 }]} />
            <View style={[sh.lid, { height: Math.round(capH * 0.55) }]}>
              <View style={sh.lidGroove} />
            </View>
          </Animated.View>
          <View style={[sh.hinge, { right: (ringW - lidW) / 2 - 3, height: Math.round(capH * 0.5) }]} />
        </View>

        {/* Screw ring with knurling */}
        <View style={[sh.ring, { width: ringW, height: ringH }]}>
          {Array.from({ length: knurls }).map((_, i) => (
            <View key={i} style={sh.knurl} />
          ))}
        </View>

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
              <Bubble key={i} x={b.x} size={b.s} delay={b.d} run={bubbles} bodyW={bodyW} level={inner * Math.min(1, pct)} />
            ))}
          </Animated.View>

          {/* Printed scale on the right: a tick every 10%, long at 50% */}
          {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((m) => (
            <View key={m} style={[sh.mark, { bottom: `${m * 100}%`, width: m === 0.5 ? 12 : 6 }]} />
          ))}

          {/* Soft gloss down the left side */}
          <View style={sh.sheen} pointerEvents="none" />
        </View>
      </View>
    </View>
  );
}

const sh = StyleSheet.create({
  tagWrap: { position: 'absolute', bottom: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  tag: { height: TAG_H, minWidth: TAG_W - 6, paddingHorizontal: 5, borderRadius: 6, backgroundColor: palette.chalk, justifyContent: 'center' },
  tagText: { fontFamily: fonts.display, fontSize: 15, lineHeight: 20, color: palette.ink, textAlign: 'center' },
  pointer: {
    width: 0,
    height: 0,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftWidth: 6,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: palette.chalk,
  },
  lid: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: palette.chalk,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  lidGroove: { height: 2, borderRadius: 1, backgroundColor: 'rgba(13,11,9,0.28)' },
  spout: { position: 'absolute', bottom: 0, backgroundColor: palette.chalk, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  hinge: { position: 'absolute', bottom: 0, width: 6, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: palette.chalk2 },
  ring: {
    backgroundColor: palette.ink3,
    borderWidth: STROKE,
    borderColor: LINE,
    borderRadius: 4,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  knurl: { width: 2, height: '70%', borderRadius: 1, backgroundColor: 'rgba(255,246,236,0.42)' },
  body: {
    marginTop: -STROKE,
    borderWidth: STROKE,
    borderColor: LINE,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.heroInset,
  },
  liquid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  mark: { position: 'absolute', right: 0, height: 1.5, backgroundColor: 'rgba(255,246,236,0.55)' },
  sheen: { position: 'absolute', left: 6, top: 10, bottom: 16, width: 4, borderRadius: 2, backgroundColor: 'rgba(255,246,236,0.14)' },
});
