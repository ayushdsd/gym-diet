/**
 * F6 "XP overflow": a level badge and an XP bar that animates from one XP total to another.
 *
 * Inside a level the bar simply fills. Across a level it fills to the end, a sunset stripe
 * wipes across, LEVEL UP stamps on, the level number slams to the new one, and the bar keeps
 * the leftover XP. With reduce motion on it shows the end state.
 */
import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, palette, sunset } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { levelOf, levelProgress, xpToNext } from '../../utils/level';

const HARD = Easing.bezier(0.2, 0.9, 0.2, 1);

export function XPBar({
  from,
  to,
  onInk = false,
  compact = false,
  delay = 150,
  onLevelUp,
  testID,
}: {
  /** XP total to start from (the bar starts at the start of its level if this is null) */
  from: number | null;
  to: number;
  /** drawn on the ink hero card */
  onInk?: boolean;
  compact?: boolean;
  delay?: number;
  onLevelUp?: (level: number) => void;
  testID?: string;
}) {
  const reduce = useReducedMotion();
  const start = from === null ? null : Math.min(from, to);
  const fromLevel = levelOf(start ?? to);
  const toLevel = levelOf(to);
  const [shown, setShown] = useState(reduce ? toLevel : fromLevel);
  const [stamp, setStamp] = useState(false);
  const [w, setW] = useState(0);
  const p = useSharedValue(reduce ? levelProgress(to) : start === null ? 0 : levelProgress(start));
  const wipe = useSharedValue(0);
  const slam = useSharedValue(1);
  const stampV = useSharedValue(0);
  const timers = useRef<any[]>([]);

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const end = levelProgress(to);
    if (reduce) {
      p.value = end;
      setShown(toLevel);
      return;
    }
    if (toLevel > fromLevel) {
      setShown(fromLevel);
      p.value = withDelay(delay, withTiming(1, { duration: 520, easing: HARD }));
      timers.current.push(
        setTimeout(() => {
          setShown(toLevel);
          setStamp(true);
          haptics.success();
          onLevelUp?.(toLevel);
          wipe.value = 0;
          wipe.value = withTiming(1, { duration: 520, easing: Easing.inOut(Easing.cubic) });
          slam.value = withSequence(withTiming(1.5, { duration: 1 }), withTiming(1, { duration: 240, easing: HARD }));
          stampV.value = withSequence(withTiming(1, { duration: 220, easing: HARD }), withDelay(1800, withTiming(0, { duration: 260 })));
          p.value = withSequence(withTiming(0, { duration: 1 }), withDelay(380, withTiming(end, { duration: 620, easing: HARD })));
        }, delay + 560)
      );
      timers.current.push(setTimeout(() => setStamp(false), delay + 560 + 2400));
    } else {
      setShown(toLevel);
      p.value = withDelay(delay, withTiming(end, { duration: 700, easing: HARD }));
    }
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, start, reduce]);

  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  const wipeStyle = useAnimatedStyle(() => ({
    opacity: wipe.value > 0 && wipe.value < 1 ? 1 : 0,
    transform: [{ translateX: -w * 0.6 + wipe.value * w * 1.6 }],
  }));
  const slamStyle = useAnimatedStyle(() => ({ transform: [{ scale: slam.value }] }));
  const stampStyle = useAnimatedStyle(() => ({ opacity: stampV.value, transform: [{ scale: 1.35 - stampV.value * 0.35 }] }));

  const fg = onInk ? colors.onHero : colors.text;
  const muted = onInk ? colors.onHeroMuted : colors.textMuted;
  const track = onInk ? colors.heroTrack : colors.track;
  const h = compact ? 8 : 12;

  return (
    <View
      testID={testID}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={[st.wrap, compact ? { gap: 10 } : null]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Level ${toLevel}, ${to.toLocaleString('en-IN')} XP, ${xpToNext(to)} to level ${toLevel + 1}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(levelProgress(to) * 100) }}
    >
      <Animated.View style={[st.badge, compact ? st.badgeSmall : null, slamStyle]}>
        <Text style={[st.badgeLv, compact ? { fontSize: 9, lineHeight: 11 } : null]}>LV</Text>
        <Text style={[st.badgeNum, compact ? { fontSize: 18, lineHeight: 21 } : null]}>{shown}</Text>
      </Animated.View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={st.head}>
          <Text style={[st.xp, { color: fg }, compact ? { fontSize: 14 } : null]}>{to.toLocaleString('en-IN')} XP</Text>
          <Text style={[st.next, { color: muted }]} numberOfLines={1}>
            {xpToNext(to)} to LV {toLevel + 1}
          </Text>
        </View>
        <View style={[st.track, { height: h, borderRadius: h / 2, backgroundColor: track }]}>
          <Animated.View style={[st.fill, { borderRadius: h / 2 }, fill]} />
        </View>
      </View>
      <Animated.View pointerEvents="none" style={[st.wipe, wipeStyle]}>
        {sunset.map((c) => (
          <View key={c} style={{ flex: 1, backgroundColor: c }} />
        ))}
      </Animated.View>
      {stamp ? (
        <Animated.View pointerEvents="none" style={[st.stampWrap, stampStyle]}>
          <View style={st.stamp}>
            <Text style={st.stampText}>LEVEL UP</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden', paddingVertical: 2 },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.violet,
    borderWidth: 2,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSmall: { width: 38, height: 38, borderRadius: 10 },
  badgeLv: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, letterSpacing: 1, color: colors.onViolet },
  badgeNum: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, color: colors.onViolet },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 },
  xp: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.4 },
  next: { fontFamily: fonts.semibold, fontSize: 13, flexShrink: 1 },
  track: { overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: palette.orange },
  wipe: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '60%', flexDirection: 'row' },
  stampWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  stamp: { paddingHorizontal: 14, height: 34, borderRadius: 8, backgroundColor: palette.sun, borderWidth: 2, borderColor: palette.ink, justifyContent: 'center' },
  stampText: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 1, color: palette.ink },
});
