/**
 * Gym hub: the top of the Gym tab belongs to the member's gym.
 *
 * - GymBrandCard: the gym's own colour, logo, name, tagline, hours and quick contact.
 * - MembershipPass: the member's plan as a pass (plan, member ID, days left, renew).
 * - Announcements: front desk posts, pinned first.
 * - EventsRail: upcoming classes and events, soonest first.
 *
 * Everything is set by the gym's admin (see /gyms/me/* on the API). The brand colour is the
 * only colour that changes per gym; the card style, type and spacing stay the app's own, so a
 * gym's red or blue still sits inside Golden Hour Pro.
 */
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, fonts, palette } from '../../constants/theme';
import type { GymHub, GymMembership, GymPost } from '../../services/api';
import { Ic, IcName } from '../launch/Ic';
import { Overline } from '../launch/Kit';
import { haptics } from '../../utils/haptics';

/* ---------- helpers ---------- */

export const DEFAULT_BRAND = palette.ink;

function lum(hex: string): number {
  const n = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Ink or chalk, whichever reads better on the gym's colour */
export function onBrand(hex: string): string {
  const l = lum(hex);
  const vsChalk = (lum(palette.chalk) + 0.05) / (l + 0.05);
  const vsInk = (l + 0.05) / (lum(palette.ink) + 0.05);
  return vsChalk >= vsInk ? palette.chalk : palette.ink;
}

function brandOf(hub: GymHub): string {
  const c = hub.gym.brand_color;
  return c && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : DEFAULT_BRAND;
}

function monogram(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !/^(the|gym|fitness|club)$/i.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()].charAt(0)}${MONTHS[d.getMonth()].slice(1).toLowerCase()} ${d.getFullYear()}`;
}

function fmtTime(d: Date): string {
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return m ? `${h}:${String(m).padStart(2, '0')} ${ap}` : `${h} ${ap}`;
}

export function ago(iso: string | null, now = new Date()): string {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return mins <= 1 ? 'Just now' : `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : fmtDate(iso);
}

function digits(n: string) {
  return n.replace(/[^0-9]/g, '');
}

function open(url: string) {
  haptics.light();
  Linking.openURL(url).catch(() => undefined);
}

/* ---------- brand card ---------- */

function Action({ icon, label, onPress, fg, testID }: { icon: IcName; label: string; onPress: () => void; fg: string; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [b.action, { borderColor: fg, opacity: pressed ? 0.7 : 1 }]}
    >
      <Ic name={icon} color={fg} size={16} sw={2.4} />
      <Text style={[b.actionText, { color: fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function GymBrandCard({ hub }: { hub: GymHub }) {
  const g = hub.gym;
  const bg = brandOf(hub);
  const fg = onBrand(bg);
  const mono = monogram(g.name);
  const actions: { icon: IcName; label: string; url: string }[] = [];
  if (g.phone) actions.push({ icon: 'call', label: 'Call', url: `tel:${digits(g.phone)}` });
  if (g.whatsapp) actions.push({ icon: 'chat', label: 'WhatsApp', url: `https://wa.me/${digits(g.whatsapp)}` });
  if (g.maps_url) actions.push({ icon: 'nav', label: 'Directions', url: g.maps_url });

  return (
    <View style={[b.card, { backgroundColor: bg }]} testID="gym-brand">
      <View style={b.top}>
        <View style={[b.logo, { borderColor: fg }]}>
          {g.logo_url ? (
            <Image source={{ uri: g.logo_url }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`${g.name} logo`} />
          ) : (
            <Text style={[b.logoText, { color: bg }]}>{mono}</Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Overline color={fg} size={12} style={{ opacity: 0.85 }}>
            Your gym
          </Overline>
          <Text accessibilityRole="header" style={[b.name, { color: fg }]} numberOfLines={2}>
            {g.name}
          </Text>
        </View>
      </View>
      {g.tagline ? <Text style={[b.tagline, { color: fg }]}>{g.tagline}</Text> : null}
      <View style={b.facts}>
        {g.hours ? (
          <View style={b.fact}>
            <Ic name="clock" color={fg} size={16} sw={2.4} />
            <Text style={[b.factText, { color: fg }]} numberOfLines={1}>
              {g.hours}
            </Text>
          </View>
        ) : null}
        <View style={[b.fact, { flexShrink: 1 }]}>
          <Ic name="pin" color={fg} size={16} sw={2.4} />
          <Text style={[b.factText, { color: fg }]} numberOfLines={1}>
            {g.address || g.location}
          </Text>
        </View>
      </View>
      {actions.length ? (
        <View style={b.actions}>
          {actions.map((a) => (
            <Action key={a.label} icon={a.icon} label={a.label} fg={fg} onPress={() => open(a.url)} testID={`gym-${a.icon}`} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* ---------- membership pass ---------- */

const STATUS = {
  active: { label: 'Active', bg: palette.greenFill, fg: palette.ink },
  renew_soon: { label: 'Renew soon', bg: palette.sun, fg: palette.ink },
  expired: { label: 'Expired', bg: palette.red, fg: palette.white },
} as const;

export function MembershipPass({ hub }: { hub: GymHub }) {
  const m: GymMembership | null = hub.membership;
  const bg = brandOf(hub);
  const fg = onBrand(bg);
  if (!m) {
    return (
      <View style={p.empty} testID="membership-empty">
        <Ic name="ticket" color={colors.textMuted} size={22} />
        <Text style={p.emptyText}>Your membership shows up here once {hub.gym.name} links it. Ask at the front desk.</Text>
      </View>
    );
  }
  const st = STATUS[m.status];
  const used = Math.min(1, Math.max(0, 1 - m.days_left / Math.max(1, m.total_days)));
  const wa = hub.gym.whatsapp ? `https://wa.me/${digits(hub.gym.whatsapp)}?text=${encodeURIComponent(`Hi, I'd like to renew my ${m.plan_name} membership${m.member_code ? ` (${m.member_code})` : ''}.`)}` : null;
  return (
    <View style={p.card} testID="membership-pass" accessible accessibilityLabel={`${m.plan_name} membership, ${st.label}, ${m.days_left} days left, valid till ${fmtDate(m.expires_on)}`}>
      {/* Stub in the gym's colour */}
      <View style={[p.stub, { backgroundColor: bg }]}>
        <Text style={[p.stubBig, { color: fg }]}>{m.days_left}</Text>
        <Text style={[p.stubSmall, { color: fg }]}>{m.days_left === 1 ? 'DAY LEFT' : 'DAYS LEFT'}</Text>
      </View>
      {/* Perforation */}
      <View style={p.perf}>
        <View style={[p.notch, { top: -9 }]} />
        <View style={p.dash} />
        <View style={[p.notch, { bottom: -9 }]} />
      </View>
      <View style={p.main}>
        <View style={p.row}>
          <Overline size={12}>Membership</Overline>
          <View style={[p.status, { backgroundColor: st.bg }]}>
            <Text style={[p.statusText, { color: st.fg }]}>{st.label}</Text>
          </View>
        </View>
        <Text style={p.plan} numberOfLines={1}>
          {m.plan_name}
        </Text>
        <Text style={p.valid}>Valid till {fmtDate(m.expires_on)}</Text>
        <View style={p.track}>
          <View style={[p.fill, { width: `${used * 100}%`, backgroundColor: m.status === 'active' ? colors.text : st.bg }]} />
        </View>
        <View style={[p.row, { marginTop: 8 }]}>
          {m.member_code ? <Text style={p.code}>ID {m.member_code}</Text> : <View />}
          {m.status !== 'active' && wa ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Renew on WhatsApp" onPress={() => open(wa)} hitSlop={10} testID="renew">
              <Text style={p.renew}>Renew</Text>
            </Pressable>
          ) : null}
        </View>
        {m.perks.length ? (
          <View style={p.perks}>
            {m.perks.slice(0, 3).map((k) => (
              <View key={k} style={p.perk}>
                <Ic name="check" color={colors.text} size={14} sw={2.8} />
                <Text style={p.perkText} numberOfLines={1}>
                  {k}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/* ---------- announcements ---------- */

export function Announcements({ hub, now }: { hub: GymHub; now?: Date }) {
  const [all, setAll] = useState(false);
  const items = hub.announcements;
  if (!items.length) return null;
  const bg = brandOf(hub);
  const shown = all ? items : items.slice(0, 3);
  return (
    <View style={{ gap: 10 }} testID="announcements">
      <View style={a.head}>
        <Ic name="megaphone" color={colors.text} size={18} sw={2.4} />
        <Overline color={colors.text} style={{ flex: 1 }}>
          From the front desk
        </Overline>
        {items.length > 3 ? (
          <Pressable accessibilityRole="button" onPress={() => setAll((v) => !v)} hitSlop={12}>
            <Text style={a.more}>{all ? 'Less' : `All ${items.length}`}</Text>
          </Pressable>
        ) : null}
      </View>
      {shown.map((n) => (
        <View key={n.id} style={a.card}>
          <View style={[a.bar, { backgroundColor: n.pinned ? bg : colors.surface3 }]} />
          <View style={{ flex: 1, paddingVertical: 12, paddingRight: 14, gap: 4 }}>
            <View style={a.meta}>
              {n.pinned ? (
                <View style={[a.chip, { backgroundColor: bg }]}>
                  <Text style={[a.chipText, { color: onBrand(bg) }]}>PINNED</Text>
                </View>
              ) : null}
              {n.tag ? (
                <View style={[a.chip, { backgroundColor: colors.surface2 }]}>
                  <Text style={[a.chipText, { color: colors.text }]}>{n.tag.toUpperCase()}</Text>
                </View>
              ) : null}
              <Text style={a.when}>{ago(n.created_at, now)}</Text>
            </View>
            <Text style={a.title}>{n.title}</Text>
            {n.body ? (
              <Text style={a.body} numberOfLines={3}>
                {n.body}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/* ---------- events ---------- */

function EventCard({ e, brand }: { e: GymPost; brand: string }) {
  const d = e.starts_at ? new Date(e.starts_at) : null;
  const fg = onBrand(brand);
  return (
    <View style={ev.card} accessible accessibilityLabel={`${e.title}${d ? `, ${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${fmtTime(d)}` : ''}${e.place ? `, ${e.place}` : ''}`}>
      <View style={ev.top}>
        <View style={[ev.date, { backgroundColor: brand }]}>
          <Text style={[ev.mon, { color: fg }]}>{d ? MONTHS[d.getMonth()] : 'SOON'}</Text>
          <Text style={[ev.day, { color: fg }]}>{d ? d.getDate() : '--'}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          {e.tag ? <Overline size={11}>{e.tag}</Overline> : null}
          <Text style={ev.title} numberOfLines={2}>
            {e.title}
          </Text>
        </View>
      </View>
      {d ? (
        <View style={ev.line}>
          <Ic name="clock" color={colors.textMuted} size={15} sw={2.4} />
          <Text style={ev.lineText}>
            {DAYS[d.getDay()]}, {fmtTime(d)}
          </Text>
        </View>
      ) : null}
      {e.place ? (
        <View style={ev.line}>
          <Ic name="pin" color={colors.textMuted} size={15} sw={2.4} />
          <Text style={ev.lineText} numberOfLines={1}>
            {e.place}
          </Text>
        </View>
      ) : null}
      {e.body ? (
        <Text style={ev.body} numberOfLines={2}>
          {e.body}
        </Text>
      ) : null}
    </View>
  );
}

export function EventsRail({ hub }: { hub: GymHub }) {
  if (!hub.events.length) return null;
  const brand = brandOf(hub);
  return (
    <View style={{ gap: 10 }} testID="events">
      <View style={a.head}>
        <Ic name="cal" color={colors.text} size={18} sw={2.4} />
        <Overline color={colors.text}>Coming up</Overline>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16, paddingBottom: 2 }} style={{ marginRight: -16 }}>
        {hub.events.map((e) => (
          <EventCard key={e.id} e={e} brand={brand} />
        ))}
      </ScrollView>
    </View>
  );
}

/* ---------- styles ---------- */

const edge = {
  borderWidth: 2,
  borderBottomWidth: 6,
  borderColor: colors.line,
  borderBottomColor: colors.shadowEdge,
} as const;

const b = StyleSheet.create({
  card: { borderRadius: 20, padding: 18, overflow: 'hidden', gap: 12, ...edge },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logo: { width: 60, height: 60, borderRadius: 16, borderWidth: 2, backgroundColor: palette.chalk, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoText: { fontFamily: fonts.display, fontSize: 26, lineHeight: 34 },
  name: { fontFamily: fonts.display, fontSize: 30, lineHeight: 35, textTransform: 'uppercase', marginTop: 2 },
  tagline: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  factText: { fontFamily: fonts.semibold, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  action: { flex: 1, height: 48, borderRadius: 14, borderWidth: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  actionText: { fontFamily: fonts.bold, fontSize: 13, flexShrink: 1 },
});

const p = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, ...edge, borderBottomWidth: 5 },
  stub: { width: 84, borderTopLeftRadius: 14, borderBottomLeftRadius: 11, alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  stubBig: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48 },
  stubSmall: { fontFamily: fonts.heavy, fontSize: 10, letterSpacing: 1.2 },
  perf: { width: 2, alignItems: 'center' },
  dash: { flex: 1, width: 0, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: colors.line, marginVertical: 10 },
  notch: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.line, left: -7 },
  main: { flex: 1, padding: 14, paddingLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  status: { paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: 'center' },
  statusText: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 0.6 },
  plan: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, textTransform: 'uppercase', color: colors.text, marginTop: 4 },
  valid: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 4 },
  code: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.4, color: colors.text },
  renew: { fontFamily: fonts.bold, fontSize: 15, color: colors.primaryText, textDecorationLine: 'underline' },
  perks: { marginTop: 10, gap: 4, borderTopWidth: 1.5, borderTopColor: colors.divider, paddingTop: 10 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  perkText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, flex: 1 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.neutral },
  emptyText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});

const a = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  more: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, textDecorationLine: 'underline' },
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: 16, overflow: 'hidden', ...edge, borderBottomWidth: 5 },
  bar: { width: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 7, height: 20, borderRadius: 6, justifyContent: 'center' },
  chipText: { fontFamily: fonts.heavy, fontSize: 10, letterSpacing: 0.8 },
  when: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  title: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});

const ev = StyleSheet.create({
  card: { width: 232, padding: 12, gap: 8, backgroundColor: colors.surface, borderRadius: 16, ...edge, borderBottomWidth: 5 },
  top: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  date: { width: 52, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mon: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 1 },
  day: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32 },
  title: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lineText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted },
});
