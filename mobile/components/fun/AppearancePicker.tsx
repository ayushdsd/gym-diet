/**
 * You > Appearance: Light ("Golden Hour"), Dark ("Night Session") or Auto (follow the phone).
 *
 * Each option is a tiny preview of the Today screen in that theme. Picking one that changes
 * how the app looks floods the screen from your finger with the new background, names the
 * theme, then reloads the app on the new tokens and comes back to this tab.
 */
import React, { useState } from 'react';
import { Appearance, GestureResponderEvent, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, fonts, isDark, palette, sunset, themePref } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { applyNativeScheme, applyThemePref, saveThemePref, ThemePref } from '../../utils/themePref';
import { Ic, IcName } from '../launch/Ic';
import { Card, Overline } from '../launch/Kit';

const LIGHT = { bg: '#F4EEE5', hero: '#0D0B09', card: '#FFFFFF', line: '#DDD2C3', text: '#0D0B09' };
const DARK = { bg: '#0D0A08', hero: '#19140F', card: '#231C16', line: '#2E251E', text: '#FFF6EC' };

const OPTIONS: { key: ThemePref; label: string; sub: string; icon: IcName }[] = [
  { key: 'light', label: 'Light', sub: 'Golden hour', icon: 'sun' },
  { key: 'dark', label: 'Dark', sub: 'Night session', icon: 'moon' },
  { key: 'system', label: 'Auto', sub: 'Like my phone', icon: 'phone' },
];

/** Whether the phone itself is in dark mode, once any override from this app is cleared. */
function phoneDark(): boolean {
  applyNativeScheme('system');
  return Appearance.getColorScheme() === 'dark';
}

function Mini({ t }: { t: typeof LIGHT }) {
  return (
    <View style={[m.screen, { backgroundColor: t.bg }]}>
      <View style={[m.hero, { backgroundColor: t.hero }]}>
        <View style={m.stripe}>
          {sunset.map((c) => (
            <View key={c} style={{ flex: 1, backgroundColor: c }} />
          ))}
        </View>
        <View style={m.heroNum} />
        <View style={m.heroBar} />
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <View style={[m.tile, { backgroundColor: t.card, borderColor: t.line }]} />
        <View style={[m.tile, { backgroundColor: palette.sun, borderColor: palette.sun }]} />
      </View>
      <View style={[m.nav, { backgroundColor: t.card, borderColor: t.line }]}>
        <View style={m.navLog} />
      </View>
    </View>
  );
}

function Preview({ k }: { k: ThemePref }) {
  if (k === 'light') return <Mini t={LIGHT} />;
  if (k === 'dark') return <Mini t={DARK} />;
  return (
    <View style={m.split}>
      <Mini t={LIGHT} />
      <View style={m.splitRight}>
        <View style={{ marginLeft: -36 }}>
          <Mini t={DARK} />
        </View>
      </View>
    </View>
  );
}

export function AppearancePicker() {
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [pref, setPref] = useState<ThemePref>(themePref);
  const [wipe, setWipe] = useState<{ x: number; y: number; dark: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const grow = useSharedValue(0);
  const R = Math.hypot(W, H);

  const pick = (k: ThemePref, e: GestureResponderEvent) => {
    if (k === pref || wipe) return;
    haptics.selection();
    const nextDark = k === 'system' ? phoneDark() : k === 'dark';
    setPref(k);
    // Started on a fixed theme and going back to Auto: reload anyway, since the phone's
    // own setting may only be known for sure after the override is cleared.
    const mustReload = k === 'system' && themePref !== 'system';
    if (nextDark === isDark && !mustReload) {
      if (k !== 'system') applyNativeScheme(k);
      // Same look either way (e.g. Auto while the phone matches): just remember it
      saveThemePref(k);
      return;
    }
    const x = e.nativeEvent.pageX ?? W / 2;
    const y = e.nativeEvent.pageY ?? H / 2;
    setWipe({ x, y, dark: nextDark });
    grow.value = 0;
    grow.value = withTiming(1, { duration: reduce ? 1 : 520, easing: Easing.bezier(0.2, 0.9, 0.2, 1) });
    setTimeout(async () => {
      haptics.medium();
      const ok = await applyThemePref(k);
      if (!ok) {
        setWipe(null);
        setFailed(true);
      }
    }, reduce ? 250 : 900);
  };

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }] }));

  return (
    <Card pad={14}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Overline size={12}>Appearance</Overline>
          <Text style={s.title}>{pref === 'system' ? 'Auto' : pref === 'dark' ? 'Night session' : 'Golden hour'}</Text>
        </View>
        <Ic name={isDark ? 'moon' : 'sun'} color={isDark ? colors.violetText : palette.orange} size={26} sw={2.4} />
      </View>
      <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel="Theme">
        {OPTIONS.map((o) => {
          const on = pref === o.key;
          return (
            <Pressable
              key={o.key}
              testID={`theme-${o.key}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${o.label}: ${o.sub}`}
              onPress={(e) => pick(o.key, e)}
              style={({ pressed }) => [s.opt, on ? s.optOn : null, pressed && !on ? { transform: [{ translateY: 2 }] } : null]}
            >
              <Preview k={o.key} />
              <View style={s.labelRow}>
                <Ic name={o.icon} color={colors.text} size={16} sw={2.4} />
                <Text style={s.label}>{o.label}</Text>
              </View>
              <Text style={s.sub} numberOfLines={1}>
                {o.sub}
              </Text>
              {on ? (
                <View style={s.check}>
                  <Ic name="check" color={palette.ink} size={14} sw={3} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Text style={s.note}>{failed ? 'Saved. Close and reopen the app to switch.' : 'Auto follows your phone’s dark mode.'}</Text>

      <Modal visible={!!wipe} transparent animationType="none" statusBarTranslucent onRequestClose={() => {}}>
        {wipe ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: wipe.x - R,
                  top: wipe.y - R,
                  width: R * 2,
                  height: R * 2,
                  borderRadius: R,
                  backgroundColor: wipe.dark ? DARK.bg : LIGHT.bg,
                },
                circle,
              ]}
            />
            <Animated.View entering={reduce ? undefined : FadeIn.delay(260).duration(240)} style={s.wipeText}>
              <View style={s.wipeStripe}>
                {sunset.map((c) => (
                  <View key={c} style={{ flex: 1, backgroundColor: c }} />
                ))}
              </View>
              <Text style={[s.wipeTitle, { color: wipe.dark ? DARK.text : LIGHT.text }]}>{wipe.dark ? 'NIGHT SESSION' : 'GOLDEN HOUR'}</Text>
              <Text style={[s.wipeSub, { color: wipe.dark ? '#B6A796' : '#584C42' }]}>{wipe.dark ? 'Lights down. Same app.' : 'Lights up. Same app.'}</Text>
            </Animated.View>
          </View>
        ) : null}
      </Modal>
    </Card>
  );
}

const m = StyleSheet.create({
  screen: { width: 72, height: 92, borderRadius: 10, padding: 5, gap: 4, overflow: 'hidden' },
  hero: { height: 34, borderRadius: 6, overflow: 'hidden' },
  stripe: { height: 3 },
  heroNum: { width: 22, height: 10, borderRadius: 2, backgroundColor: '#FFF6EC', marginTop: 5, marginLeft: 5 },
  heroBar: { height: 4, borderRadius: 2, backgroundColor: palette.orange, marginTop: 5, marginHorizontal: 5 },
  tile: { flex: 1, height: 22, borderRadius: 5, borderWidth: 1 },
  nav: { flex: 1, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  navLog: { width: 12, height: 9, borderRadius: 3, backgroundColor: palette.orange },
  split: { width: 72, height: 92, borderRadius: 10, overflow: 'hidden' },
  splitRight: { position: 'absolute', left: 36, top: 0, bottom: 0, width: 36, overflow: 'hidden' },
});

const s = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, textTransform: 'uppercase', color: colors.text, marginTop: 2 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  opt: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.line,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface2,
  },
  optOn: { borderColor: colors.text, borderBottomColor: colors.shadowEdge, backgroundColor: colors.surface },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  label: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  check: {
    position: 'absolute',
    top: -8,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: palette.orange,
    borderWidth: 2,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 10 },
  wipeText: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
  wipeStripe: { width: 64, height: 10, borderRadius: 3, overflow: 'hidden', marginBottom: 14 },
  wipeTitle: { fontFamily: fonts.display, fontSize: 44, lineHeight: 52, letterSpacing: 1 },
  wipeSub: { fontFamily: fonts.semibold, fontSize: 16, marginTop: 4 },
});
