/**
 * F2 "Fill a glass": the Today water tile. Each tap fills the glass a step and throws a little
 * splash; the count slams in. A long press takes a glass away. At the goal the glass gets a tick.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { colors, fonts } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { Ic } from '../launch/Ic';
import { Overline } from '../launch/Kit';
import { SlamNumber } from '../power/Power';

const HARD = Easing.bezier(0.2, 0.9, 0.2, 1);
const DROPS = [
  { dx: -14, dy: -20, d: 0 },
  { dx: 2, dy: -28, d: 40 },
  { dx: 15, dy: -18, d: 80 },
];

function Drop({ dx, dy, delay, run }: { dx: number; dy: number; delay: number; run: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!run) return;
    t.value = 0;
    t.value = withDelay(delay, withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
  }, [run]);
  const st = useAnimatedStyle(() => {
    // up and out, then falling a little: a short arc
    const x = dx * t.value;
    const y = dy * Math.sin(t.value * Math.PI * 0.85);
    return { opacity: t.value > 0 && t.value < 1 ? 1 - t.value * 0.6 : 0, transform: [{ translateX: x }, { translateY: y }, { rotate: '45deg' }] };
  });
  return <Animated.View style={[w.drop, st]} />;
}

export function WaterTile({ glasses, goal, onAdd, onRemove }: { glasses: number; goal: number; onAdd: () => void; onRemove: () => void }) {
  const reduce = useReducedMotion();
  const g = Math.max(1, goal);
  const lvl = useSharedValue(Math.min(1, glasses / g));
  const prev = useRef(glasses);
  const [splash, setSplash] = useState(0);
  const done = glasses >= g;

  useEffect(() => {
    const was = prev.current;
    prev.current = glasses;
    const to = Math.min(1, glasses / g);
    if (reduce) {
      lvl.value = to;
      return;
    }
    if (glasses > was) {
      // a little slosh over the new level, then settle
      lvl.value = withSequence(withTiming(Math.min(1, to + 0.05), { duration: 320, easing: HARD }), withTiming(to, { duration: 220 }));
      setSplash((n) => n + 1);
      if (was < g && glasses >= g) haptics.success();
    } else {
      lvl.value = withTiming(to, { duration: 300, easing: HARD });
    }
  }, [glasses, g, reduce]);

  const water = useAnimatedStyle(() => ({ height: `${lvl.value * 100}%` }));

  return (
    <Pressable
      testID="water-tile"
      accessibilityRole="button"
      accessibilityLabel={`Water: ${glasses} of ${g} glasses. Tap to add a glass`}
      accessibilityHint="Long press to take one away"
      onPress={() => {
        haptics.light();
        onAdd();
      }}
      onLongPress={() => {
        haptics.light();
        onRemove();
      }}
      style={({ pressed }) => [w.tile, pressed ? w.pressed : null]}
    >
      <View style={w.head}>
        <Ic name="drop" color={colors.text} size={18} sw={2.4} />
        <Overline color={colors.text} size={12}>
          Water
        </Overline>
      </View>
      <View style={w.row}>
        <View style={w.count}>
          <SlamNumber value={glasses} style={w.num} testID="water-count" />
          <Text style={w.of}>/{g}</Text>
        </View>
        <View style={w.glassWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={w.glass}>
            <Animated.View style={[w.water, water]}>
              <View style={w.surface} />
            </Animated.View>
          </View>
          {DROPS.map((d, i) => (
            <Drop key={i} dx={d.dx} dy={d.dy} delay={d.d} run={reduce ? 0 : splash} />
          ))}
          {done ? (
            <View style={w.tick}>
              <Ic name="check" color={colors.onViolet} size={11} sw={3.4} />
            </View>
          ) : null}
        </View>
      </View>
      <Text style={w.sub} numberOfLines={1}>
        {done ? 'Goal hit' : 'Tap: +1 glass'}
      </Text>
    </Pressable>
  );
}

const w = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 16,
    padding: 12,
  },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 8, gap: 4 },
  count: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  num: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.text },
  of: { fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted },
  glassWrap: { width: 26, height: 34, marginBottom: 2 },
  glass: {
    flex: 1,
    borderWidth: 2.5,
    borderTopWidth: 0,
    borderColor: colors.text,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  water: { backgroundColor: colors.freeze },
  surface: { height: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  drop: { position: 'absolute', left: 9, top: 2, width: 6, height: 6, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.freeze },
  tick: { position: 'absolute', right: -7, top: -7, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, marginTop: 4, color: colors.text },
});
