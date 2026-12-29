/**
 * Coach tab: today's workout (plan + logger), "Ask your coach" (the AI chat), find an exercise by tapping a muscle, and the
 * exercise library with search and filters. Every exercise here has at least one photo or
 * video from wger.de with a named author (see utils/exercises.ts).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { colors, fonts, isDark, palette } from '../../constants/theme';
import { Card, Chip, Hero, Overline, ScreenHead } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { MuscleMap } from '../../components/coach/MuscleMap';
import { TodayWorkout } from '../../components/coach/TodayWorkout';
import { exerciseThumbs } from '../../constants/exerciseThumbs';
import {
  EMPTY_FILTERS,
  EQUIPMENT,
  Exercise,
  EXERCISES,
  equipmentLabel,
  filterExercises,
  Filters,
  GROUPS,
  MUSCLE_REGIONS,
  TYPES,
} from '../../utils/exercises';
import { haptics } from '../../utils/haptics';
import { useThreeD, useThreeDCount } from '../../utils/threeD';

// Only offer filters that match something in the library.
const HAS_TYPE = new Set(EXERCISES.map((e) => e.type));
const HAS_EQUIP = new Set(EXERCISES.flatMap((e) => e.equipment));
const TYPE_CHIPS = TYPES.filter((t) => HAS_TYPE.has(t.key) && EXERCISES.filter((e) => e.type === t.key).length >= 2);
const EQUIP_CHIPS = EQUIPMENT.filter((q) => HAS_EQUIP.has(q.key));

function Row({ e, onPress, has3d }: { e: Exercise; onPress: () => void; has3d: boolean }) {
  const meta = [e.muscles[0] ?? GROUPS.find((g) => g.key === e.group)?.label, e.equipment.map(equipmentLabel).join(' · ')].filter(Boolean).join(' · ');
  return (
    <Pressable
      testID={`exercise-${e.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}. ${meta}${has3d ? '. Has 3D' : ''}${e.video ? '. Has video' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed ? { opacity: 0.7 } : null]}
    >
      <View style={s.thumb}>
        <Image source={exerciseThumbs[e.id]} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={0} />
        {has3d ? (
          <View style={s.badge3d} testID={`badge-3d-${e.id}`}>
            <Text style={s.badge3dText}>3D</Text>
          </View>
        ) : e.video ? (
          <View style={s.vidBadge}>
            <Ic name="play" color={palette.ink} size={11} sw={3} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={2}>
          {e.name}
        </Text>
        <Text style={s.meta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <Ic name="chev" color={colors.textMuted} size={20} sw={2.4} />
    </Pressable>
  );
}

export default function Coach() {
  const router = useRouter();
  const [f, setF] = useState<Filters>(EMPTY_FILTERS);
  const [only3d, setOnly3d] = useState(false);
  const manifest = useThreeD((st) => st.manifest);
  const unsupported = useThreeD((st) => st.unsupported);
  const initThreeD = useThreeD((st) => st.init);
  useEffect(() => {
    initThreeD();
  }, [initThreeD]);
  const count3d = useThreeDCount();
  const has3d = useCallback((e: Exercise) => count3d > 0 && !unsupported && !!manifest.exercises[String(e.id)], [count3d, unsupported, manifest]);
  const list = useMemo(() => {
    const found = filterExercises(f);
    return only3d && count3d ? found.filter(has3d) : found;
  }, [f, only3d, count3d, has3d]);
  const set = useCallback((patch: Partial<Filters>) => setF((cur) => ({ ...cur, ...patch })), []);
  const active = !!(f.query || f.group || f.equipment || f.type || f.muscle || (only3d && count3d));

  const header = (
    <View style={{ gap: 12 }}>
      <ScreenHead over={count3d ? `${EXERCISES.length} exercises · ${count3d} in 3D` : `${EXERCISES.length} exercises · photos & videos`} title="Coach" />

      <TodayWorkout />

      <Pressable
        testID="ask-coach"
        accessibilityRole="button"
        accessibilityLabel="Ask your coach. Food, protein, training questions."
        onPress={() => router.push('/(tabs)/ai-chat')}
        style={({ pressed }) => [s.ask, pressed ? { opacity: 0.8 } : null]}
      >
        <View style={s.askIcon}>
          <Ic name="sparkle" color={colors.onViolet} size={20} sw={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.askTitle}>Ask your coach</Text>
          <Text style={s.askSub} numberOfLines={2}>
            Swap an exercise, plan a high-protein dinner, ask anything.
          </Text>
        </View>
        <Ic name="chev" color={colors.text} size={20} sw={2.4} />
      </Pressable>

      <Hero pad={14}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Overline color={palette.sun} size={12}>
              Find by muscle
            </Overline>
            <Text style={s.heroTitle}>{f.muscle ? MUSCLE_REGIONS[f.muscle] ?? 'Muscle' : 'Tap a muscle'}</Text>
            <Text style={s.heroSub}>
              {f.muscle ? `${list.length} exercises work this most` : 'Front or back. We’ll show what trains it.'}
            </Text>
          </View>
          {f.muscle ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear muscle" onPress={() => set({ muscle: null })} style={s.clear} hitSlop={6}>
              <Ic name="close" color={colors.onHero} size={18} sw={2.6} />
            </Pressable>
          ) : null}
        </View>
        <View style={s.mapBox} testID="muscle-picker">
          <MuscleMap
            height={220}
            selected={f.muscle}
            onPick={(slug) => {
              haptics.selection();
              if (!MUSCLE_REGIONS[slug]) return;
              set({ muscle: f.muscle === slug ? null : slug, group: null });
            }}
          />
        </View>
      </Hero>

      <View style={s.search}>
        <Ic name="search" color={colors.textMuted} size={20} sw={2.4} />
        <TextInput
          testID="exercise-search"
          value={f.query}
          onChangeText={(q) => set({ query: q })}
          placeholder="Search “bench”, “dand”, “biceps”…"
          placeholderTextColor={colors.textMuted}
          style={s.input}
          returnKeyType="search"
          accessibilityLabel="Search exercises"
          autoCorrect={false}
        />
        {f.query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => set({ query: '' })} hitSlop={8}>
            <Ic name="close" color={colors.textMuted} size={18} sw={2.4} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label="All" height={40} selected={!f.group && !f.muscle} onPress={() => set({ group: null, muscle: null })} testID="group-all" />
        {GROUPS.map((g) => (
          <Chip
            key={g.key}
            label={g.label}
            height={40}
            selected={f.group === g.key}
            onPress={() => set({ group: f.group === g.key ? null : g.key, muscle: null })}
            testID={`group-${g.key}`}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {count3d ? (
          <>
            <Pressable
              testID="filter-3d"
              accessibilityRole="button"
              accessibilityLabel="Only exercises with 3D"
              accessibilityState={{ selected: only3d }}
              onPress={() => {
                haptics.selection();
                setOnly3d(!only3d);
              }}
              style={[s.mini, s.mini3d, only3d ? s.miniOn : null]}
            >
              <Ic name="cube" color={only3d ? palette.ink : colors.text} size={15} sw={2.6} />
              <Text style={[s.miniText, only3d ? { color: palette.ink } : null]}>3D</Text>
            </Pressable>
            <View style={s.sep} />
          </>
        ) : null}
        {TYPE_CHIPS.map((t) => (
          <Pressable
            key={t.key}
            accessibilityRole="button"
            accessibilityState={{ selected: f.type === t.key }}
            onPress={() => set({ type: f.type === t.key ? null : t.key })}
            style={[s.mini, f.type === t.key ? s.miniOn : null]}
          >
            <Text style={[s.miniText, f.type === t.key ? { color: palette.ink } : null]}>{t.label}</Text>
          </Pressable>
        ))}
        <View style={s.sep} />
        {EQUIP_CHIPS.map((q) => (
          <Pressable
            key={q.key}
            testID={`equip-${q.key}`}
            accessibilityRole="button"
            accessibilityState={{ selected: f.equipment === q.key }}
            onPress={() => set({ equipment: f.equipment === q.key ? null : q.key })}
            style={[s.mini, f.equipment === q.key ? s.miniOn : null]}
          >
            <Text style={[s.miniText, f.equipment === q.key ? { color: palette.ink } : null]}>{q.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={s.countRow}>
        <Text style={s.count} accessibilityLiveRegion="polite">
          {list.length} {list.length === 1 ? 'EXERCISE' : 'EXERCISES'}
        </Text>
        {active ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setF(EMPTY_FILTERS);
              setOnly3d(false);
            }}
            hitSlop={8}
          >
            <Text style={s.reset}>Clear filters</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <FlatList
        data={list}
        keyExtractor={(e) => String(e.id)}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 10 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <View style={[s.item, index === 0 ? s.first : null, index === list.length - 1 ? s.last : null]}>
            {index > 0 ? <View style={s.divider} /> : null}
            <Row e={item} has3d={has3d(item)} onPress={() => router.push({ pathname: '/(tabs)/exercise', params: { id: String(item.id) } })} />
          </View>
        )}
        ListEmptyComponent={
          <Card>
            <Text style={s.name}>Nothing matches</Text>
            <Text style={[s.meta, { marginTop: 4 }]}>Try fewer filters, or search in plain words like “chest” or “curl”.</Text>
          </Card>
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        initialNumToRender={12}
        windowSize={7}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: colors.violetSoft,
  },
  askIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  askTitle: { fontFamily: fonts.heavy, fontSize: 16, color: colors.text },
  askSub: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: isDark ? colors.violetText : '#3B2FA0' },
  heroTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, textTransform: 'uppercase', color: colors.onHero, marginTop: 2 },
  heroSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.onHeroMuted },
  clear: { width: 40, height: 40, borderRadius: 12, borderWidth: 2, borderColor: colors.inkLine, alignItems: 'center', justifyContent: 'center' },
  mapBox: { marginTop: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: isDark ? colors.heroInset : palette.paper },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.field,
  },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, paddingVertical: 10 },
  chips: { gap: 8, paddingRight: 16, alignItems: 'center' },
  mini: { height: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surfaceRaised, justifyContent: 'center' },
  miniOn: { backgroundColor: palette.sun, borderColor: palette.ink },
  mini3d: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge3d: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    paddingHorizontal: 4,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: palette.ink,
    backgroundColor: palette.sun,
    justifyContent: 'center',
  },
  badge3dText: { fontFamily: fonts.display, fontSize: 11, letterSpacing: 0.4, color: palette.ink, lineHeight: 14 },
  miniText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  sep: { width: 2, height: 24, backgroundColor: colors.divider, marginHorizontal: 2 },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  count: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.5, color: colors.text },
  reset: { fontFamily: fonts.bold, fontSize: 14, color: colors.primaryText, textDecorationLine: 'underline' },
  item: { backgroundColor: colors.surface, borderLeftWidth: 2, borderRightWidth: 2, borderColor: colors.line },
  first: { borderTopWidth: 2, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  last: { borderBottomWidth: 5, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, borderBottomColor: colors.shadowEdge, overflow: 'hidden' },
  divider: { height: 2, backgroundColor: colors.divider, marginHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 72 },
  thumb: { width: 64, height: 56, borderRadius: 10, borderWidth: 2, borderColor: colors.line, backgroundColor: palette.white, overflow: 'hidden' },
  vidBadge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: palette.sun,
    borderWidth: 1.5,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: fonts.heavy, fontSize: 16, lineHeight: 20, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
});
