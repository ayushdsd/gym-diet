/**
 * The 3D tab of an exercise page: the body doing the exercise (turn it with a finger), play and pause,
 * slow motion, male or female body, and "check your form": tap a common mistake to see it marked in
 * red next to the right way in green, with what to do instead.
 *
 * Anything that goes wrong stays inside this box: a phone without WebGL 2 is remembered and gets the
 * photos and video instead, and a failed download or a crashed graphics process shows "Try again".
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, fonts, isDark, palette } from '../../constants/theme';
import { Ic } from '../launch/Ic';
import { exerciseThumbs } from '../../constants/exerciseThumbs';
import type { Exercise } from '../../utils/exercises';
import { dataUrl, type Exercise3D, type Mistake3D, type Sex, useThreeD } from '../../utils/threeD';
import { haptics } from '../../utils/haptics';
import { PlayerView } from './PlayerView';
import type { PlayerCommand, PlayerEvent, PlayerHandle, PlayerInit } from './protocol';

const STAGE_BG = isDark ? palette.ink3 : palette.paper;
const LOAD_TIMEOUT_MS = 30000;
const RED = '#C8261B';

// Choices that carry over from one exercise page to the next while the app is open.
const session: { sex: Sex | null; slow: boolean; touched: boolean } = { sex: null, slow: false, touched: false };

export function stageHeight(width: number) {
  return Math.round(Math.min(420, Math.max(280, width * 0.92)));
}

type Check = { mistake: Mistake3D | null; wrong: boolean };

export function ThreeDStage({
  e,
  x3d,
  width,
  visible,
  defaultSex,
}: {
  e: Exercise;
  x3d: Exercise3D;
  width: number;
  /** False while the stage is scrolled away, the screen is in the background or another tab is open */
  visible: boolean;
  defaultSex: Sex;
}) {
  const manifest = useThreeD((s) => s.manifest);
  const markUnsupported = useThreeD((s) => s.markUnsupported);
  const player = useRef<PlayerHandle>(null);
  const [sex, setSex] = useState<Sex>(session.sex ?? defaultSex);
  const [slow, setSlow] = useState(session.slow);
  const [playing, setPlaying] = useState(true);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [touched, setTouched] = useState(session.touched);
  const [check, setCheck] = useState<Check>({ mistake: null, wrong: false });
  const veil = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  const shown = useRef({ clip: x3d.clip, sex });

  const send = (c: PlayerCommand) => player.current?.send(c);

  // The first exercise goes in with the page; later ones are loaded into the same player.
  const [init] = useState<PlayerInit>(() => ({
    data: dataUrl(manifest),
    clip: x3d.clip,
    sex,
    opacity: x3d.muscles,
    accent: palette.orange,
    background: STAGE_BG,
    speed: slow ? 0.5 : 1,
    playing: true,
  }));

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (shown.current.clip === x3d.clip && shown.current.sex === sex) return;
    shown.current = { clip: x3d.clip, sex };
    setStatus('loading');
    setCheck({ mistake: null, wrong: false });
    send({ type: 'load', clip: x3d.clip, sex, opacity: x3d.muscles });
  }, [x3d.clip, sex]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Animated.timing(veil, { toValue: status === 'ready' ? 0 : 1, duration: status === 'ready' ? 260 : 0, useNativeDriver: true }).start();
    if (status !== 'loading') return;
    const timer = setTimeout(() => setStatus((s) => (s === 'loading' ? 'error' : s)), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [status, veil]);

  useEffect(() => send({ type: 'visible', value: visible }), [visible]);
  useEffect(() => send({ type: playing ? 'play' : 'pause' }), [playing]);
  useEffect(() => send({ type: 'speed', value: slow ? 0.5 : 1 }), [slow]);
  useEffect(() => {
    if (status !== 'ready') return;
    send({ type: 'compare', mistake: check.mistake ? { id: check.mistake.id, region: check.mistake.region } : null, wrong: check.wrong });
  }, [check, status]);

  const onEvent = (ev: PlayerEvent) => {
    switch (ev.type) {
      case 'ready':
        // A reload (Try again) starts from the page's first exercise: bring it up to date.
        if (shown.current.clip !== init.clip || shown.current.sex !== init.sex) {
          send({ type: 'load', clip: shown.current.clip, sex: shown.current.sex, opacity: x3d.muscles });
        }
        send({ type: 'visible', value: visible });
        break;
      case 'loaded':
        if (ev.clip === shown.current.clip && ev.sex === shown.current.sex) {
          setStatus('ready');
          if (!playing) send({ type: 'pause' });
          send({ type: 'speed', value: slow ? 0.5 : 1 });
        }
        break;
      case 'touch':
        if (!touched) {
          session.touched = true;
          setTouched(true);
        }
        break;
      case 'error':
        if (ev.during === 'webgl') markUnsupported();
        else setStatus('error');
        break;
    }
  };

  const pickSex = (v: Sex) => {
    haptics.selection();
    session.sex = v;
    setSex(v);
  };
  const toggleSlow = () => {
    haptics.selection();
    session.slow = !slow;
    setSlow(!slow);
  };
  const pickMistake = (m: Mistake3D) => {
    haptics.selection();
    setCheck((c) => (c.mistake?.id === m.id && c.wrong ? { mistake: null, wrong: false } : { mistake: m, wrong: true }));
  };
  const pickRight = () => {
    haptics.selection();
    setCheck((c) => (c.mistake && c.wrong ? { mistake: c.mistake, wrong: false } : { mistake: null, wrong: false }));
  };

  const h = stageHeight(width);
  const m = check.mistake;
  const caption = !m
    ? x3d.mistakes.length
      ? 'Tap a mistake to see it, then tap Right way to compare from the same angle.'
      : 'Turn the body with your finger to see the exercise from any side.'
    : check.wrong
      ? m.label
      : m.fix;

  return (
    <View testID="three-d">
      <View style={[s.stage, { height: h }]}>
        <PlayerView key={attempt} ref={player} init={init} onEvent={onEvent} testID="three-d-player" />

        <Animated.View
          pointerEvents={status === 'ready' ? 'none' : 'auto'}
          accessibilityElementsHidden={status === 'ready'}
          importantForAccessibility={status === 'ready' ? 'no-hide-descendants' : 'auto'}
          style={[StyleSheet.absoluteFill, s.veil, { opacity: veil }]}
        >
          <Image source={exerciseThumbs[e.id]} style={s.poster} contentFit="contain" />
          {status === 'error' ? (
            <View style={s.veilBox}>
              <Text style={s.veilTitle}>3D DIDN’T LOAD</Text>
              <Text style={s.veilText}>Check your internet and try again, or use the photos.</Text>
              <Pressable
                testID="three-d-retry"
                accessibilityRole="button"
                onPress={() => {
                  haptics.light();
                  setStatus('loading');
                  setAttempt((a) => a + 1);
                }}
                style={({ pressed }) => [s.retry, pressed ? { opacity: 0.8 } : null]}
              >
                <Text style={s.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : status === 'loading' ? (
            <View style={s.veilBox} accessibilityLabel="Loading 3D" accessible>
              <ActivityIndicator color={colors.text} />
              <Text style={s.veilTitle}>LOADING 3D</Text>
            </View>
          ) : null}
        </Animated.View>

        {status === 'ready' && m ? (
          <View style={[s.badge, { backgroundColor: check.wrong ? RED : palette.green }]} pointerEvents="none">
            <Ic name={check.wrong ? 'close' : 'check'} color={palette.white} size={14} sw={3} />
            <Text style={s.badgeText}>{check.wrong ? 'MISTAKE' : 'RIGHT WAY'}</Text>
          </View>
        ) : null}
        {status === 'ready' && !touched && !m ? (
          <View style={s.hint} pointerEvents="none">
            <Ic name="rotate" color={colors.text} size={16} sw={2.4} />
            <Text style={s.hintText}>Drag to turn</Text>
          </View>
        ) : null}

        <View style={s.controls} pointerEvents="box-none">
          <View style={s.row}>
            <Pressable
              testID="three-d-play"
              accessibilityRole="button"
              accessibilityLabel={playing ? 'Pause' : 'Play'}
              onPress={() => {
                haptics.selection();
                setPlaying(!playing);
              }}
              hitSlop={6}
              style={[s.round, !playing ? s.on : null]}
            >
              <Ic name={playing ? 'pause' : 'play'} color={playing ? colors.text : palette.ink} size={16} sw={3} />
            </Pressable>
            <Pressable
              testID="three-d-slow"
              accessibilityRole="button"
              accessibilityLabel="Slow motion"
              accessibilityState={{ selected: slow }}
              onPress={toggleSlow}
              hitSlop={6}
              style={[s.pill, slow ? s.on : null]}
            >
              <Text style={[s.pillText, slow ? s.onText : null]}>Slow</Text>
            </Pressable>
          </View>
          <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel="Body">
            {(['male', 'female'] as const).map((v) => (
              <Pressable
                key={v}
                testID={`three-d-${v}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: sex === v }}
                accessibilityLabel={v === 'male' ? 'Male body' : 'Female body'}
                onPress={() => pickSex(v)}
                hitSlop={4}
                style={[s.segBtn, sex === v ? s.segOn : null]}
              >
                <Text style={[s.pillText, sex === v ? s.segOnText : null]}>{v === 'male' ? 'Male' : 'Female'}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {x3d.mistakes.length ? (
        <View style={s.check} testID="form-check">
          <Text style={s.checkHead}>CHECK YOUR FORM</Text>
          <View style={s.chips}>
            <Pressable
              testID="form-right"
              accessibilityRole="button"
              accessibilityState={{ selected: !!m && !check.wrong }}
              accessibilityLabel="Right way"
              onPress={pickRight}
              style={[s.chip, m && !check.wrong ? s.chipGood : null]}
            >
              <View style={[s.dot, { backgroundColor: m && !check.wrong ? palette.ink : palette.greenFill }]}>
                <Ic name="check" color={m && !check.wrong ? palette.greenFill : palette.ink} size={11} sw={3.4} />
              </View>
              <Text style={[s.chipText, m && !check.wrong ? { color: palette.ink } : null]}>Right way</Text>
            </Pressable>
            {x3d.mistakes.map((x) => {
              const on = m?.id === x.id && check.wrong;
              return (
                <Pressable
                  key={x.id}
                  testID={`form-${x.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`Mistake: ${x.label}`}
                  onPress={() => pickMistake(x)}
                  style={[s.chip, on ? s.chipBad : null]}
                >
                  <View style={[s.dot, { backgroundColor: on ? palette.white : RED }]}>
                    <Ic name="close" color={on ? RED : palette.white} size={10} sw={3.4} />
                  </View>
                  <Text style={[s.chipText, on ? { color: palette.white } : null]}>{x.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={[s.caption, m ? { borderColor: check.wrong ? RED : palette.greenFill } : null]} accessibilityLiveRegion="polite">
            {m ? <Text style={[s.capHead, { color: check.wrong ? (isDark ? '#FF8A80' : RED) : isDark ? palette.greenFill : palette.green }]}>{check.wrong ? 'MISTAKE' : 'DO THIS INSTEAD'}</Text> : null}
            <Text style={s.capText} testID="form-caption">
              {caption}
              {m && check.wrong ? <Text style={s.capFix}>{`  Fix: ${m.fix}`}</Text> : null}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { backgroundColor: STAGE_BG, overflow: 'hidden' },
  veil: { backgroundColor: STAGE_BG, alignItems: 'center', justifyContent: 'center' },
  poster: { ...StyleSheet.absoluteFillObject, opacity: 0.18, margin: 24 },
  veilBox: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  veilTitle: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.8, color: colors.text },
  veilText: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted, textAlign: 'center' },
  retry: {
    marginTop: 4,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: palette.ink,
    backgroundColor: palette.sun,
    justifyContent: 'center',
  },
  retryText: { fontFamily: fonts.heavy, fontSize: 15, color: palette.ink },
  badge: { position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 8 },
  badgeText: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.8, color: palette.white },
  hint: {
    position: 'absolute',
    right: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 9,
    borderRadius: 14,
    backgroundColor: isDark ? 'rgba(13,11,9,0.6)' : 'rgba(255,255,255,0.75)',
  },
  hintText: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  controls: { position: 'absolute', left: 10, right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  round: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: isDark ? colors.inkLine : palette.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: isDark ? colors.inkLine : palette.ink,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  on: { backgroundColor: palette.sun, borderColor: palette.ink },
  onText: { color: palette.ink },
  pillText: { fontFamily: fonts.heavy, fontSize: 13, color: colors.text },
  seg: {
    flexDirection: 'row',
    height: 38,
    padding: 2,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: isDark ? colors.inkLine : palette.ink,
    backgroundColor: colors.surface,
  },
  segBtn: { paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' },
  segOn: { backgroundColor: isDark ? palette.chalk : palette.ink },
  segOnText: { color: isDark ? palette.ink : palette.white },
  check: { padding: 12, gap: 10, borderTopWidth: 2, borderTopColor: isDark ? colors.inkLine : palette.ink, backgroundColor: colors.surface },
  checkHead: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 40,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.surfaceRaised,
  },
  chipGood: { backgroundColor: palette.greenFill, borderColor: palette.ink },
  chipBad: { backgroundColor: RED, borderColor: palette.ink },
  chipText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, flexShrink: 1 },
  dot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  caption: { padding: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.line, backgroundColor: isDark ? colors.surfaceRaised : palette.paper2, gap: 2 },
  capHead: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 1 },
  capText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.text },
  capFix: { fontFamily: fonts.medium, color: colors.textMuted },
});
