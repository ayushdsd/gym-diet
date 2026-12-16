/**
 * "Golden Hour Pro" design system (v1.3.0)
 *
 * Warm paper ground, ink-black type and outlines, and a sunset (violet, pink, orange, sun)
 * that works like a brand stripe. Numbers and headlines are set in Anton, a heavy condensed
 * face that reads like a scoreboard; everything else is Archivo.
 *
 * Rules:
 * - Orange (colors.primary) is a FILL: the one primary action on a screen, progress, XP.
 *   Orange text uses colors.primaryText, which keeps 4.5:1 on paper.
 * - One card style: white, 2px ink line, 16 radius, a hard 4px ink "shadow" (see `card`). No tilts.
 * - The big hero card is ink (colors.ink) with chalk text (colors.onInk).
 * - Macro colours only ever mean their macro; *Fill versions are for bars and dots.
 * - Never use fontWeight with these fonts: pick the family from `fonts` (Android needs it).
 */
import { Platform, TextStyle, ViewStyle } from 'react-native';
import { getThemePref, resolveDark, ThemePref } from '../utils/themePref';

export const palette = {
  paper: '#F4EEE5',
  paper2: '#FBF7F1',
  paper3: '#EFE7DB',
  white: '#FFFFFF',
  ink: '#0D0B09',
  ink2: '#19140F',
  ink3: '#241D17',
  inkLine: '#352B22',
  mute: '#584C42',
  mute2: '#6E6155',
  line: '#DDD2C3',
  chalk: '#FFF6EC',
  chalk2: '#B6A796',
  orange: '#FF5A1F',
  orangeDeep: '#E84A12',
  orangeText: '#B8400E',
  violet: '#5B3DF5',
  violetOnInk: '#8E78FF',
  sun: '#FFB81C',
  pink: '#FF6FA8',
  amberText: '#8F5A00',
  pinkText: '#9F2A5C',
  green: '#126B37',
  greenFill: '#2FBF71',
  red: '#B91C1C',
  blue: '#1D5FC4',
  ice: '#BFE3FF',
};

/** The sunset stripe, top to bottom */
export const sunset = [palette.violet, palette.pink, palette.orange, palette.sun] as const;

/**
 * Light (R1 "Golden Hour Pro") and dark (R2 "Night Session"). The user picks Light, Dark or
 * Auto (follow the phone) in You > Appearance; it's read once when the app starts, and a
 * change reloads the app (utils/themePref.ts).
 */
export const themePref: ThemePref = getThemePref();
export const isDark = resolveDark(themePref);

const light = {
  background: palette.paper,
  surface: palette.white,
  surface2: '#EDE5DA',
  surface3: '#E6DCCF',
  line: palette.ink,
  shadowEdge: palette.ink,
  hero: palette.ink,
  onHero: palette.chalk,
  onHeroMuted: '#C9BAA9',
  heroTrack: '#2C2520',
  heroInset: '#1C1814',
  text: palette.ink,
  textMuted: palette.mute,
  neutral: '#6E6258',
  primaryText: palette.orangeText,
  violet: palette.violet,
  violetText: '#4B2FE0',
  onViolet: palette.white,
  violetSoft: '#E4DEFF',
  track: '#E6DCCF',
  sheet: palette.paper,
  field: palette.white,
  divider: '#E6DCCF',
  nav: palette.white,
  scrim: 'rgba(13,11,9,0.55)',
};

const dark: typeof light = {
  background: '#0D0A08',
  surface: '#231C16',
  surface2: '#2E251E',
  surface3: '#3A2F26',
  line: '#3A2F26',
  // Visible against the near-black ground: with #000 the 6px hard-shadow edge vanished and cards looked cut off
  shadowEdge: '#4A3B2E',
  hero: '#19140F',
  onHero: palette.chalk,
  onHeroMuted: '#C2B2A2',
  heroTrack: '#3A2F26',
  heroInset: '#231C16',
  text: palette.chalk,
  textMuted: '#C2B2A2',
  neutral: '#A89888',
  primaryText: '#FF8A57',
  violet: '#8C77FF',
  violetText: '#A898FF',
  onViolet: palette.ink,
  violetSoft: '#2E2650',
  track: '#3A2F26',
  sheet: '#19140F',
  field: '#231C16',
  divider: '#3A2F26',
  nav: '#19140F',
  scrim: 'rgba(0,0,0,0.6)',
};

const m = isDark ? dark : light;

export const colors = {
  ...m,
  // Surfaces
  background: m.background,
  surface: m.surface,
  surfaceRaised: isDark ? m.surface2 : palette.paper2,
  surfaceHigh: isDark ? m.surface3 : palette.paper3,
  cardBackground: m.surface,
  cardTint: isDark ? m.surface2 : palette.paper2,

  // Fixed ink: outlines and text on orange / sun fills (the same in both themes)
  ink: palette.ink,
  inkRaised: palette.ink2,
  inkHigh: palette.ink3,
  inkLine: palette.inkLine,
  onInk: palette.chalk,
  onInkMuted: palette.chalk2,

  // Brand
  primary: palette.orange,
  primaryPressed: palette.orangeDeep,
  primaryText: m.primaryText,
  onPrimary: palette.ink,
  primarySoft: 'rgba(255,90,31,0.12)',
  primaryLine: palette.orange,
  primaryGradientStart: palette.sun,
  primaryGradientEnd: palette.orange,
  accent: m.violet,
  sun: palette.sun,
  pink: palette.pink,
  ice: palette.ice,

  // Status (text-safe on paper and white)
  success: isDark ? '#6FD99B' : palette.green,
  successFill: palette.greenFill,
  successSoft: 'rgba(47,191,113,0.16)',
  warning: isDark ? palette.sun : palette.amberText,
  warningSoft: 'rgba(255,184,28,0.22)',
  error: isDark ? '#FF8A80' : palette.red,
  errorSoft: isDark ? 'rgba(255,138,128,0.14)' : 'rgba(185,28,28,0.10)',

  // Text
  textPrimary: m.text,
  textSecondary: m.textMuted,
  textTertiary: isDark ? '#A89888' : palette.mute2,
  textInverse: isDark ? palette.ink : palette.chalk,

  // Macros: text-safe tones, plus bright fills for bars and dots
  protein: m.violetText,
  carbs: isDark ? palette.sun : palette.amberText,
  fats: isDark ? palette.pink : palette.pinkText,
  calories: m.primaryText,
  proteinFill: m.violet,
  carbsFill: palette.sun,
  fatsFill: palette.pink,
  caloriesFill: palette.orange,

  // Gamification
  xp: palette.orange,
  level: palette.sun,
  streak: palette.orange,
  freeze: isDark ? '#8EC5FF' : palette.blue,

  // UI elements
  border: isDark ? m.line : palette.line,
  borderStrong: m.line,
  inactive: isDark ? '#A89888' : palette.mute2,
  trackOnInk: '#2E261F',
};

export const macroColors = {
  protein: colors.proteinFill,
  carbs: colors.carbsFill,
  fats: colors.fatsFill,
  calories: colors.caloriesFill,
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

/** Screen gutter */
export const gutter = 20;

export const borderRadius = {
  xs: 6,
  sm: 10,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export const fonts = {
  regular: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  heavy: 'Archivo_800ExtraBold',
  /** Anton: headlines and numbers. Use in UPPERCASE for words. */
  display: 'Anton_400Regular',
  /** Small bold labels (overlines, chips) */
  displaySemi: 'Archivo_800ExtraBold',
  displayMedium: 'Archivo_700Bold',
};

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  huge: 32,
};

/** Kept for older call sites; prefer `fonts` + `type`. */
export const fontWeight = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

const t = (fontFamily: string, size: number, lineHeight: number, letterSpacing = 0): TextStyle => ({
  fontFamily,
  fontSize: size,
  lineHeight,
  letterSpacing,
});

/** Type scale. Anton needs generous line heights on Android or its tops clip. */
export const type = {
  hero: { ...t(fonts.display, 64, 74, 0), fontVariant: ['tabular-nums'] } as TextStyle,
  display: { ...t(fonts.display, 42, 50, 0), fontVariant: ['tabular-nums'] } as TextStyle,
  title1: { ...t(fonts.display, 34, 42, 0.2), textTransform: 'uppercase' } as TextStyle,
  title2: { ...t(fonts.display, 26, 33, 0.2), textTransform: 'uppercase' } as TextStyle,
  title3: t(fonts.heavy, 19, 25, 0),
  headline: t(fonts.bold, 17, 22),
  body: t(fonts.regular, 16, 23),
  bodyMedium: t(fonts.medium, 16, 23),
  callout: t(fonts.medium, 15, 21),
  subhead: t(fonts.regular, 14, 20),
  footnote: t(fonts.semibold, 13, 18),
  caption: t(fonts.medium, 12, 16, 0.1),
  overline: t(fonts.heavy, 12, 16, 1.6),
  stat: { ...t(fonts.display, 26, 32, 0.2), fontVariant: ['tabular-nums'] } as TextStyle,
  statSmall: { ...t(fonts.display, 19, 24, 0.2), fontVariant: ['tabular-nums'] } as TextStyle,
  button: { ...t(fonts.display, 18, 24, 0.8), textTransform: 'uppercase' } as TextStyle,
};

/**
 * The one card edge: 2px ink line with a thicker bottom edge, which reads as a hard
 * 4px drop shadow and renders the same on Android, iOS and web.
 */
export const card: ViewStyle = {
  backgroundColor: colors.surface,
  borderRadius: 16,
  borderWidth: 2,
  borderBottomWidth: 5,
  borderColor: colors.line,
  borderBottomColor: colors.shadowEdge,
};

/** Kept for older call sites; the hard edge in `card` replaces soft shadows. */
export const shadow = {
  card: {} as object,
  glow: Platform.select({
    ios: { shadowColor: palette.orange, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12 },
    android: { elevation: 6 },
    default: { shadowColor: palette.orange, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12 },
  }) as object,
};

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
  spring: { damping: 26, stiffness: 380, mass: 0.8 },
  springSoft: { damping: 20, stiffness: 160, mass: 1 },
};

/** Minimum touch target (Android 48dp) */
export const hitTarget = 48;
