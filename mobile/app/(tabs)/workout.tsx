/**
 * The workout logger. Opened with ?day=N (a day of the member's plan) or ?blank=1,
 * or with no params to resume the workout in progress.
 *
 * - Each set: kg + reps (pre-filled from last time), tick to log it.
 * - Ticking a set starts the rest timer (default 90 s, -15 / +15 / skip, buzz at the end).
 * - The workout lives on the phone until Finish, so closing the app loses nothing.
 * - Finish saves it once (client id makes retries safe) and opens the summary.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { colors, fonts, isDark, palette } from '../../constants/theme';
import { Bar, Btn, Card, IconBtn, LinkBtn, Overline } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { Dialog } from '../../components/launch/Dialog';
import { ExerciseSheet, Thumb } from '../../components/coach/WorkoutBits';
import { apiService, LastSets } from '../../services/api';
import { useWorkout } from '../../store/useWorkout';
import { getExercise } from '../../utils/exercises';
import {
  fmtDuration,
  fmtKg,
  fmtVolume,
  liveExercise,
  LiveWorkout,
  liveStats,
  newClientId,
  planWhere,
  startWorkout,
  swapChoices,
  targetReps,
  toPayload,
} from '../../utils/workouts';
import { haptics } from '../../utils/haptics';

const REST_STEPS = [60, 90, 120, 180];

/** Last-time sets, but never let a slow network hold up the gym floor. */
async function fetchLast(ids: number[]): Promise<LastSets> {
  if (!ids.length) return {};
  try {
    const timeout = new Promise<LastSets>((resolve) => setTimeout(() => resolve({}), 4000));
    return await Promise.race([apiService.getLastSets(ids).then((r) => r.last), timeout]);
  } catch {
    return {};
  }
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    const sub = AppState.addEventListener('change', () => setNow(Date.now()));
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [active]);
  return now;
}

function SetRow({
  n,
  kg,
  reps,
  done,
  prev,
  repsHint,
  bodyweight,
  onKg,
  onReps,
  onTick,
  onRemove,
  testID,
}: {
  n: number;
  kg: string;
  reps: string;
  done: boolean;
  prev: string;
  repsHint: string;
  bodyweight: boolean;
  onKg: (v: string) => void;
  onReps: (v: string) => void;
  onTick: () => void;
  onRemove?: () => void;
  testID: string;
}) {
  return (
    <View style={[s.setRow, done ? s.setDone : null]} testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={onRemove ? `Set ${n}. Long press to remove` : `Set ${n}`}
        onLongPress={onRemove}
        style={[s.setNo, done ? { backgroundColor: palette.ink } : null]}
      >
        <Text style={[s.setNoText, done ? { color: palette.sun } : null]}>{n}</Text>
      </Pressable>
      <Text style={[s.prev, done ? s.onDone : null]} numberOfLines={1}>
        {prev}
      </Text>
      <TextInput
        testID={`${testID}-kg`}
        value={kg}
        onChangeText={(v) => onKg(v.replace(/[^0-9.,]/g, '').slice(0, 6))}
        placeholder={bodyweight ? 'BW' : 'kg'}
        placeholderTextColor={done ? '#6B5A45' : colors.textMuted}
        keyboardType="decimal-pad"
        style={[s.num, done ? s.numDone : null]}
        accessibilityLabel={`Set ${n} weight in kilos`}
        selectTextOnFocus
        maxLength={6}
      />
      <TextInput
        testID={`${testID}-reps`}
        value={reps}
        onChangeText={(v) => onReps(v.replace(/[^0-9]/g, '').slice(0, 3))}
        placeholder={repsHint}
        placeholderTextColor={done ? '#6B5A45' : colors.textMuted}
        keyboardType="number-pad"
        style={[s.num, done ? s.numDone : null]}
        accessibilityLabel={`Set ${n} reps`}
        selectTextOnFocus
        maxLength={3}
      />
      <Pressable
        testID={`${testID}-tick`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`Set ${n} done`}
        onPress={onTick}
        style={[s.tick, done ? s.tickOn : null]}
        hitSlop={4}
      >
        <Ic name="check" color={done ? palette.ink : colors.textMuted} size={22} sw={3} />
      </Pressable>
    </View>
  );
}

export default function WorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ day?: string; blank?: string }>();
  const { plan, planLoaded, load, live, loadLive, setLive, finish } = useWorkout();
  const [ready, setReady] = useState(false);
  const [conflict, setConflict] = useState<null | (() => void)>(null);
  const [last, setLast] = useState<LastSets>({});
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(90);
  const [sheet, setSheet] = useState<null | { mode: 'add' } | { mode: 'swap'; idx: number }>(null);
  const [confirm, setConfirm] = useState<null | 'finish' | 'discard' | 'empty'>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buzzed = useRef(false);
  const settleRef = useRef<() => void>(() => {});
  const now = useNow(!!live);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/coach'));

  // Start or resume, every time the screen comes into focus (tab screens stay mounted)
  useFocusEffect(
    useCallback(() => {
    let cancelled = false;
    setError(null);
    (async () => {
      const current = await loadLive();
      if (!planLoaded) await load();
      const p = useWorkout.getState().plan;
      const wantsDay = params.day != null && params.day !== '' ? Number(params.day) : null;
      const wantsBlank = params.blank === '1';

      // The choice is made: coming back to this page (from an exercise, say) just resumes
      const settle = () => {
        if (!cancelled && (wantsDay != null || wantsBlank)) router.setParams({ day: '', blank: '' });
      };
      settleRef.current = settle;

      const begin = async () => {
        if (wantsDay != null && p?.days[wantsDay]) {
          const day = p.days[wantsDay];
          const lastSets = await fetchLast(day.exercises.map((e) => e.id));
          if (cancelled) return;
          setLast(lastSets);
          setLive(startWorkout(day.name, wantsDay, day.exercises, lastSets));
        } else if (wantsBlank || !current) {
          setLive({ clientId: newClientId(), name: 'Workout', planDay: null, startedAt: new Date().toISOString(), exercises: [], restSeconds: 90 });
        }
        setReady(true);
        settle();
      };

      if (current && (wantsBlank || (wantsDay != null && current.planDay !== wantsDay))) {
        // Something is already in progress: ask before throwing it away
        setConflict(() => begin);
        setReady(true);
        fetchLast(current.exercises.map((e) => e.id)).then((l) => !cancelled && setLast(l));
        return;
      }
      if (current) {
        setReady(true);
        fetchLast(current.exercises.map((e) => e.id)).then((l) => !cancelled && setLast(l));
        return;
      }
      await begin();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.day, params.blank]),
  );

  const update = useCallback(
    (fn: (w: LiveWorkout) => LiveWorkout) => {
      const cur = useWorkout.getState().live;
      if (cur) setLive(fn(cur));
    },
    [setLive],
  );

  const restLeft = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
  useEffect(() => {
    if (restEnd && restLeft === 0 && !buzzed.current) {
      buzzed.current = true;
      haptics.warning();
      const id = setTimeout(() => setRestEnd(null), 1500);
      return () => clearTimeout(id);
    }
  }, [restEnd, restLeft]);

  const startRest = (secs: number) => {
    buzzed.current = false;
    setRestTotal(secs);
    setRestEnd(Date.now() + secs * 1000);
  };

  const stats = useMemo(() => (live ? liveStats(live) : { done: 0, total: 0, volume: 0 }), [live]);
  const where = planWhere(plan);

  const doFinish = async () => {
    if (!live) return;
    const payload = toPayload(live);
    if (!payload) {
      setConfirm('empty');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await apiService.saveWorkout(payload);
      haptics.success();
      finish(res);
      setConfirm(null);
      router.replace('/(tabs)/workout-done');
    } catch {
      setConfirm(null);
      setError('Could not save. Your workout is safe on this phone. Check your internet and tap Finish again.');
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !live) {
    return (
      <SafeAreaView style={s.screen} edges={['top']}>
        <View style={{ padding: 16, gap: 12 }}>
          <IconBtn name="back" label="Back" onPress={back} />
          <Text style={s.loading}>Loading your workout…</Text>
        </View>
      </SafeAreaView>
    );
  }

  const resume = () => {
    setConflict(null);
    settleRef.current();
  };
  const elapsed = Math.floor((now - new Date(live.startedAt).getTime()) / 1000);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <View style={s.top}>
        <IconBtn name="chevd" label="Minimise. The workout keeps going" onPress={back} testID="workout-minimise" />
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>
            {live.name}
          </Text>
          <Text style={s.clock} accessibilityLabel={`Time ${fmtDuration(elapsed)}`}>
            {fmtDuration(elapsed)} · {stats.done}/{stats.total} sets · {fmtVolume(stats.volume)}
          </Text>
        </View>
        <Btn title="Finish" height={48} textSize={18} onPress={() => setConfirm('finish')} style={{ paddingHorizontal: 14 }} testID="finish-workout" />
      </View>
      <Bar pct={stats.total ? (stats.done / stats.total) * 100 : 0} color={palette.orange} track={colors.track} h={6} style={{ marginHorizontal: 16 }} />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 200, gap: 14 }} keyboardShouldPersistTaps="handled">
        {error ? (
          <Card style={{ borderColor: colors.error }}>
            <Text style={s.error}>{error}</Text>
          </Card>
        ) : null}

        {live.exercises.length === 0 ? (
          <Card>
            <Text style={s.exName}>Empty workout</Text>
            <Text style={s.muted}>Add the exercises you are doing today. Your sets are saved as you go.</Text>
          </Card>
        ) : null}

        {live.exercises.map((ex, ei) => {
          const e = getExercise(ex.id);
          const prevSets = last[String(ex.id)]?.sets ?? [];
          const bodyweight = !!e && e.equipment.length === 1 && e.equipment[0] === 'bodyweight';
          const hint = String(targetReps(ex.target) ?? '');
          return (
            <Card key={`${ex.id}-${ei}`} pad={12} style={{ gap: 8 }}>
              <View style={s.exHead}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${e?.name ?? 'Exercise'}. Open how to do it`}
                  onPress={() => router.push({ pathname: '/(tabs)/exercise', params: { id: String(ex.id) } })}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <Thumb id={ex.id} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.exName} numberOfLines={2}>
                      {e?.name ?? 'Exercise'}
                    </Text>
                    <Text style={s.muted}>
                      Target {ex.sets.length} × {ex.target}
                      {last[String(ex.id)] ? ` · best ${fmtKg(last[String(ex.id)].best_kg)} kg` : ''}
                    </Text>
                  </View>
                </Pressable>
                <IconBtn name="swap" label={`Swap ${e?.name ?? 'exercise'}`} size={44} onPress={() => setSheet({ mode: 'swap', idx: ei })} testID={`swap-${ei}`} />
                <IconBtn
                  name="trash"
                  label={`Remove ${e?.name ?? 'exercise'}`}
                  size={44}
                  onPress={() => update((w) => ({ ...w, exercises: w.exercises.filter((_, i) => i !== ei) }))}
                  testID={`remove-${ei}`}
                />
              </View>
              <View style={s.colHead}>
                <Text style={[s.colText, { width: 36 }]}>SET</Text>
                <Text style={[s.colText, { flex: 1 }]}>LAST</Text>
                <Text style={[s.colText, { width: 60, textAlign: 'center' }]}>KG</Text>
                <Text style={[s.colText, { width: 56, textAlign: 'center' }]}>REPS</Text>
                <View style={{ width: 48 }} />
              </View>
              {ex.sets.map((st, si) => {
                const p = prevSets[si];
                return (
                  <SetRow
                    key={si}
                    n={si + 1}
                    kg={st.kg}
                    reps={st.reps}
                    done={st.done}
                    prev={p ? `${p.kg > 0 ? fmtKg(p.kg) + ' × ' : ''}${p.reps}` : '–'}
                    repsHint={hint || 'reps'}
                    bodyweight={bodyweight}
                    testID={`set-${ei}-${si}`}
                    onKg={(v) => update((w) => setField(w, ei, si, { kg: v }))}
                    onReps={(v) => update((w) => setField(w, ei, si, { reps: v }))}
                    onRemove={ex.sets.length > 1 ? () => update((w) => removeSet(w, ei, si)) : undefined}
                    onTick={() => {
                      const willBeDone = !st.done;
                      // An empty box takes the number from the set above, so one tick logs a repeat set
                      const above = si > 0 ? ex.sets[si - 1] : undefined;
                      update((w) =>
                        setField(w, ei, si, {
                          done: willBeDone,
                          kg: st.kg || (willBeDone && above ? above.kg : st.kg),
                          reps: st.reps || (willBeDone ? above?.reps || hint : st.reps),
                        }),
                      );
                      if (willBeDone) {
                        haptics.success();
                        startRest(live.restSeconds);
                      }
                    }}
                  />
                );
              })}
              <LinkBtn
                title="+ Add set"
                testID={`add-set-${ei}`}
                onPress={() =>
                  update((w) => ({
                    ...w,
                    exercises: w.exercises.map((x, i) => {
                      if (i !== ei) return x;
                      const lastSet = x.sets[x.sets.length - 1];
                      return { ...x, sets: [...x.sets, { kg: lastSet?.kg ?? '', reps: lastSet?.reps ?? '', done: false }] };
                    }),
                  }))
                }
              />
            </Card>
          );
        })}

        <Btn title="Add exercise" kind="outline" icon="plus" onPress={() => setSheet({ mode: 'add' })} testID="add-exercise" />

        <View style={s.restSetting}>
          <Ic name="timer" color={colors.text} size={20} sw={2.4} />
          <Text style={[s.muted, { flex: 1 }]}>Rest after each set</Text>
          {REST_STEPS.map((r) => (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected: live.restSeconds === r }}
              accessibilityLabel={`Rest ${r} seconds`}
              onPress={() => update((w) => ({ ...w, restSeconds: r }))}
              style={[s.restChip, live.restSeconds === r ? s.restChipOn : null]}
              testID={`rest-${r}`}
            >
              <Text style={[s.restChipText, live.restSeconds === r ? { color: palette.ink } : null]}>{r < 120 ? `${r}s` : `${r / 60}m`}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ alignItems: 'center' }}>
          <LinkBtn title="Discard workout" color={colors.textMuted} onPress={() => setConfirm('discard')} testID="discard-workout" />
        </View>
      </ScrollView>

      {restEnd ? (
        <View style={[s.rest, { paddingBottom: 10 + insets.bottom }]} testID="rest-timer" accessibilityLiveRegion="polite">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={s.restLbl}>{restLeft === 0 ? 'GO, NEXT SET' : 'REST'}</Text>
              <Text style={s.restNum} accessibilityLabel={`Rest ${restLeft} seconds left`}>
                {fmtDuration(restLeft)}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="15 seconds less" onPress={() => setRestEnd((e) => (e ? Math.max(Date.now(), e - 15000) : e))} style={s.restBtn} testID="rest-minus">
              <Text style={s.restBtnText}>−15</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="15 seconds more"
              onPress={() => {
                buzzed.current = false;
                setRestEnd((e) => (e ? Math.max(e, Date.now()) + 15000 : e));
                setRestTotal((t) => t + 15);
              }}
              style={s.restBtn}
              testID="rest-plus"
            >
              <Text style={s.restBtnText}>+15</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Skip rest" onPress={() => setRestEnd(null)} style={[s.restBtn, { backgroundColor: palette.sun, borderColor: palette.sun }]} testID="rest-skip">
              <Text style={[s.restBtnText, { color: palette.ink }]}>SKIP</Text>
            </Pressable>
          </View>
          <Bar pct={restTotal ? (restLeft / restTotal) * 100 : 0} color={palette.sun} track={colors.heroTrack} h={8} style={{ marginTop: 8 }} />
        </View>
      ) : null}

      <ExerciseSheet
        visible={!!sheet}
        title={sheet?.mode === 'swap' ? 'Swap exercise' : 'Add exercise'}
        subtitle={sheet?.mode === 'swap' ? 'Same muscles, different machine.' : 'Search the library.'}
        suggestions={
          sheet?.mode === 'swap'
            ? (() => {
                const e = getExercise(live.exercises[sheet.idx]?.id);
                return e ? swapChoices(e, where) : undefined;
              })()
            : undefined
        }
        exclude={live.exercises.map((e) => e.id)}
        onClose={() => setSheet(null)}
        onPick={async (picked) => {
          const mode = sheet;
          setSheet(null);
          haptics.selection();
          const lastSets = await fetchLast([picked.id]);
          setLast((l) => ({ ...l, ...lastSets }));
          if (mode?.mode === 'swap') {
            update((w) => ({
              ...w,
              exercises: w.exercises.map((x, i) => (i === mode.idx ? liveExercise(picked.id, x.sets.length, x.target, lastSets) : x)),
            }));
          } else {
            update((w) => ({ ...w, exercises: [...w.exercises, liveExercise(picked.id, 3, '8-12', lastSets)] }));
          }
        }}
      />

      <Dialog
        visible={confirm === 'finish'}
        title="Finish workout?"
        onClose={() => setConfirm(null)}
        primary="Finish & save"
        onPrimary={doFinish}
        busy={saving}
        secondary="Keep going"
        testID="finish-dialog"
      >
        <Text style={s.body}>
          {stats.done} {stats.done === 1 ? 'set' : 'sets'} · {fmtVolume(stats.volume)} · {fmtDuration(elapsed)}
        </Text>
        {stats.done < stats.total ? <Text style={s.muted}>Sets you didn't tick are left out.</Text> : null}
      </Dialog>

      <Dialog visible={confirm === 'empty'} title="No sets yet" onClose={() => setConfirm(null)} secondary="OK">
        <Text style={s.body}>Tick at least one set to save this workout. Or discard it.</Text>
      </Dialog>

      <Dialog
        visible={confirm === 'discard'}
        title="Discard workout?"
        onClose={() => setConfirm(null)}
        primary="Discard"
        onPrimary={() => {
          setConfirm(null);
          setLive(null);
          router.replace('/(tabs)/coach');
        }}
        secondary="Keep it"
      >
        <Text style={s.body}>The sets you logged here will be deleted.</Text>
      </Dialog>

      <Dialog
        visible={!!conflict}
        title="Workout in progress"
        onClose={resume}
        primary={`Resume ${live.name}`}
        onPrimary={resume}
        secondary="Close"
        testID="conflict-dialog"
      >
        <Text style={s.body}>
          You started {live.name} {fmtDuration(elapsed)} ago and logged {stats.done} {stats.done === 1 ? 'set' : 'sets'}.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            const go = conflict;
            setConflict(null);
            setReady(false);
            go?.();
          }}
          style={s.hiddenAlt}
          testID="conflict-start-new"
        >
          <Text style={s.altText}>Discard and start new</Text>
        </Pressable>
      </Dialog>
    </SafeAreaView>
  );
}

function setField(w: LiveWorkout, ei: number, si: number, patch: Partial<LiveWorkout['exercises'][number]['sets'][number]>): LiveWorkout {
  return {
    ...w,
    exercises: w.exercises.map((x, i) => (i !== ei ? x : { ...x, sets: x.sets.map((st, j) => (j !== si ? st : { ...st, ...patch })) })),
  };
}

function removeSet(w: LiveWorkout, ei: number, si: number): LiveWorkout {
  return { ...w, exercises: w.exercises.map((x, i) => (i !== ei ? x : { ...x, sets: x.sets.filter((_, j) => j !== si) })) };
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { fontFamily: fonts.bold, fontSize: 16, color: colors.textMuted },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, textTransform: 'uppercase', color: colors.text },
  clock: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.error },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exName: { fontFamily: fonts.heavy, fontSize: 16, lineHeight: 20, color: colors.text },
  muted: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.text },
  colHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, marginTop: 2 },
  colText: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 0.8, color: colors.textMuted },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 4, borderRadius: 12 },
  setDone: { backgroundColor: isDark ? '#3A2E12' : '#FFE7A8' },
  onDone: { color: isDark ? '#E9D9B8' : '#6B5A45' },
  setNo: { width: 36, height: 36, borderRadius: 10, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  setNoText: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  prev: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  num: {
    width: 60,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.field,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.text,
  },
  numDone: { borderColor: palette.ink, backgroundColor: isDark ? '#4A3B1A' : '#FFF4D6', color: isDark ? palette.chalk : palette.ink },
  tick: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  tickOn: { backgroundColor: palette.sun, borderColor: palette.ink, borderBottomWidth: 4 },
  restSetting: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  restChip: { height: 36, minWidth: 48, paddingHorizontal: 8, borderRadius: 10, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  restChipOn: { backgroundColor: palette.sun, borderColor: palette.ink },
  restChipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  rest: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: isDark ? colors.inkRaised : palette.ink,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 2,
    borderTopColor: isDark ? colors.line : palette.ink,
  },
  restLbl: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1.2, color: palette.sun },
  restNum: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: palette.chalk },
  restBtn: { height: 48, minWidth: 56, paddingHorizontal: 10, borderRadius: 14, borderWidth: 2, borderColor: '#5A4A3A', alignItems: 'center', justifyContent: 'center' },
  restBtnText: { fontFamily: fonts.display, fontSize: 18, color: palette.chalk },
  hiddenAlt: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: colors.line },
  altText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
});
