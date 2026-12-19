/**
 * 9:16 story cards (360 x 640 dp, captured at 1080 x 1920 px).
 * Cards never show weight or calories eaten.
 */
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, palette } from '../../constants/theme';
import type { Badge } from '../../services/api';
import { BadgeCard, rarityOf } from '../launch/BadgeCard';
import { Stripes } from '../launch/Kit';
import { SpotterWordmark } from '../brand/Spotter';

export const APP_NAME = 'Spotter';
export const CARD_W = 360;
export const CARD_H = 640;

export type ShareKind = 'photo' | 'recap' | 'badge' | 'level' | 'streak';

export type ShareData = {
  name: string; // "Ayush"
  gym: string | null;
  week: { start: string; end: string; days: boolean[]; proteinDays: number; loggedDays: number } | null;
  rank: number | null;
  streak: number;
  bands: number;
  badge: Badge | null;
  level: number;
  xp: number;
};

const INK = palette.ink;
const CHALK = palette.chalk;
const MUTE = '#C9BAA9';

function Brand({ fg, stripe = true }: { fg: string; stripe?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {stripe ? (
        <View style={{ width: 28, borderRadius: 3, overflow: 'hidden' }}>
          <Stripes h={4} />
        </View>
      ) : null}
      <SpotterWordmark height={22} color={fg} />
    </View>
  );
}

function who(d: ShareData) {
  return [d.name, d.gym].filter(Boolean).join(' · ').toUpperCase();
}

function weekLabel(w: NonNullable<ShareData['week']>) {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const [, m1, d1] = w.start.split('-').map(Number);
  const [, m2, d2] = w.end.split('-').map(Number);
  return m1 === m2 ? `${d1} TO ${d2} ${months[m2 - 1]}` : `${d1} ${months[m1 - 1]} TO ${d2} ${months[m2 - 1]}`;
}

/** Stand-in for a gym photo when the member hasn't picked one */
function PhotoBg({ uri }: { uri: string | null }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <LinearGradient colors={['#E0873A', '#7A3B1A', '#2A1710', '#120B08']} locations={[0, 0.3, 0.6, 1]} start={{ x: 0.7, y: 0 }} end={{ x: 0.3, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <LinearGradient
        colors={['rgba(13,11,9,0.25)', 'rgba(13,11,9,0.1)', 'rgba(13,11,9,0.85)', INK]}
        locations={[0, 0.35, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

function Recap({ d, photo, photoUri }: { d: ShareData; photo: boolean; photoUri: string | null }) {
  const w = d.week;
  const days = w?.days ?? [false, false, false, false, false, false, false];
  const stats: [string, string][] = [
    [d.rank ? `#${d.rank}` : '–', d.gym || 'Gym board'],
    [String(d.streak), 'Day streak'],
    [`${w?.loggedDays ?? 0}/7`, 'Days logged'],
  ];
  return (
    <View style={[s.card, { backgroundColor: INK }]}>
      {photo ? <PhotoBg uri={photoUri} /> : <Stripes h={8} />}
      <View style={s.pad}>
        <Brand fg={CHALK} stripe={!photo} />
        <Text style={[s.who, { color: MUTE, marginTop: 14 }]} numberOfLines={1}>
          {who(d)}
        </Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.over, { color: palette.sun }]}>{w ? `MY WEEK · ${weekLabel(w)}` : 'MY WEEK'}</Text>
        <Text style={[s.huge, { color: CHALK, marginTop: 10 }]} numberOfLines={1} adjustsFontSizeToFit>
          {w?.proteinDays ?? 0} {(w?.proteinDays ?? 0) === 1 ? 'DAY' : 'DAYS'}
        </Text>
        <Text style={[s.sub44, { color: palette.sun }]}>ON PROTEIN</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 20 }}>
          {days.map((hit, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <View style={[s.dayBox, hit ? { backgroundColor: palette.orange, borderColor: palette.orange } : { borderColor: '#6E6258' }]} />
              <Text style={s.dayL}>{'MTWTFSS'[i]}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
          {stats.map(([a, b]) => (
            <View key={b} style={s.stat}>
              <Text style={s.statBig}>{a}</Text>
              <Text style={s.statSub} numberOfLines={2}>
                {b}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function BadgeShare({ d }: { d: ShareData }) {
  const b = d.badge;
  return (
    <View style={[s.card, { backgroundColor: palette.paper }]}>
      <View style={s.pad}>
        <Brand fg={INK} />
        <Text style={[s.over, { color: palette.orangeText, marginTop: 40, textAlign: 'center' }]}>BADGE UNLOCKED</Text>
        <View style={{ marginTop: 18, marginHorizontal: 30 }}>{b ? <BadgeCard b={b} big /> : null}</View>
        <View style={{ flex: 1 }} />
        <Text style={[s.who30, { color: INK, textAlign: 'center' }]}>{who(d)}</Text>
      </View>
    </View>
  );
}

function Level({ d }: { d: ShareData }) {
  return (
    <View style={[s.card, { backgroundColor: palette.orange }]}>
      <View style={s.pad}>
        <Brand fg={INK} />
        <View style={{ flex: 1 }} />
        <Text style={[s.over, { color: INK }]}>LEVEL UP</Text>
        <Text style={[s.level, { color: INK }]} numberOfLines={1} adjustsFontSizeToFit>
          LV {d.level}
        </Text>
        <View style={{ height: 14, borderRadius: 4, backgroundColor: INK, marginTop: 18 }} />
        <Text style={[s.body18, { color: INK }]}>{d.xp.toLocaleString('en-IN')} XP from logging meals and hitting protein, one day at a time.</Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.who24, { color: INK }]}>{who(d)}</Text>
      </View>
    </View>
  );
}

const BAND_COLORS = [palette.pink, palette.orange, palette.violet, CHALK];

function Streak({ d }: { d: ShareData }) {
  const full = Math.min(4, d.bands);
  const bandsText = full === 1 ? 'One band' : `${['', 'One', 'Two', 'Three', 'Four'][full]} bands`;
  const line = full > 0 ? `Logged every day for ${d.streak} days. ${bandsText} earned.` : `Logged every day for ${d.streak} day${d.streak === 1 ? '' : 's'}. First band at 7.`;
  return (
    <View style={[s.card, { backgroundColor: palette.sun }]}>
      <View style={s.pad}>
        <Brand fg={INK} />
        <View style={{ flex: 1 }} />
        <Text style={[s.streakNum, { color: INK }]} numberOfLines={1} adjustsFontSizeToFit>
          {d.streak}
        </Text>
        <Text style={[s.sub48, { color: INK }]}>DAY STREAK</Text>
        <View style={{ gap: 8, marginTop: 22 }}>
          {Array.from({ length: Math.max(1, full) }, (_, i) => (
            <View key={i} style={s.band}>
              {Array.from({ length: 7 }, (_, j) => {
                const lit = i < full || j < d.streak % 7;
                return <View key={j} style={{ flex: 1, borderRadius: 4, backgroundColor: lit ? BAND_COLORS[i % 4] : '#3A3128' }} />;
              })}
            </View>
          ))}
        </View>
        <Text style={[s.body17, { color: INK }]}>{line}</Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.who24, { color: INK }]}>{who(d)}</Text>
      </View>
    </View>
  );
}

export const ShareCard = React.forwardRef<View, { kind: ShareKind; data: ShareData; photoUri: string | null }>(function ShareCard({ kind, data, photoUri }, ref) {
  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: CARD_H }}>
      {kind === 'photo' || kind === 'recap' ? <Recap d={data} photo={kind === 'photo'} photoUri={photoUri} /> : null}
      {kind === 'badge' ? <BadgeShare d={data} /> : null}
      {kind === 'level' ? <Level d={data} /> : null}
      {kind === 'streak' ? <Streak d={data} /> : null}
    </View>
  );
});

/** The best badge to show off: rarest first, then the newest. */
export function bestBadge(badges: Badge[]): Badge | null {
  const order = { legendary: 0, rare: 1, common: 2 } as const;
  const owned = badges.filter((b) => b.unlocked);
  owned.sort((a, b) => order[rarityOf(a)] - order[rarityOf(b)] || (b.unlocked_at || '').localeCompare(a.unlocked_at || ''));
  return owned[0] || null;
}

const s = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, overflow: 'hidden' },
  pad: { ...StyleSheet.absoluteFillObject, paddingVertical: 28, paddingHorizontal: 24 },
  brand: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1, lineHeight: 22 },
  who: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: 0.8 },
  who24: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28 },
  who30: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34 },
  over: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: 2.2 },
  huge: { fontFamily: fonts.display, fontSize: 112, lineHeight: 112 },
  sub44: { fontFamily: fonts.display, fontSize: 44, lineHeight: 50 },
  sub48: { fontFamily: fonts.display, fontSize: 48, lineHeight: 54 },
  level: { fontFamily: fonts.display, fontSize: 160, lineHeight: 160, marginTop: 12 },
  streakNum: { fontFamily: fonts.display, fontSize: 168, lineHeight: 168 },
  dayBox: { width: '100%', height: 40, borderRadius: 8, borderWidth: 2 },
  dayL: { fontFamily: fonts.bold, fontSize: 13, color: MUTE },
  stat: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,246,236,0.08)', borderWidth: 1.5, borderColor: 'rgba(255,246,236,0.25)' },
  statBig: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: CHALK },
  statSub: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 15, color: MUTE, marginTop: 4 },
  body18: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25, marginTop: 16 },
  body17: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, marginTop: 16 },
  band: { height: 44, borderRadius: 12, backgroundColor: INK, padding: 6, flexDirection: 'row', gap: 4 },
});
