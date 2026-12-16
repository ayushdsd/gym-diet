/**
 * Workout plans: your current plan, "Build my plan", and the ready-made plans.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts, palette } from '../../constants/theme';
import { Btn, Card, Hero, IconBtn, Overline, ScreenHead } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { Thumb } from '../../components/coach/WorkoutBits';
import { useWorkout } from '../../store/useWorkout';
import { dayMinutes, getTemplate, Template, TEMPLATES } from '../../utils/workouts';

function Tag({ label }: { label: string }) {
  return (
    <View style={s.tag}>
      <Text style={s.tagText}>{label}</Text>
    </View>
  );
}

function TemplateCard({ t, current, onPress }: { t: Template; current: boolean; onPress: () => void }) {
  const ids = Array.from(new Set(t.days.flatMap((d) => d.exercises.map((e) => e.id)))).slice(0, 4);
  return (
    <Pressable
      testID={`template-${t.key}`}
      accessibilityRole="button"
      accessibilityLabel={`${t.name}. ${t.perWeek} days a week, about ${t.minutes} minutes. ${t.blurb}`}
      onPress={onPress}
      style={({ pressed }) => [s.tpl, pressed ? { transform: [{ translateY: 2 }], borderBottomWidth: 3 } : null]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={s.tplName}>{t.name}</Text>
          <Text style={s.tplBlurb}>{t.blurb}</Text>
        </View>
        <View style={s.days}>
          <Text style={s.daysNum}>{t.perWeek}</Text>
          <Text style={s.daysLbl}>DAYS</Text>
        </View>
      </View>
      <View style={s.tags}>
        <Tag label={`~${t.minutes} MIN`} />
        <Tag label={t.level === 'beginner' ? 'BEGINNER' : 'INTERMEDIATE'} />
        <Tag label={t.where === 'home' ? 'HOME' : 'GYM'} />
        {current ? <View style={[s.tag, { backgroundColor: palette.sun, borderColor: palette.ink }]}><Text style={[s.tagText, { color: palette.ink }]}>YOUR PLAN</Text></View> : null}
      </View>
      <View style={s.split}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {ids.map((id) => (
            <Thumb key={id} id={id} size={34} />
          ))}
        </View>
        <Text style={s.splitText} numberOfLines={1}>
          {t.days.map((d) => d.name.replace(/ [ABC]$/, '')).filter((n, i, a) => a.indexOf(n) === i).join(' · ')}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Plans() {
  const router = useRouter();
  const plan = useWorkout((st) => st.plan);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/coach'));
  const mineMinutes = plan ? Math.round(plan.days.reduce((n, d) => n + dayMinutes(d), 0) / Math.max(1, plan.days.length)) : 0;

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}>
        <View style={{ flexDirection: 'row' }}>
          <IconBtn name="back" label="Back" onPress={back} testID="plans-back" />
        </View>
        <ScreenHead over="Train with a plan" title="Plans" />

        {plan ? (
          <Pressable
            testID="my-plan"
            accessibilityRole="button"
            accessibilityLabel={`Your plan: ${plan.name}. Open`}
            onPress={() => router.push({ pathname: '/(tabs)/plan', params: { source: 'mine' } })}
          >
            <Card>
              <Overline>Your plan</Overline>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.mineName}>{plan.name}</Text>
                  <Text style={s.mineMeta}>
                    {plan.days.length} days a week · ~{mineMinutes} min · next: {plan.days[plan.next_day ?? 0]?.name}
                  </Text>
                </View>
                <Ic name="chev" color={colors.textMuted} size={22} sw={2.4} />
              </View>
            </Card>
          </Pressable>
        ) : null}

        <Hero pad={16}>
          <Overline color={palette.sun} size={12}>
            Made for you
          </Overline>
          <Text style={s.heroTitle}>Build my plan</Text>
          <Text style={s.heroSub}>Your goal, your days, your time, gym or home. We pick the exercises from the library.</Text>
          <Btn title="Build my plan" icon="sparkle" onPress={() => router.push('/(tabs)/plan-builder')} style={{ marginTop: 14 }} testID="open-builder" />
        </Hero>

        <Overline style={{ marginTop: 6 }}>Ready-made plans</Overline>
        {TEMPLATES.map((t) => (
          <TemplateCard
            key={t.key}
            t={t}
            current={!!plan && getTemplate(plan.template)?.key === t.key}
            onPress={() => router.push({ pathname: '/(tabs)/plan', params: { template: t.key } })}
          />
        ))}
        <Text style={s.foot}>
          New to the gym? Start with Beginner full body for 6 to 8 weeks, then move to Upper / Lower.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  mineName: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, textTransform: 'uppercase', color: colors.text },
  mineMeta: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  heroTitle: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, textTransform: 'uppercase', color: colors.onHero, marginTop: 2 },
  heroSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.onHeroMuted },
  tpl: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    padding: 14,
    gap: 10,
  },
  tplName: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, textTransform: 'uppercase', color: colors.text },
  tplBlurb: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted, marginTop: 2 },
  days: { width: 58, height: 58, borderRadius: 14, backgroundColor: palette.orange, borderWidth: 2, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  daysNum: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: palette.ink },
  daysLbl: { fontFamily: fonts.heavy, fontSize: 10, letterSpacing: 1, color: palette.ink, marginTop: -2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 8, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  tagText: { fontFamily: fonts.heavy, fontSize: 11, letterSpacing: 0.6, color: colors.text },
  split: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 2, borderTopColor: colors.divider, paddingTop: 10 },
  splitText: { flex: 1, fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted, textAlign: 'right' },
  foot: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 4 },
});
