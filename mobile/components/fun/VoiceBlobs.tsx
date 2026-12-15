/**
 * F4 "Voice blobs": three sunset blobs behind the mic that breathe with your voice level
 * while recording, so you can see it hearing you. Still (tucked behind the mic) when idle
 * or with reduce motion on.
 */
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { palette } from '../../constants/theme';

const BLOBS = [
  { color: palette.violet, dx: -16, dy: -10, gain: 0.42, spin: 1, radii: [92, 70, 84, 64] },
  { color: palette.pink, dx: 16, dy: -4, gain: 0.32, spin: -1, radii: [70, 92, 64, 86] },
  { color: palette.sun, dx: 0, dy: 14, gain: 0.24, spin: 1, radii: [84, 64, 92, 72] },
];
const SIZE = 164;

function Blob({ b, level, active, turn }: { b: (typeof BLOBS)[number]; level: number; active: boolean; turn: { value: number } }) {
  const lv = useSharedValue(0);
  const op = useSharedValue(0);
  useEffect(() => {
    lv.value = withTiming(active ? level : 0, { duration: active ? 110 : 260, easing: Easing.out(Easing.quad) });
  }, [level, active]);
  useEffect(() => {
    op.value = withTiming(active ? 0.92 : 0, { duration: 240 });
  }, [active]);
  const st = useAnimatedStyle(() => ({
    opacity: op.value,
    transform: [
      { translateX: b.dx * (0.6 + lv.value) },
      { translateY: b.dy * (0.6 + lv.value) },
      { scale: 0.9 + lv.value * b.gain },
      { rotate: `${turn.value * 360 * b.spin}deg` },
    ],
  }));
  const [a, c, d, e] = b.radii;
  return (
    <Animated.View
      style={[
        s.blob,
        { backgroundColor: b.color, borderTopLeftRadius: a, borderTopRightRadius: c, borderBottomRightRadius: d, borderBottomLeftRadius: e },
        st,
      ]}
    />
  );
}

export function VoiceBlobs({ level, active }: { level: number; active: boolean }) {
  const reduce = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (active && !reduce) {
      turn.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(turn);
    }
    return () => cancelAnimation(turn);
  }, [active, reduce]);
  return (
    <View pointerEvents="none" style={s.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BLOBS.map((b, i) => (
        <Blob key={i} b={b} level={reduce ? 0 : level} active={active} turn={turn} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  blob: { position: 'absolute', width: SIZE, height: SIZE },
});
