/**
 * Top of the Coach tab: the workout in progress, else the next day of the plan,
 * else a nudge to pick a plan. Plus this week's count and the last workout.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors, fonts, palette } from '../../constants/theme';
import { Btn, Hero, LinkBtn, Overline } from '../launch/Kit';
import { Ic } from '../launch/Ic';
import { Thumb } from './WorkoutBits';
import { useWorkout } from '../../store/useWorkout';
import { groupLabel } from '../../utils/exercises';
import { dayMinutes, dayMuscles, fmtDuration, fmtVolume, liveStats } from '../../utils/workouts';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function when(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.floor((new Date(today.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return DAY[d.getDay()];
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function TodayWorkout() {
  const router = useRouter();
  const { plan, planLoaded, recent, thisWeek, live, load, loadLive } = useWorkout();
  const [now, setNow] = useState(Date.now());

  useFocusEffect(
    useCallback(() => {
      load();
      loadLive();
      setNow(Date.now());
    }, [load, loadLive]),
  );
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [live]);

  const lastW = recent[0];
  const footer = (
    <View style={s.foot}>
      <Text style={s.footText} numberOfLines={1}>
        <Text style={s.footStrong}>{thisWeek}</Text> {thisWeek === 1 ? 'workout' : 'workouts'} this week
        {lastW ? ` · last: ${lastW.name}, ${when(lastW.finished_at)}, ${fmtVolume(lastW.volume_kg)}` : ''}
      </Text>
    </View>
  );

  if (live) {
    const st = liveStats(live);
    const mins = Math.floor((now - new Date(live.startedAt).getTime()) / 1000);
    return (
      <Hero pad={16}>
        <Overline color={palette.sun} size={12}>
          Workout in progress
        </Overline>
        <Text style={s.title}>{live.name}</Text>
        <Text style={s.sub}>
          Started {fmtDuration(mins)} ago · {st.done} of {st.total} sets done
        </Text>
        <Btn
          title="Resume workout"
          icon="play"
          onPress={() => router.push({ pathname: '/(tabs)/workout', params: { day: '', blank: '' } })}
          style={{ marginTop: 14 }}
          testID="resume-workout"
        />
      </Hero>
    );
  }

  if (plan) {
    const di = Math.min(plan.next_day ?? 0, plan.days.length - 1);
    const day = plan.days[di];
    return (
      <View style={{ gap: 0 }}>
        <Hero pad={16}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Overline color={palette.sun} size={12}>
                {`Up next · day ${di + 1} of ${plan.days.length}`}
              </Overline>
              <Text style={s.title}>{day.name}</Text>
              <Text style={s.sub}>
                {day.exercises.length} exercises · ~{dayMinutes(day)} min · {dayMuscles(day).map((g) => groupLabel(g as never)).join(', ')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open your plan, ${plan.name}`}
              onPress={() => router.push({ pathname: '/(tabs)/plan', params: { source: 'mine' } })}
              style={s.planBtn}
              testID="open-my-plan"
            >
              <Ic name="list" color={colors.onHero} size={20} sw={2.4} />
            </Pressable>
          </View>
          <View style={s.thumbs}>
            {day.exercises.slice(0, 5).map((e, i) => (
              <Thumb key={`${e.id}-${i}`} id={e.id} size={38} />
            ))}
            {day.exercises.length > 5 ? <Text style={s.more}>+{day.exercises.length - 5}</Text> : null}
          </View>
          <Btn
            title="Start workout"
            icon="play"
            onPress={() => router.push({ pathname: '/(tabs)/workout', params: { day: String(di), blank: '' } })}
            style={{ marginTop: 14 }}
            testID="start-workout"
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
            <LinkBtn title="Other day" color={colors.onHero} onPress={() => router.push({ pathname: '/(tabs)/plan', params: { source: 'mine' } })} testID="other-day" />
            <LinkBtn title="Empty workout" color={colors.onHero} onPress={() => router.push({ pathname: '/(tabs)/workout', params: { day: '', blank: '1' } })} testID="blank-workout" />
          </View>
        </Hero>
        {footer}
      </View>
    );
  }

  if (!planLoaded) return <View style={s.skeleton} />;

  return (
    <View>
      <Hero pad={16}>
        <Overline color={palette.sun} size={12}>
          Workouts
        </Overline>
        <Text style={s.title}>Train with a plan</Text>
        <Text style={s.sub}>Pick a ready-made plan or build one for your goal, days and time. Log every set, rest timer included.</Text>
        <Btn title="Pick a plan" icon="list" onPress={() => router.push('/(tabs)/plans')} style={{ marginTop: 14 }} testID="pick-plan" />
        <View style={{ alignItems: 'flex-start', marginTop: 2 }}>
          <LinkBtn title="Just log a workout" color={colors.onHero} onPress={() => router.push({ pathname: '/(tabs)/workout', params: { day: '', blank: '1' } })} testID="blank-workout" />
        </View>
      </Hero>
      {thisWeek || lastW ? footer : null}
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, textTransform: 'uppercase', color: colors.onHero, marginTop: 2 },
  sub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.onHeroMuted },
  planBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: colors.inkLine, alignItems: 'center', justifyContent: 'center' },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  more: { fontFamily: fonts.display, fontSize: 18, color: colors.onHero, marginLeft: 4 },
  foot: { paddingHorizontal: 4, paddingTop: 8 },
  footText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  footStrong: { fontFamily: fonts.heavy, color: colors.text },
  skeleton: { height: 180, borderRadius: 16, backgroundColor: colors.surfaceRaised },
});
