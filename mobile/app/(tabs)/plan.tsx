/**
 * One plan, day by day. Opened for a ready-made plan (?template=key), a plan from
 * "Build my plan" (?source=draft) or the member's own plan (?source=mine).
 * Any exercise can be swapped; "Use this plan" saves it as the member's plan.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, fonts, palette } from '../../constants/theme';
import { Btn, Card, IconBtn, LinkBtn, Overline, ScreenHead } from '../../components/launch/Kit';
import { Dialog } from '../../components/launch/Dialog';
import { ExerciseSheet, PlanRow } from '../../components/coach/WorkoutBits';
import { EmptyState } from '../../components/ui';
import { useWorkout } from '../../store/useWorkout';
import type { WorkoutPlan } from '../../services/api';
import { getExercise, groupLabel } from '../../utils/exercises';
import { dayMinutes, dayMuscles, getTemplate, planWhere, swapChoices, templateToPlan } from '../../utils/workouts';
import { haptics } from '../../utils/haptics';

export default function PlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ template?: string; source?: string }>();
  const { plan: mine, draft, savePlan, removePlan } = useWorkout();
  const source = params.template ? 'template' : params.source === 'draft' ? 'draft' : 'mine';

  const original = useMemo<WorkoutPlan | null>(() => {
    if (source === 'template') {
      const t = getTemplate(params.template);
      return t ? templateToPlan(t) : null;
    }
    if (source === 'draft') return draft;
    return mine;
  }, [source, params.template, draft, mine]);

  const [plan, setPlan] = useState<WorkoutPlan | null>(original);
  const [dirty, setDirty] = useState(false);
  const [swap, setSwap] = useState<{ day: number; idx: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setPlan(original);
    setDirty(false);
  }, [original]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/coach'));

  if (!plan) {
    return (
      <SafeAreaView style={s.screen} edges={['top']}>
        <View style={{ padding: 16 }}>
          <IconBtn name="back" label="Back" onPress={back} />
        </View>
        <EmptyState title="Plan not found" message="Pick one of the ready-made plans or build your own." actionTitle="See plans" onAction={() => router.replace('/(tabs)/plans')} />
      </SafeAreaView>
    );
  }

  const where = planWhere(plan);
  const isMine = source === 'mine';
  const t = getTemplate(plan.template);
  const avg = Math.round(plan.days.reduce((n, d) => n + dayMinutes(d), 0) / plan.days.length);
  const over = isMine ? 'Your plan' : source === 'draft' ? 'Built for you' : 'Ready-made plan';
  const swapping = swap ? getExercise(plan.days[swap.day]?.exercises[swap.idx]?.id) : undefined;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await savePlan(plan);
      haptics.success();
      setDirty(false);
      router.replace('/(tabs)/coach');
    } catch {
      setError('Could not save the plan. Check your internet and try again.');
    } finally {
      setSaving(false);
    }
  };

  const start = (day: number) => {
    router.push({ pathname: '/(tabs)/workout', params: { day: String(day) } });
  };

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 200, gap: 14 }}>
        <View style={{ flexDirection: 'row' }}>
          <IconBtn name="back" label="Back" onPress={back} testID="plan-back" />
        </View>
        <ScreenHead over={over} title={plan.name} size={34} />
        <Text style={s.sub}>
          {plan.days.length} days a week · about {avg} min a session{where === 'home' ? ' · at home' : ''}
        </Text>
        {t ? <Text style={s.blurb}>{t.blurb}</Text> : null}
        {!isMine ? <Text style={s.hint}>Tap the swap button to change any exercise, for example when your gym has no machine for it.</Text> : null}

        {plan.days.map((d, di) => {
          const next = isMine && (plan.next_day ?? 0) === di;
          return (
            <Card key={di} pad={14} style={next ? { borderColor: palette.ink } : null}>
              <View style={s.dayHead}>
                <View style={{ flex: 1 }}>
                  <Overline color={next ? colors.primaryText : colors.textMuted}>{next ? `Day ${di + 1} · Up next` : `Day ${di + 1}`}</Overline>
                  <Text style={s.dayName}>{d.name}</Text>
                  <Text style={s.dayMeta}>
                    {d.exercises.length} exercises · ~{dayMinutes(d)} min · {dayMuscles(d).map((g) => groupLabel(g as never)).join(', ')}
                  </Text>
                </View>
              </View>
              <View style={{ marginTop: 6 }}>
                {d.exercises.map((e, ei) => (
                  <View key={`${e.id}-${ei}`}>
                    {ei > 0 ? <View style={s.divider} /> : null}
                    <PlanRow
                      id={e.id}
                      sets={e.sets}
                      reps={e.reps}
                      testID={`plan-ex-${di}-${ei}`}
                      onPress={() => router.push({ pathname: '/(tabs)/exercise', params: { id: String(e.id) } })}
                      onSwap={() => setSwap({ day: di, idx: ei })}
                    />
                  </View>
                ))}
              </View>
              {isMine && !dirty ? (
                <Btn title={`Start ${d.name}`} kind={next ? 'primary' : 'outline'} icon="play" height={50} textSize={18} onPress={() => start(di)} style={{ marginTop: 12 }} testID={`start-day-${di}`} />
              ) : null}
            </Card>
          );
        })}

        {isMine ? (
          <View style={{ alignItems: 'center', gap: 4 }}>
            <LinkBtn title="Change plan" onPress={() => router.push('/(tabs)/plans')} testID="change-plan" />
            <LinkBtn title="Remove this plan" color={colors.textMuted} onPress={() => setConfirmRemove(true)} testID="remove-plan" />
          </View>
        ) : null}
      </ScrollView>

      {!isMine || dirty ? (
        <View style={[s.footer, { paddingBottom: 12 + insets.bottom }]}>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {!isMine && mine ? <Text style={s.replace}>Replaces your current plan, {mine.name}. Your workout history stays.</Text> : null}
          <Btn title={isMine ? 'Save changes' : 'Use this plan'} icon="check" onPress={save} loading={saving} testID="use-plan" />
        </View>
      ) : null}

      <ExerciseSheet
        visible={!!swap}
        title="Swap exercise"
        subtitle={swapping ? `Instead of ${swapping.name}. Same muscles first.` : undefined}
        suggestions={swapping ? swapChoices(swapping, where) : undefined}
        exclude={swap ? plan.days[swap.day].exercises.map((e) => e.id) : []}
        onClose={() => setSwap(null)}
        onPick={(e) => {
          if (!swap) return;
          haptics.selection();
          const days = plan.days.map((d, di) =>
            di !== swap.day ? d : { ...d, exercises: d.exercises.map((x, xi) => (xi === swap.idx ? { ...x, id: e.id } : x)) },
          );
          setPlan({ ...plan, days });
          setDirty(true);
          setSwap(null);
        }}
      />

      <Dialog
        visible={confirmRemove}
        title="Remove plan?"
        onClose={() => setConfirmRemove(false)}
        primary="Remove plan"
        onPrimary={async () => {
          try {
            await removePlan();
            setConfirmRemove(false);
            router.replace('/(tabs)/coach');
          } catch {
            setConfirmRemove(false);
            setError('Could not remove the plan. Try again.');
          }
        }}
      >
        <Text style={s.blurb}>Your past workouts and records stay. You can pick a new plan any time.</Text>
      </Dialog>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  sub: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.text, marginTop: -6 },
  blurb: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.textMuted },
  hint: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  dayHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dayName: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, textTransform: 'uppercase', color: colors.text },
  dayMeta: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  divider: { height: 2, backgroundColor: colors.divider },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 12, gap: 8, backgroundColor: colors.background, borderTopWidth: 2, borderTopColor: colors.line },
  replace: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, textAlign: 'center' },
  error: { fontFamily: fonts.bold, fontSize: 14, color: colors.error, textAlign: 'center' },
});
