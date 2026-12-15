/**
 * F7 "Pull to lift": pull-to-refresh with a loaded barbell.
 *
 * Pull the screen down from the top and the bar comes up off the floor with your finger.
 * Past the line it says LET GO; let go and it does reps (the ends whip as it's driven up)
 * while the screen refreshes, then sets the bar down with three white lights: GOOD LIFT.
 * With reduce motion on, the bar just waits raised while refreshing.
 *
 * Works the same on Android (no native overscroll) and iOS (bounce off) because the pull is
 * a pan gesture that runs alongside the scroll view and only acts when it's at the top.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollViewProps, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, palette } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { Barbell, barbellHeight } from './Barbell';

const TH = 96; // pull (after resistance) needed to lift
const MAX = 150;
const REP_MS = 640;
const MIN_SHOW_MS = 1300;

type Phase = 'idle' | 'pulling' | 'ready' | 'lifting' | 'done';

export function LiftScrollView({
  onRefresh,
  children,
  contentContainerStyle,
  testID,
  ...rest
}: ScrollViewProps & { onRefresh: () => Promise<unknown>; children: React.ReactNode; testID?: string }) {
  const { width: W } = useWindowDimensions();
  const reduce = useReducedMotion();
  const barW = Math.min(360, W - 48);
  const barH = barbellHeight(barW);
  const STAGE = barH + 76;

  const scrollY = useSharedValue(0);
  const pull = useSharedValue(0);
  const atTop = useSharedValue(false);
  const busy = useSharedValue(false);
  const armed = useSharedValue(false);
  const lift = useSharedValue(0); // 0 = on the floor, 1 = top of the rep
  const whip = useSharedValue(0); // degrees the ends bend (negative = ends down)
  const [phase, setPhase] = useState<Phase>('idle');
  const [rep, setRep] = useState(0);
  const repTimer = useRef<any>(null);
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
      clearInterval(repTimer.current);
    },
    []
  );

  const startReps = useCallback(() => {
    if (reduce) {
      lift.value = withTiming(0.6, { duration: 1 });
      return;
    }
    // drive up (ends lag down), lock out (ends flick up), lower under control
    lift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: REP_MS * 0.45, easing: Easing.out(Easing.cubic) }),
        withTiming(0.12, { duration: REP_MS * 0.55, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
    whip.value = withRepeat(
      withSequence(
        withTiming(-2.6, { duration: REP_MS * 0.2, easing: Easing.out(Easing.quad) }),
        withTiming(1.4, { duration: REP_MS * 0.3, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: REP_MS * 0.5, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
    setRep(1);
    clearInterval(repTimer.current);
    repTimer.current = setInterval(() => setRep((r) => r + 1), REP_MS);
  }, [reduce]);

  const run = useCallback(async () => {
    setPhase('lifting');
    haptics.medium();
    startReps();
    const t0 = Date.now();
    try {
      await onRefresh();
    } catch {
      // the screen shows its own error state
    }
    const wait = Math.max(0, MIN_SHOW_MS - (Date.now() - t0));
    await new Promise((r) => setTimeout(r, wait));
    if (!live.current) return;
    clearInterval(repTimer.current);
    cancelAnimation(lift);
    cancelAnimation(whip);
    whip.value = withTiming(0, { duration: 160 });
    lift.value = withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) });
    setPhase('done');
    haptics.success();
    setTimeout(() => {
      if (!live.current) return;
      pull.value = withTiming(0, { duration: 320, easing: Easing.bezier(0.2, 0.9, 0.2, 1) }, () => {
        busy.value = false;
      });
      setTimeout(() => live.current && setPhase('idle'), 340);
    }, 700);
  }, [onRefresh, startReps]);

  const onArm = useCallback((on: boolean) => {
    setPhase(on ? 'ready' : 'pulling');
    if (on) haptics.light();
  }, []);

  const scroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });

  const native = Gesture.Native();
  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetX([-24, 24])
    .simultaneousWithExternalGesture(native)
    .onStart(() => {
      atTop.value = scrollY.value <= 1 && !busy.value;
      armed.value = false;
      if (atTop.value) runOnJS(setPhase)('pulling');
    })
    .onUpdate((e) => {
      if (!atTop.value) return;
      const d = Math.max(0, e.translationY);
      // resistance: easy at first, heavier the further you pull
      const p = MAX * (1 - Math.exp(-d / (MAX * 1.25)));
      pull.value = p;
      lift.value = Math.min(1, p / TH) * 0.35;
      whip.value = -Math.min(1, p / TH) * 1.6;
      const on = p >= TH;
      if (on !== armed.value) {
        armed.value = on;
        runOnJS(onArm)(on);
      }
    })
    .onEnd(() => {
      if (!atTop.value) return;
      atTop.value = false;
      if (pull.value >= TH) {
        busy.value = true;
        pull.value = withTiming(STAGE, { duration: 180 });
        runOnJS(run)();
      } else {
        pull.value = withTiming(0, { duration: 260 });
        lift.value = withTiming(0, { duration: 200 });
        whip.value = withTiming(0, { duration: 200 });
        runOnJS(setPhase)('idle');
      }
    })
    .onFinalize(() => {
      if (atTop.value && !busy.value) {
        pull.value = withTiming(0, { duration: 260 });
        lift.value = withTiming(0, { duration: 200 });
        whip.value = withTiming(0, { duration: 200 });
      }
    });

  const content = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }));
  const stage = useAnimatedStyle(() => ({
    height: STAGE,
    opacity: pull.value > 4 ? 1 : 0,
    transform: [{ translateY: pull.value - STAGE }],
  }));
  const bar = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * 34 }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.35 - lift.value * 0.25, transform: [{ scaleX: 1 - lift.value * 0.35 }] }));
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${whip.value}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${-whip.value}deg` }] }));

  const label =
    phase === 'ready'
      ? 'LET GO TO LIFT'
      : phase === 'lifting'
        ? reduce
          ? 'REFRESHING'
          : `REP ${rep}`
        : phase === 'done'
          ? 'GOOD LIFT'
          : 'PULL TO LIFT';

  return (
    <View style={{ flex: 1 }}>
      <Animated.View pointerEvents="none" style={[s.stage, stage]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={{ width: barW, height: barH + 38, justifyContent: 'flex-end' }}>
          {/* contact shadows under each set of plates */}
          <Animated.View style={[s.shadow, { width: barW * 0.1, left: barW * 0.098 }, shadow]} />
          <Animated.View style={[s.shadow, { width: barW * 0.1, right: barW * 0.098 }, shadow]} />
          <Animated.View style={[{ marginBottom: -3 }, bar]}>
            <Barbell width={barW} leftStyle={left} rightStyle={right} />
          </Animated.View>
          <View style={s.floor} />
        </View>
        <View style={s.labelRow}>
          {phase === 'done' ? (
            <View style={s.lights}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={s.light} />
              ))}
            </View>
          ) : null}
          <Text style={[s.label, phase === 'ready' || phase === 'lifting' ? { color: colors.primaryText } : null]}>{label}</Text>
        </View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }}>
          <GestureDetector gesture={native}>
            <Animated.ScrollView
              {...rest}
              testID={testID}
              onScroll={scroll}
              scrollEventThrottle={16}
              bounces={false}
              overScrollMode="never"
            >
              {/* the screen's layout (padding, gap) applies to its own children, inside the part that moves */}
              <Animated.View style={[contentContainerStyle, content]}>{children}</Animated.View>
            </Animated.ScrollView>
          </GestureDetector>
        </View>
      </GestureDetector>
    </View>
  );
}

const s = StyleSheet.create({
  stage: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, height: 22 },
  label: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1.2, color: colors.textMuted },
  lights: { flexDirection: 'row', gap: 4 },
  light: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: palette.ink },
  floor: { height: 3, borderRadius: 2, backgroundColor: colors.text, marginHorizontal: -6 },
  shadow: { position: 'absolute', bottom: 0, height: 7, borderRadius: 4, backgroundColor: '#000' },
});
