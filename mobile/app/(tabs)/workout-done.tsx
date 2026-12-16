/**
 * After Finish: LOGGED stamp with the XP, time / volume / sets, any new records,
 * and what was lifted.
 */
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts, palette } from '../../constants/theme';
import { Btn, Card, Hero, Overline } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { LoggedStamp } from '../../components/power/Power';
import { Thumb } from '../../components/coach/WorkoutBits';
import { useWorkout } from '../../store/useWorkout';
import { getExercise } from '../../utils/exercises';
import { fmtDuration, fmtKg, fmtVolume, prLabel } from '../../utils/workouts';

function Stat({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={s.stat} testID={testID}>
      <Text style={s.statNum}>{value}</Text>
      <Text style={s.statLbl}>{label}</Text>
    </View>
  );
}

export default function WorkoutDone() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const result = useWorkout((st) => st.result);

  useEffect(() => {
    if (!result) router.replace('/(tabs)/coach');
  }, [result]);
  if (!result) return null;

  const w = result.session;
  const done = () => router.replace('/(tabs)/coach');

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140, gap: 14 }}>
        <Hero pad={18}>
          <Overline color={palette.sun} size={12}>
            Workout done
          </Overline>
          <Text style={s.title}>{w.name}</Text>
          <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
            <LoggedStamp xp={result.xp_awarded || undefined} />
          </View>
          {result.xp_awarded === 0 ? <Text style={s.heroSub}>XP for training is once a day. This one still counts in your history.</Text> : null}
          {result.level_up && result.new_level ? <Text style={[s.heroSub, { color: palette.sun }]}>Level up! You're level {result.new_level}.</Text> : null}
          <View style={s.stats}>
            <Stat label="TIME" value={fmtDuration(w.duration_s)} testID="done-time" />
            <Stat label="VOLUME" value={fmtVolume(w.volume_kg)} testID="done-volume" />
            <Stat label="SETS" value={String(w.set_count)} testID="done-sets" />
          </View>
        </Hero>

        {result.prs.length ? (
          <View testID="done-prs">
          <Card style={{ borderColor: palette.ink }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={s.trophy}>
                <Ic name="trophy" color={palette.ink} size={20} sw={2.4} />
              </View>
              <Text style={s.prTitle}>
                {result.prs.length} new {result.prs.length === 1 ? 'record' : 'records'}
              </Text>
            </View>
            {result.prs.map((p) => {
              const e = getExercise(p.exercise_id);
              const unit = p.kind === 'reps' ? 'reps' : 'kg';
              return (
                <View key={`${p.exercise_id}-${p.kind}`} style={s.prRow}>
                  <Text style={s.prName} numberOfLines={1}>
                    {e?.name ?? 'Exercise'}
                  </Text>
                  <Text style={s.prMeta}>
                    {prLabel(p.kind)}: {fmtKg(p.value)} {unit}
                    {p.kind === 'e1rm' ? ' (est. 1 rep max)' : ''} · was {fmtKg(p.previous)}
                  </Text>
                </View>
              );
            })}
          </Card>
          </View>
        ) : null}

        <Card>
          <Overline>What you lifted</Overline>
          {(w.exercises ?? []).map((ex, i) => {
            const e = getExercise(ex.id);
            const top = ex.sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a), ex.sets[0]);
            return (
              <View key={`${ex.id}-${i}`} style={[s.exRow, i > 0 ? { borderTopWidth: 2, borderTopColor: colors.divider } : null]}>
                <Thumb id={ex.id} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={s.exName} numberOfLines={1}>
                    {e?.name ?? 'Exercise'}
                  </Text>
                  <Text style={s.prMeta}>
                    {ex.sets.length} {ex.sets.length === 1 ? 'set' : 'sets'} · top {top.kg > 0 ? `${fmtKg(top.kg)} kg × ` : ''}
                    {top.reps}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      </ScrollView>
      <View style={[s.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Btn title="Done" icon="check" onPress={done} testID="done-close" />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, textTransform: 'uppercase', color: colors.onHero },
  heroSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.onHeroMuted, marginTop: 6 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 16 },
  stat: { flex: 1, borderRadius: 12, borderWidth: 2, borderColor: colors.inkLine, paddingVertical: 10, alignItems: 'center' },
  statNum: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.onHero },
  statLbl: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 1, color: colors.onHeroMuted },
  trophy: { width: 36, height: 36, borderRadius: 10, backgroundColor: palette.sun, borderWidth: 2, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  prTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, textTransform: 'uppercase', color: colors.text },
  prRow: { paddingVertical: 8, borderTopWidth: 2, borderTopColor: colors.divider, marginTop: 8 },
  prName: { fontFamily: fonts.heavy, fontSize: 15, color: colors.text },
  prMeta: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, marginTop: 4 },
  exName: { fontFamily: fonts.heavy, fontSize: 15, color: colors.text },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 12, backgroundColor: colors.background, borderTopWidth: 2, borderTopColor: colors.line },
});
