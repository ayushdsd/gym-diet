/**
 * "Chalk & Saffron" design system (v1.2.0)
 *
 * A dark, warm gym-floor world: an ink-black ground like rubber flooring, chalk-white type,
 * and saffron as the single energy colour. Numbers speak in a condensed athletic face
 * (Barlow Condensed, like a scoreboard); everything else reads in Barlow.
 *
 * Rules:
 * - Saffron (colors.primary) is for the one primary action on a screen, progress and XP.
 * - Macro colours only ever mean their macro.
 * - Never use fontWeight with these fonts: pick the family from `fonts` (Android needs it).
 */
import { Platform, TextStyle } from 'react-native';

export const palette = {
  ink: '#0E0D0C',
  ink2: '#161513',
  ink3: '#1F1D1A',
  ink4: '#292622',
  line: '#34302B',
  lineStrong: '#4A453E',
  chalk: '#F6F2EA',
  chalk2: '#BDB6AA',
  chalk3: '#958E83',
  saffron: '#FF9F1C',
  saffronDeep: '#E5860A',
  saffronInk: '#1C1204',
  mint: '#7BE495',
  sky: '#74B9FF',
  coral: '#FF8066',
  flame: '#FF6B3D',
  gold: '#FFD166',
  red: '#FF6B6B',
  green: '#5FD991',
  amber: '#FFC14D',
};

export const colors = {
  // Surfaces
  background: palette.ink,
  surface: palette.ink2,
  surfaceRaised: palette.ink3,
  surfaceHigh: palette.ink4,
  cardBackground: palette.ink2,
  cardTint: palette.ink3,
  scrim: 'rgba(6,5,4,0.78)',

  // Brand
  primary: palette.saffron,
  primaryPressed: palette.saffronDeep,
  onPrimary: palette.saffronInk,
  primarySoft: 'rgba(255,159,28,0.14)',
  primaryLine: 'rgba(255,159,28,0.38)',
  primaryGradientStart: '#FFB347',
  primaryGradientEnd: palette.saffron,

  // Status
  success: palette.green,
  successSoft: 'rgba(95,217,145,0.14)',
  warning: palette.amber,
  warningSoft: 'rgba(255,193,77,0.14)',
  error: palette.red,
  errorSoft: 'rgba(255,107,107,0.14)',

  // Text
  textPrimary: palette.chalk,
  textSecondary: palette.chalk2,
  textTertiary: palette.chalk3,
  textInverse: palette.saffronInk,

  // Macros
  protein: palette.mint,
  carbs: palette.sky,
  fats: palette.coral,
  calories: palette.saffron,

  // Gamification
  xp: palette.saffron,
  level: palette.gold,
  streak: palette.flame,
  freeze: palette.sky,

  // UI elements
  border: palette.line,
  borderStrong: palette.lineStrong,
  divider: '#24211E',
  inactive: palette.chalk3,
  track: '#2A2724',
};

export const macroColors = {
  protein: colors.protein,
  carbs: colors.carbs,
  fats: colors.fats,
  calories: colors.calories,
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
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
};

export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export const fonts = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semibold: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  displayMedium: 'BarlowCondensed_500Medium',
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

/** Type scale. Display styles are condensed; numbers use tabular figures. */
export const type = {
  hero: { ...t(fonts.display, 56, 58, -0.5), fontVariant: ['tabular-nums'] } as TextStyle,
  display: { ...t(fonts.display, 40, 44, -0.3), fontVariant: ['tabular-nums'] } as TextStyle,
  title1: t(fonts.display, 32, 36, -0.2),
  title2: t(fonts.display, 26, 30, 0),
  title3: t(fonts.displaySemi, 21, 26, 0.1),
  headline: t(fonts.semibold, 17, 22),
  body: t(fonts.regular, 16, 23),
  bodyMedium: t(fonts.medium, 16, 23),
  callout: t(fonts.medium, 15, 21),
  subhead: t(fonts.regular, 14, 20),
  footnote: t(fonts.medium, 13, 18),
  caption: t(fonts.medium, 12, 16, 0.2),
  overline: t(fonts.displaySemi, 13, 16, 1.4),
  stat: { ...t(fonts.display, 24, 28, 0), fontVariant: ['tabular-nums'] } as TextStyle,
  statSmall: { ...t(fonts.displaySemi, 18, 22, 0), fontVariant: ['tabular-nums'] } as TextStyle,
  button: t(fonts.bold, 16, 20, 0.2),
};

export const shadow = {
  card: Platform.select({
    ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16 },
    android: { elevation: 4 },
    default: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16 },
  }) as object,
  glow: Platform.select({
    ios: { shadowColor: palette.saffron, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 18 },
    android: { elevation: 8 },
    default: { shadowColor: palette.saffron, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 18 },
  }) as object,
};

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
  spring: { damping: 18, stiffness: 240, mass: 0.8 },
  springSoft: { damping: 20, stiffness: 160, mass: 1 },
};

/** Minimum touch target (Android 48dp) */
export const hitTarget = 48;
