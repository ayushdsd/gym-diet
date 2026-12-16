/**
 * "Build my plan": five quick choices, then simple rules pick a split and the
 * exercises from the library (utils/workouts.buildPlan). The result opens as a
 * draft the member can swap around before saving.
 */
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts } from '../../constants/theme';
import { Btn, Card, Chip, IconBtn, Overline, ScreenHead } from '../../components/launch/Kit';
import { useProfile } from '../../store/useProfile';
import { useWorkout } from '../../store/useWorkout';
import { BuilderInput, buildPlan, exerciseCount, Goal, goalFromProfile, Level, Where } from '../../utils/workouts';

const GOALS: { key: Goal; label: string }[] = [
  { key: 'muscle', label: 'Build muscle' },
  { key: 'strength', label: 'Get stronger' },
  { key: 'fat_loss', label: 'Lose fat' },
  { key: 'fit', label: 'Stay fit' },
];
const DAYS = [2, 3, 4, 5, 6];
const MINUTES = [30, 45, 60, 75];

const SPLIT_TEXT: Record<number, (l: Level) => string> = {
  2: () => 'Full body, twice a week',
  3: (l) => (l === 'beginner' ? 'Full body, 3 different days' : 'Push, Pull, Legs'),
  4: () => 'Upper, Lower, Upper, Lower',
  5: () => 'Upper, Lower, Push, Pull, Legs',
  6: () => 'Push, Pull, Legs, twice',
};

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Overline>{title}</Overline>
      <View style={s.row}>{children}</View>
    </View>
  );
}

export default function PlanBuilder() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useProfile((st) => st.profile);
  const setDraft = useWorkout((st) => st.setDraft);
  const [input, setInput] = useState<BuilderInput>({
    goal: goalFromProfile(profile?.goal_type),
    days: 3,
    minutes: 45,
    where: 'gym',
    level: 'beginner',
  });
  const set = (patch: Partial<BuilderInput>) => setInput((cur) => ({ ...cur, ...patch }));
  const preview = useMemo(() => buildPlan(input), [input]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/plans'));

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 220, gap: 18 }}>
        <View style={{ flexDirection: 'row' }}>
          <IconBtn name="back" label="Back" onPress={back} testID="builder-back" />
        </View>
        <ScreenHead over="5 quick choices" title="Build my plan" size={34} />

        <Group title="Your goal">
          {GOALS.map((g) => (
            <Chip key={g.key} label={g.label} selected={input.goal === g.key} onPress={() => set({ goal: g.key })} testID={`goal-${g.key}`} />
          ))}
        </Group>

        <Group title="Days a week">
          {DAYS.map((d) => (
            <Chip key={d} label={String(d)} selected={input.days === d} onPress={() => set({ days: d })} style={{ minWidth: 56 }} testID={`days-${d}`} accessibilityLabel={`${d} days a week`} />
          ))}
        </Group>

        <Group title="Time per session">
          {MINUTES.map((m) => (
            <Chip key={m} label={`${m} min`} selected={input.minutes === m} onPress={() => set({ minutes: m })} testID={`minutes-${m}`} />
          ))}
        </Group>

        <Group title="Where you train">
          {(['gym', 'home'] as Where[]).map((w) => (
            <Chip key={w} label={w === 'gym' ? 'Gym' : 'Home, dumbbells'} icon={w === 'gym' ? 'dumbbell' : 'home'} selected={input.where === w} onPress={() => set({ where: w })} testID={`where-${w}`} />
          ))}
        </Group>

        <Group title="Experience">
          {(['beginner', 'intermediate'] as Level[]).map((l) => (
            <Chip key={l} label={l === 'beginner' ? 'New or coming back' : 'Training 6+ months'} selected={input.level === l} onPress={() => set({ level: l })} testID={`level-${l}`} />
          ))}
        </Group>

        <Card>
          <Overline>You'll get</Overline>
          <Text style={s.split} testID="builder-preview">
            {SPLIT_TEXT[input.days](input.level)}
          </Text>
          <Text style={s.meta}>
            {exerciseCount(input.minutes)} exercises a day · reps {preview.days[0]?.exercises[0]?.reps ?? '8-12'} on the big lifts
            {input.where === 'home' ? ' · dumbbells and body weight only' : ''}
          </Text>
          <Text style={[s.meta, { marginTop: 6 }]}>You can swap any exercise on the next screen.</Text>
        </Card>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Btn
          title="Build my plan"
          icon="sparkle"
          testID="build-plan"
          onPress={() => {
            setDraft(preview);
            router.push({ pathname: '/(tabs)/plan', params: { source: 'draft' } });
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  split: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, textTransform: 'uppercase', color: colors.text, marginTop: 2 },
  meta: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 12, backgroundColor: colors.background, borderTopWidth: 2, borderTopColor: colors.line },
});
