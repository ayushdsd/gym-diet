/**
 * Front and back body with the worked muscles coloured: orange = works most, sun = helps.
 * Pass `onPick` to make muscles tappable (the Coach tab's "Find by muscle").
 */
import React, { memo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { colors, fonts, isDark, palette } from '../../constants/theme';
import { BACK, BodyPart, FRONT, OUTLINE_BACK, OUTLINE_FRONT } from './bodyPaths';

const SKIN = new Set(['head', 'hands', 'feet', 'ankles', 'knees', 'neck']);
const NOT_MUSCLE = new Set([...SKIN, 'hair']);

type Side = 'front' | 'back';

function fillFor(slug: string, side: Side, primary: Set<string>, secondary: Set<string>, selected?: string | null) {
  if (slug === 'hair') return isDark ? '#3A2F26' : palette.ink;
  if (SKIN.has(slug)) return isDark ? '#2E251E' : '#E9DFD2';
  if (selected && slug === selected) return palette.orange;
  if (primary.has(`${slug}:${side}`)) return palette.orange;
  if (secondary.has(`${slug}:${side}`)) return palette.sun;
  return isDark ? '#231C16' : palette.paper2;
}

function Figure({
  side,
  parts,
  outline,
  primary,
  secondary,
  selected,
  onPick,
  height,
}: {
  side: Side;
  parts: BodyPart[];
  outline: string;
  primary: Set<string>;
  secondary: Set<string>;
  selected?: string | null;
  onPick?: (slug: string) => void;
  height: number;
}) {
  const stroke = isDark ? '#C2B2A2' : palette.ink;
  // The art is drawn on a 724 x 1448 canvas; crop the empty space around the figure.
  const vb = side === 'front' ? '40 40 644 1380' : '764 40 644 1380';
  const width = Math.round((height * 644) / 1380);
  const web = Platform.OS === 'web';
  return (
    <Svg width={width} height={height} viewBox={vb} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={outline} fill={isDark ? '#19140F' : palette.white} stroke={stroke} strokeWidth={9} strokeLinejoin="round" />
      {parts.map((p) => {
        const fill = fillFor(p.slug, side, primary, secondary, selected);
        const tap = onPick && !NOT_MUSCLE.has(p.slug) ? () => onPick(p.slug) : undefined;
        return (
          <G key={p.slug} {...(tap ? (web ? { onClick: tap } : { onPress: tap }) : {})}>
            {p.paths.map((d, i) => (
              <Path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={3.2} strokeLinejoin="round" />
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export const MuscleMap = memo(function MuscleMap({
  primary = [],
  secondary = [],
  selected,
  onPick,
  height = 220,
  labels = true,
}: {
  primary?: string[];
  secondary?: string[];
  selected?: string | null;
  onPick?: (slug: string) => void;
  height?: number;
  labels?: boolean;
}) {
  const p = new Set(primary);
  const s2 = new Set(secondary);
  return (
    <View style={st.row}>
      <View style={st.col}>
        <Figure side="front" parts={FRONT} outline={OUTLINE_FRONT} primary={p} secondary={s2} selected={selected} onPick={onPick} height={height} />
        {labels ? <Text style={st.cap}>FRONT</Text> : null}
      </View>
      <View style={st.col}>
        <Figure side="back" parts={BACK} outline={OUTLINE_BACK} primary={p} secondary={s2} selected={selected} onPick={onPick} height={height} />
        {labels ? <Text style={st.cap}>BACK</Text> : null}
      </View>
    </View>
  );
});

const st = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  col: { alignItems: 'center' },
  cap: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, letterSpacing: 1, color: colors.textMuted, marginTop: 4 },
});
