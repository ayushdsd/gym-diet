/**
 * "Power moves": the Golden Hour Pro animation kit.
 *
 * Straight lines, hard stops, under half a second, no bounce or wobble. Every piece checks
 * the system "reduce motion" setting and shows its end state without moving when it's on.
 *
 * - SunsetStripe: the brand stripe (violet, pink, orange, sun).
 * - TicketBar: a row of tickets that fill up; new tickets slide in ("plate load" for days).
 * - SlamNumber: a big Anton number that drops in heavy whenever its value changes.
 * - StreakBand: the black streak wristband that slides in and locks, with a gold sweep.
 * - LoggedStamp: the square orange LOGGED stamp plus +XP rising off it.
 * - PlateLoad: a barbell that loads plates as the day's calories fill.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle, LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, sunset } from '../../constants/theme';
import { FlameIcon, SnowflakeIcon } from '../icons/icons';

const HARD = Easing.bezier(0.2, 0.9, 0.2, 1);
const DROP = Easing.bezier(0.3, 0, 0.2, 1);

export function SunsetStripe({ height = 6, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height, flexDirection: 'column' }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sunset.map((c) => (
        <View key={c} style={{ flex: 1, backgroundColor: c }} />
      ))}
    </View>
  );
}

/** Horizontal sunset bar (left to right), e.g. under a number */
export function SunsetLine({ height = 6, width = 160, style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height, width, flexDirection: 'row', borderRadius: height / 2, overflow: 'hidden' }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sunset.map((c) => (
        <View key={c} style={{ flex: 1, backgroundColor: c }} />
      ))}
    </View>
  );
}

function Ticket({ filled, index, color, empty, height }: { filled: boolean; index: number; color: string; empty: string; height: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(filled ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    const to = filled ? 1 : 0;
    if (reduce) {
      p.value = to;
    } else {
      // On first show, tickets load left to right; later only the new ones move
      const delay = first.current ? index * 35 : 0;
      p.value = withDelay(delay, withTiming(to, { duration: 260, easing: HARD }));
    }
    first.current = false;
  }, [filled, reduce]);
  const fill = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateX: (1 - p.value) * -10 }, { scaleY: 0.55 + p.value * 0.45 }],
  }));
  return (
    <View style={[styles.ticket, { height, backgroundColor: empty }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: 3 }, fill]} />
    </View>
  );
}

/** value: 0..1 (values over 1 fill every ticket) */
export function TicketBar({
  value,
  count = 12,
  color = colors.primary,
  over,
  empty = colors.trackOnInk,
  height = 14,
  style,
  accessibilityLabel,
}: {
  value: number;
  count?: number;
  color?: string;
  /** colour when value > 1 */
  over?: string;
  empty?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const v = isFinite(value) ? Math.max(0, value) : 0;
  const filled = Math.min(count, Math.round(v * count));
  const c = v > 1 && over ? over : color;
  return (
    <View
      style={[styles.tickets, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, v) * 100) }}
    >
      {Array.from({ length: count }, (_, i) => (
        <Ticket key={i} index={i} filled={i < filled} color={c} empty={empty} height={height} />
      ))}
    </View>
  );
}

/** Big number that slams in (drops, stops dead, takes the hit) when the value changes. */
export function SlamNumber({ value, style, format = (n: number) => n.toLocaleString('en-IN'), testID }: { value: number; style?: StyleProp<TextStyle>; format?: (n: number) => string; testID?: string }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(1);
  const hit = useSharedValue(0);
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (prev.current !== null && prev.current !== value && !reduce) {
      p.value = 0;
      p.value = withTiming(1, { duration: 280, easing: DROP });
      hit.value = withDelay(200, withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 140, easing: HARD })));
    }
    prev.current = value;
  }, [value, reduce]);
  const a = useAnimatedStyle(() => ({
    opacity: 0.2 + p.value * 0.8,
    transform: [{ translateY: (1 - p.value) * -28 + hit.value * 4 }, { scale: 1 + (1 - p.value) * 0.6 }],
  }));
  return (
    <Animated.Text testID={testID} style={[style, a]}>
      {format(value)}
    </Animated.Text>
  );
}

/** The black streak wristband. Slides in and locks when the day count goes up. */
export function StreakBand({ days, freezes, style }: { days: number; freezes: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const sweep = useSharedValue(-1);
  const [w, setW] = useState(0);
  const prev = useRef<number | null>(null);
  const lock = () => {
    if (reduce || !w) return;
    x.value = -w - 40;
    x.value = withTiming(0, { duration: 360, easing: HARD });
    sweep.value = -1;
    sweep.value = withDelay(300, withTiming(1, { duration: 520, easing: Easing.in(Easing.quad) }));
  };
  useEffect(() => {
    // Lock in on first show of a live streak, and each time it grows
    if (w && days > 0 && (prev.current === null || days > prev.current)) lock();
    if (w) prev.current = days;
  }, [days, w, reduce]);
  const band = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: sweep.value * (w + 80) }] }));
  const live = days > 0;
  return (
    <View style={[{ overflow: 'hidden' }, style]} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <Animated.View
        style={[styles.band, band]}
        accessible
        accessibilityLabel={live ? `${days} day streak, ${freezes} streak freeze${freezes === 1 ? '' : 's'}` : `No streak yet. Log a meal to start one`}
        testID="streak-band"
      >
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, { backgroundColor: live ? colors.primary : colors.inkLine }]} />
          ))}
        </View>
        <FlameIcon size={18} color={live ? colors.primary : colors.onInkMuted} filled={live} />
        <Text style={styles.bandText} numberOfLines={1}>
          {live ? `DAY ${days} STREAK` : 'START YOUR STREAK'}
        </Text>
        <View style={styles.freeze}>
          <SnowflakeIcon size={14} color={colors.sun} />
          <Text style={styles.freezeText}>{freezes}</Text>
        </View>
        <Animated.View pointerEvents="none" style={[styles.sweep, shine]} />
      </Animated.View>
    </View>
  );
}

/** The LOGGED stamp + "+XP" that rises off it. Plays once on mount. */
export function LoggedStamp({ xp, style, onInk = true }: { xp?: number; style?: StyleProp<ViewStyle>; onInk?: boolean }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(reduce ? 1 : 0);
  const r = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    s.value = withTiming(1, { duration: 260, easing: DROP });
    r.value = withDelay(220, withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) }));
  }, [reduce]);
  const stamp = useAnimatedStyle(() => ({ opacity: Math.min(1, s.value * 1.6), transform: [{ scale: 1 + (1 - s.value) * 0.8 }] }));
  const rise = useAnimatedStyle(() => ({ opacity: r.value < 0.15 ? r.value / 0.15 : 1, transform: [{ translateY: (1 - r.value) * 14 }] }));
  return (
    <View style={[styles.stampWrap, style]} accessible accessibilityLabel={xp ? `Logged, plus ${xp} XP` : 'Logged'}>
      <Animated.View style={[styles.stamp, stamp]}>
        <Text style={styles.stampText}>LOGGED</Text>
      </Animated.View>
      {xp ? (
        <Animated.Text style={[styles.xpRise, { color: onInk ? colors.sun : colors.primaryText }, rise]}>+{xp} XP</Animated.Text>
      ) : null}
    </View>
  );
}

const PLATES = [
  { color: sunset[3], h: 1, w: 20 },
  { color: sunset[2], h: 0.86, w: 18 },
  { color: sunset[1], h: 0.72, w: 16 },
  { color: sunset[0], h: 0.6, w: 14 },
];

function Plate({ i, on, side, size }: { i: number; on: boolean; side: 1 | -1; size: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(on && reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      p.value = on ? 1 : 0;
      return;
    }
    p.value = on ? withDelay(120 + i * 110, withTiming(1, { duration: 340, easing: HARD })) : 0;
  }, [on, reduce]);
  const a = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (1 - p.value) * 120 * side }] }));
  const pl = PLATES[i];
  return <Animated.View style={[styles.plate, { backgroundColor: pl.color, height: size * pl.h, width: pl.w }, a]} />;
}

/** Barbell that loads up to 4 plates a side as the day's calories fill (0..1). */
export function PlateLoad({ value, size = 84, style }: { value: number; size?: number; style?: StyleProp<ViewStyle> }) {
  const n = Math.max(0, Math.min(4, Math.round((isFinite(value) ? value : 0) * 4)));
  const idx = [0, 1, 2, 3];
  return (
    <View style={[styles.bar, { height: size }, style]} accessible accessibilityLabel={`${n} of 4 plates loaded for today`}>
      <View style={styles.rod} />
      <View style={[styles.side, { justifyContent: 'flex-end' }]}>
        {[...idx].reverse().map((i) => (
          <Plate key={i} i={i} on={i < n} side={-1} size={size} />
        ))}
        <View style={styles.collar} />
      </View>
      <View style={{ width: 56 }} />
      <View style={styles.side}>
        <View style={styles.collar} />
        {idx.map((i) => (
          <Plate key={i} i={i} on={i < n} side={1} size={size} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tickets: { flexDirection: 'row', gap: 4 },
  ticket: { flex: 1, borderRadius: 3, overflow: 'hidden' },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.ink,
    overflow: 'hidden',
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bandText: { flex: 1, fontFamily: fonts.display, fontSize: 20, lineHeight: 28, letterSpacing: 0.4, color: colors.onInk },
  freeze: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  freezeText: { fontFamily: fonts.heavy, fontSize: 13, color: colors.sun },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: -80, width: 60, backgroundColor: 'rgba(255,184,28,0.35)' },
  stampWrap: { alignItems: 'center' },
  stamp: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 8,
  },
  stampText: { fontFamily: fonts.display, fontSize: 30, lineHeight: 40, letterSpacing: 1.2, color: colors.ink },
  xpRise: { fontFamily: fonts.display, fontSize: 22, lineHeight: 30, color: colors.primaryText, marginTop: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', overflow: 'hidden' },
  rod: { position: 'absolute', left: 8, right: 8, height: 8, borderRadius: 4, backgroundColor: '#BDB4A8', top: '50%', marginTop: -4 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 3, width: 96 },
  plate: { borderRadius: 4, borderWidth: 2, borderColor: colors.ink },
  collar: { width: 6, height: 22, borderRadius: 2, backgroundColor: colors.ink },
});
