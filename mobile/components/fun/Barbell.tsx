/**
 * A loaded Olympic barbell, front view, drawn to real proportions (2.2 m bar, 450 mm
 * bumpers, 28 mm shaft, 50 mm sleeves) so it reads as the real thing at small sizes.
 *
 * Load per side: 25 kg red, 20 kg blue, 15 kg yellow, then the clamp: 140 kg in all.
 * The bar is drawn in two halves so the ends can "whip" (bend) as it's lifted.
 */
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, G, Line, LinearGradient, Rect, Stop } from 'react-native-svg';

const BAR_MM = 2200;
const PLATE_D = 450;
// distance from the centre, in mm
const SHAFT_END = 655; // inner collar starts
const INNER_COLLAR = 30;
const T = 1.35; // plate and clamp thickness, a touch thicker than life so they read on a phone
const PLATES = [
  { w: 52 * T, d: PLATE_D, c: '#D9263A', hi: '#F0606F', lo: '#93101F' }, // 25 kg
  { w: 44 * T, d: PLATE_D, c: '#1D5FC4', hi: '#5C8FE0', lo: '#103A7C' }, // 20 kg
  { w: 36 * T, d: PLATE_D, c: '#FFB81C', hi: '#FFD36E', lo: '#B57F00' }, // 15 kg
];
const CLAMP = { w: 32 * T, d: 86 };

let gid = 0;

/** One half of the bar, drawn as the LEFT half (centre on the right edge). */
function Half({ w, h, id }: { w: number; h: number; id: string }) {
  const s = (w * 2) / BAR_MM; // px per mm
  const cy = h / 2;
  const x = (mm: number) => w - mm * s; // distance from centre -> x
  const shaftR = Math.max(2.4, 14 * s);
  const sleeveR = Math.max(3.4, 25 * s);
  const collarR = Math.max(5, 34 * s);
  let at = SHAFT_END + INNER_COLLAR;
  const plates = PLATES.map((p) => {
    const r = { ...p, from: at, to: at + p.w };
    at += p.w;
    return r;
  });
  const clampFrom = at;
  const clampTo = at + CLAMP.w;

  // knurling: short diagonal hatches on the grip sections and a centre band
  const hatches: number[] = [];
  for (let mm = 6; mm < 60; mm += 9) hatches.push(mm);
  for (let mm = 210; mm < 610; mm += 9) hatches.push(mm);

  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <Defs>
        <LinearGradient id={`${id}st`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F2EFEA" />
          <Stop offset="0.45" stopColor="#B9B3AA" />
          <Stop offset="1" stopColor="#6B655D" />
        </LinearGradient>
        <LinearGradient id={`${id}dk`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5A544D" />
          <Stop offset="0.5" stopColor="#2C2823" />
          <Stop offset="1" stopColor="#151210" />
        </LinearGradient>
      </Defs>
      {/* shaft */}
      <Rect x={x(SHAFT_END)} y={cy - shaftR} width={SHAFT_END * s} height={shaftR * 2} fill={`url(#${id}st)`} />
      <G opacity={0.45}>
        {hatches.map((mm) => (
          <Line key={mm} x1={x(mm)} y1={cy - shaftR + 0.6} x2={x(mm + 5)} y2={cy + shaftR - 0.6} stroke="#4A453F" strokeWidth={0.7} />
        ))}
      </G>
      {/* sleeve, out to the end of the bar, with an end cap */}
      <Rect x={x(BAR_MM / 2)} y={cy - sleeveR} width={(BAR_MM / 2 - SHAFT_END) * s} height={sleeveR * 2} rx={1} fill={`url(#${id}st)`} />
      <Rect x={x(BAR_MM / 2)} y={cy - sleeveR} width={Math.max(1.2, 6 * s)} height={sleeveR * 2} fill="#7E786F" />
      {/* inner collar */}
      <Rect x={x(SHAFT_END + INNER_COLLAR)} y={cy - collarR} width={INNER_COLLAR * s} height={collarR * 2} rx={1.2} fill={`url(#${id}st)`} />
      {/* bumper plates, seen edge-on, with a lit and a shaded side and the steel hub */}
      {plates.map((p) => {
        const px = x(p.to);
        const pw = p.w * s;
        const ph = p.d * s;
        return (
          <G key={p.from}>
            <Rect x={px} y={cy - ph / 2} width={pw} height={ph} rx={Math.min(3, pw / 2.6)} fill={p.c} />
            <Rect x={px + pw - Math.max(1, pw * 0.22)} y={cy - ph / 2 + 1.5} width={Math.max(1, pw * 0.22)} height={ph - 3} rx={1} fill={p.hi} opacity={0.9} />
            <Rect x={px} y={cy - ph / 2 + 1.5} width={Math.max(1, pw * 0.2)} height={ph - 3} rx={1} fill={p.lo} opacity={0.8} />
            <Rect x={px} y={cy - sleeveR * 1.5} width={pw} height={sleeveR * 3} fill="#000" opacity={0.12} />
          </G>
        );
      })}
      {/* spring clamp */}
      <Rect x={x(clampTo)} y={cy - (CLAMP.d * s) / 2} width={CLAMP.w * s} height={CLAMP.d * s} rx={1.5} fill={`url(#${id}dk)`} />
      <Rect x={x(clampTo) + 1} y={cy - (CLAMP.d * s) / 2 - 3} width={Math.max(2, CLAMP.w * s - 2)} height={3.5} rx={1.5} fill="#E9E4DC" />
    </Svg>
  );
}

export function Barbell({
  width,
  leftStyle,
  rightStyle,
  style,
}: {
  width: number;
  /** animated styles for each half (whip) */
  leftStyle?: any;
  rightStyle?: any;
  style?: StyleProp<ViewStyle>;
}) {
  const id = React.useMemo(() => `bb${gid++}`, []);
  const half = Math.round(width / 2);
  const h = Math.ceil((PLATE_D * width) / BAR_MM) + 8;
  return (
    <View style={[{ width: half * 2, height: h, flexDirection: 'row' }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ width: half, height: h, transformOrigin: 'right center' } as any, leftStyle]}>
        <Half w={half} h={h} id={`${id}l`} />
      </Animated.View>
      <Animated.View style={[{ width: half, height: h, transformOrigin: 'left center' } as any, rightStyle]}>
        <View style={{ transform: [{ scaleX: -1 }] }}>
          <Half w={half} h={h} id={`${id}r`} />
        </View>
      </Animated.View>
    </View>
  );
}

export function barbellHeight(width: number) {
  return Math.ceil((PLATE_D * width) / BAR_MM) + 8;
}
