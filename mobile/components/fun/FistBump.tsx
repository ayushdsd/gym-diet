/**
 * F3 "Fist bump": the gym board's bump button. On a bump the fist punches forward, a sun
 * shockwave rings out, the count flips up and a +1 rises off it. Taking a bump back just
 * flips the count down. Your own row shows your bumps and can't be pressed.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { colors, fonts, palette } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { Ic } from '../launch/Ic';

const HARD = Easing.bezier(0.2, 0.9, 0.2, 1);

export function FistBump({
  name,
  bumps,
  on,
  me,
  onPress,
  testID,
}: {
  name: string;
  bumps: number;
  on: boolean;
  me: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const reduce = useReducedMotion();
  const punch = useSharedValue(0);
  const ring = useSharedValue(0);
  const plus = useSharedValue(0);
  const flip = useSharedValue(0);
  const prev = useRef(bumps);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    const was = prev.current;
    prev.current = bumps;
    if (reduce || was === bumps) return;
    setDir(bumps > was ? 1 : -1);
    flip.value = withSequence(withTiming(1, { duration: 1 }), withTiming(0, { duration: 260, easing: HARD }));
  }, [bumps, reduce]);

  const press = () => {
    if (!on && !reduce) {
      punch.value = withSequence(withTiming(1, { duration: 110, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 150, easing: HARD }));
      ring.value = 0;
      ring.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) });
      plus.value = 0;
      plus.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) });
    }
    haptics.medium();
    onPress();
  };

  const fist = useAnimatedStyle(() => ({
    transform: [{ translateX: punch.value * 5 }, { scale: 1 + punch.value * 0.28 }, { rotate: `${-punch.value * 10}deg` }],
  }));
  const wave = useAnimatedStyle(() => ({
    opacity: ring.value > 0 && ring.value < 1 ? 1 - ring.value : 0,
    transform: [{ scale: 0.4 + ring.value * 1.7 }],
  }));
  const rise = useAnimatedStyle(() => ({
    opacity: plus.value > 0 && plus.value < 1 ? 1 - plus.value * plus.value : 0,
    transform: [{ translateY: -plus.value * 16 }, { scale: 0.8 + Math.min(1, plus.value * 4) * 0.2 }],
  }));
  const count = useAnimatedStyle(() => ({ transform: [{ translateY: flip.value * 14 * dir }], opacity: 1 - flip.value }));

  const fg = me ? palette.sun : on ? palette.ink : colors.text;
  return (
    <View>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={me ? `${bumps} fist bumps for you` : `${on ? 'Take back fist bump for' : 'Fist bump'} ${name}, ${bumps} so far`}
        accessibilityState={{ selected: on, disabled: me }}
        disabled={me}
        onPress={press}
        style={[s.bump, me ? { backgroundColor: palette.ink, borderColor: palette.ink } : on ? { backgroundColor: palette.sun, borderColor: colors.line } : null]}
      >
        <View>
          <Animated.View pointerEvents="none" style={[s.wave, wave]} />
          <Animated.View style={fist}>
            <Ic name="fist" color={fg} size={20} sw={2} />
          </Animated.View>
        </View>
        <View style={s.countBox}>
          <Animated.Text style={[s.bumpText, { color: fg }, count]}>{bumps}</Animated.Text>
        </View>
      </Pressable>
      <Animated.View pointerEvents="none" style={[s.plus, rise]}>
        <Text style={s.plusText}>+1</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  bump: {
    height: 48,
    minWidth: 64,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  wave: { position: 'absolute', left: -10, top: -10, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: palette.orange },
  countBox: { minWidth: 14, height: 22, overflow: 'hidden', justifyContent: 'center' },
  bumpText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  plus: { position: 'absolute', left: -34, top: 13, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: palette.sun, borderWidth: 1.5, borderColor: palette.ink, justifyContent: 'center' },
  plusText: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, color: palette.ink },
});
