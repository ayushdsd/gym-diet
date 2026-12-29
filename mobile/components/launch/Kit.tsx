/**
 * Launch design kit: the pieces every launch screen is built from, matching the mockups
 * (R1 Golden Hour Pro evolved, with the R2 dark theme).
 *
 * - One card style: 2px line, 16 radius, a hard 4px edge underneath (borderBottom).
 * - Hero cards are ink (dark: #19140F) with the sunset stripe on top.
 * - Anton for numbers and titles (uppercase), Archivo for everything else.
 * - Every control is at least 48dp and carries an accessibility label.
 */
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, fonts, palette, sunset } from '../../constants/theme';
import { ScaleTouchable } from '../ScaleTouchable';
import { haptics } from '../../utils/haptics';
import { Ic, IcName } from './Ic';

export const INK = palette.ink;
export const SUN = palette.sun;
export const ORG = palette.orange;
export const STRIPES = [palette.violet, palette.pink, palette.orange, palette.sun];

export function Overline({ children, color = colors.textMuted, size = 13, style }: { children: React.ReactNode; color?: string; size?: number; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[{ fontFamily: fonts.bold, fontSize: size, lineHeight: Math.round(size * 1.25), letterSpacing: size * 0.12, textTransform: 'uppercase', color }, style]}>
      {children}
    </Text>
  );
}

export function Stripes({ h = 4 }: { h?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {STRIPES.map((c) => (
        <View key={c} style={{ height: h, backgroundColor: c }} />
      ))}
    </View>
  );
}

/** Horizontal sunset (orange -> sun -> pink) */
export function SunsetBar({ h = 8, style }: { h?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: h, borderRadius: h / 2, overflow: 'hidden', flexDirection: 'row' }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ flex: 1.1, backgroundColor: palette.orange }} />
      <View style={{ flex: 1, backgroundColor: '#FF8A1E' }} />
      <View style={{ flex: 1, backgroundColor: palette.sun }} />
      <View style={{ flex: 0.9, backgroundColor: '#FF9566' }} />
      <View style={{ flex: 1, backgroundColor: palette.pink }} />
    </View>
  );
}

export function Card({ children, style, pad = 16, bg }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number; bg?: string }) {
  return <View style={[s.card, { padding: pad }, bg ? { backgroundColor: bg } : null, style]}>{children}</View>;
}

export function Hero({ children, style, pad = 18, stripe = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number; stripe?: boolean }) {
  return (
    <View style={[s.hero, style]}>
      {stripe ? <Stripes h={4} /> : null}
      <View style={{ padding: pad }}>{children}</View>
    </View>
  );
}

type BtnKind = 'primary' | 'outline' | 'ink' | 'ghost';

export function Btn({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  height = 56,
  style,
  textSize = 20,
  testID,
  accessibilityLabel,
  accessibilityHint,
}: {
  title: string;
  onPress?: () => void;
  kind?: BtnKind;
  icon?: IcName;
  loading?: boolean;
  disabled?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
  textSize?: number;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const v = {
    primary: { bg: colors.primary, fg: INK, bd: INK, edge: colors.shadowEdge, ew: 4 },
    outline: { bg: colors.surface, fg: colors.text, bd: colors.line, edge: colors.shadowEdge, ew: 3 },
    ink: { bg: colors.text, fg: colors.background, bd: colors.text, edge: colors.text, ew: 2 },
    ghost: { bg: 'transparent', fg: colors.text, bd: 'transparent', edge: 'transparent', ew: 0 },
  }[kind];
  const off = disabled && !loading;
  const ghost = kind === 'ghost';
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptics.light();
        onPress?.();
      }}
      style={[
        s.btn,
        {
          height,
          backgroundColor: off ? colors.surface3 : v.bg,
          borderColor: off ? colors.surface3 : v.bd,
          borderBottomColor: off ? colors.surface3 : v.edge,
          borderWidth: ghost ? 0 : 2,
          borderBottomWidth: ghost ? 0 : 2 + v.ew,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon ? <Ic name={icon} color={off ? colors.textMuted : v.fg} size={20} sw={2.4} /> : null}
      <Text style={[s.btnText, { fontSize: textSize, color: off ? colors.textMuted : v.fg }]} numberOfLines={1}>
        {title}
      </Text>
    </ScaleTouchable>
  );
}

/** Underlined text action (e.g. "I train at home", "Not now") */
export function LinkBtn({ title, onPress, color = colors.text, testID }: { title: string; onPress?: () => void; color?: string; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={s.link} hitSlop={4}>
      <Text style={[s.linkText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  icon,
  onPress,
  height = 48,
  style,
  testID,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  icon?: IcName;
  onPress?: () => void;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const bg = selected ? colors.text : colors.surface;
  const fg = selected ? colors.background : colors.text;
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        haptics.selection?.();
        onPress?.();
      }}
      style={[s.chip, { height, borderRadius: height / 2, backgroundColor: bg, borderColor: selected ? colors.text : colors.line }, style]}
    >
      {icon ? <Ic name={icon} color={fg} size={18} sw={2.4} /> : null}
      <Text style={[s.chipText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </ScaleTouchable>
  );
}

export function IconBtn({
  name,
  label,
  onPress,
  size = 48,
  bg = colors.surface,
  fg = colors.text,
  border = true,
  radius = 14,
  style,
  testID,
  disabled,
}: {
  name: IcName;
  label: string;
  onPress?: () => void;
  size?: number;
  bg?: string;
  fg?: string;
  border?: boolean;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  disabled?: boolean;
}) {
  return (
    <ScaleTouchable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        { width: size, height: size, borderRadius: radius, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        border ? { borderWidth: 2, borderColor: colors.line } : null,
        disabled ? { opacity: 0.4 } : null,
        style,
      ]}
    >
      <Ic name={name} color={fg} size={22} sw={2.4} />
    </ScaleTouchable>
  );
}

/** The design's switch: 52x32, ink track when on with a sun knob. */
export function Switch({ value, onChange, label, testID, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; testID?: string; disabled?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        haptics.selection?.();
        onChange(!value);
      }}
      hitSlop={8}
      style={[s.switch, { backgroundColor: value ? colors.text : colors.surface2, opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={[s.knob, value ? { right: 3, backgroundColor: SUN } : { left: 3, backgroundColor: colors.textMuted }]} />
    </Pressable>
  );
}

export function Stepper({
  value,
  onMinus,
  onPlus,
  what,
  testID,
}: {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  what: string;
  testID?: string;
}) {
  return (
    <View style={s.stepper} testID={testID}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Less ${what}`} onPress={onMinus} style={s.stepBtn}>
        <Ic name="minus" color={colors.text} size={20} sw={2.6} />
      </Pressable>
      <Text style={s.stepVal} accessibilityLabel={`${what}: ${value}`}>
        {value}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`More ${what}`} onPress={onPlus} style={s.stepBtn}>
        <Ic name="plus" color={colors.text} size={20} sw={2.6} />
      </Pressable>
    </View>
  );
}

let ringId = 0;
/** 270-degree ring with the sunset gradient, opening at the bottom. */
export function Ring({ pct, size, sw, track, children }: { pct: number; size: number; sw: number; track: string; children?: React.ReactNode }) {
  const id = React.useMemo(() => `ring${ringId++}`, []);
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const arc = 0.75 * c;
  const fill = (arc * Math.max(0, Math.min(100, pct))) / 100;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: [{ rotate: '135deg' }] }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FF6FA8" />
            <Stop offset="0.45" stopColor="#FFB81C" />
            <Stop offset="1" stopColor="#FF5A1F" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${arc} ${c}`} />
        {fill > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${fill} ${c}`} />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

export function Bar({ pct, color, track, h = 10, style }: { pct: number; color: string; track: string; h?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: h, borderRadius: h / 2, backgroundColor: track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', borderRadius: h / 2, backgroundColor: color }} />
    </View>
  );
}

export function ScreenHead({ over, title, right, size = 38 }: { over: string; title: string; right?: React.ReactNode; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Overline>{over}</Overline>
        <Text accessibilityRole="header" style={[s.h1, { fontSize: size, lineHeight: Math.round(size * 1.12) }]}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function Avatar({ initials, bg, fg, size = 40, border }: { initials: string; bg: string; fg: string; size?: number; border?: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: border ? 2 : 0, borderColor: border }}
    >
      <Text style={{ fontFamily: fonts.bold, fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.46), color: fg, includeFontPadding: false, textAlignVertical: 'center' }}>{initials}</Text>
    </View>
  );
}

/** Small sun / violet pill (e.g. "+26 g protein", "+10 XP") */
export function Pill({ label, bg, fg, icon }: { label: string; bg: string; fg: string; icon?: IcName }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      {icon ? <Ic name={icon} color={fg} size={16} sw={2.4} /> : null}
      <Text style={[s.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** The orange LOGGED stamp (static; Power.LoggedStamp is the animated one) */
export function Stamp({ size = 30, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.stamp, style]} accessibilityLabel="Logged">
      <Ic name="check" color={INK} size={size * 0.85} sw={3.2} />
      <Text style={[s.stampText, { fontSize: size, lineHeight: Math.round(size * 1.25) }]}>LOGGED</Text>
    </View>
  );
}

export const t = StyleSheet.create({
  anton: { fontFamily: fonts.display, color: colors.text },
  body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.text },
  bodyMuted: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  strong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
});

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
  },
  hero: {
    backgroundColor: colors.hero,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
  },
  btn: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  btnText: { fontFamily: fonts.display, letterSpacing: 0.8, textTransform: 'uppercase', lineHeight: 26 },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { fontFamily: fonts.bold, fontSize: 16, textDecorationLine: 'underline' },
  chip: { paddingHorizontal: 16, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipText: { fontFamily: fonts.semibold, fontSize: 16 },
  switch: { width: 52, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.line, justifyContent: 'center' },
  knob: { position: 'absolute', top: 3, width: 22, height: 22, borderRadius: 11 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  stepBtn: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepVal: { minWidth: 28, textAlign: 'center', fontFamily: fonts.display, fontSize: 22, color: colors.text },
  h1: { marginTop: 6, fontFamily: fonts.display, textTransform: 'uppercase', color: colors.text },
  pill: { height: 34, paddingHorizontal: 12, borderRadius: 17, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillText: { fontFamily: fonts.bold, fontSize: 15 },
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: palette.orange,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: palette.ink,
    borderRadius: 10,
  },
  stampText: { fontFamily: fonts.display, letterSpacing: 1.8, color: palette.ink },
});
