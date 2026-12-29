/**
 * Today: the bento. Protein is the hero number; calories are a neutral guide.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LiftScrollView } from "../../components/fun/LiftScrollView";
import { useFocusEffect, useRouter } from "expo-router";
import { MemberAvatar } from "../../components/launch/MemberAvatar";
import { colors, fonts, isDark, palette } from "../../constants/theme";
import { apiService, Board, Checkin, FoodStyle, RecentMeal, StreakSummary } from "../../services/api";
import { ensureMealReminders } from "../../services/notificationService";
import { useMeals } from "../../store/useMeals";
import { firstName, useProfile } from "../../store/useProfile";
import { useUI } from "../../store/useUI";
import { haptics } from "../../utils/haptics";
import { applyMealSaved } from "../../utils/mealSaved";
import { dayLabel, mealLabel, mealTypeNow, nextMeal, to12h } from "../../utils/mealTimes";
import { Ic, IcName } from "../../components/launch/Ic";
import { Card, Chip, Hero, Overline } from "../../components/launch/Kit";
import { ShakerMeter } from "../../components/fun/ShakerMeter";
import { WaterTile } from "../../components/fun/WaterTile";
import { SlamNumber } from "../../components/power/Power";
import { LoggedToast } from "../../components/log/LoggedToast";
import { mealTitle } from "../../components/log/useSaveMeal";
import { ErrorState, Skeleton } from "../../components/ui";

const IDEAS: Record<FoodStyle | "default", [string, string]> = {
  veg: ["A paneer roll or 2 katori dal gets you there.", "A glass of milk or a katori of curd does it."],
  jain: ["Paneer bhurji or 2 katori moong dal gets you there.", "A glass of milk or a katori of curd does it."],
  egg: ["A paneer roll or 2 eggs + dal gets you there.", "One glass of milk or 2 eggs does it."],
  nonveg: ["A chicken roll or 2 eggs + dal gets you there.", "One glass of milk or 2 eggs does it."],
  default: ["A paneer roll or 2 eggs + dal gets you there.", "One glass of milk or 2 eggs does it."],
};

export function proteinLine(protein: number, target: number, style: FoodStyle | null | undefined): string {
  const left = Math.max(0, target - protein);
  if (left === 0) return "Target hit. Anything more is a bonus.";
  const ideas = IDEAS[style || "default"];
  return `${left} g to go. ${left > 20 ? ideas[0] : ideas[1]}`;
}

function formatTime(iso: string) {
  const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z");
  return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function SmallTile({
  icon,
  label,
  value,
  sub,
  bg,
  fg,
  onPress,
  onLongPress,
  a11y,
  hint,
  testID,
}: {
  icon: IcName;
  label: string;
  value: string;
  sub: string;
  bg?: string;
  fg?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  a11y: string;
  hint?: string;
  testID?: string;
}) {
  const c = fg || colors.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={hint}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [s.small, { backgroundColor: bg || colors.surface }, pressed ? s.pressed : null]}
    >
      <View style={s.smallHead}>
        <Ic name={icon} color={c} size={18} sw={2.4} />
        <Overline color={c} size={12}>
          {label}
        </Overline>
      </View>
      <Text style={[s.smallVal, { color: c }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[s.smallSub, { color: c }]} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

export default function Today() {
  const router = useRouter();
  const { height: H, width: W } = useWindowDimensions();
  const profile = useProfile((p) => p.profile);
  const todayMeals = useMeals((m) => m.todayMeals);
  const totals = useMeals((m) => m.macroTotals);
  const version = useUI((u) => u.dataVersion);
  const [streak, setStreak] = useState<StreakSummary | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [checkin, setCheckin] = useState<Checkin | null>(null);
  const [recent, setRecent] = useState<RecentMeal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [repeating, setRepeating] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [p] = await Promise.all([
        useProfile.getState().load(),
        useMeals.getState().refreshToday(),
        apiService.getStreak().then(setStreak).catch(() => {}),
        apiService.getBoard().then(setBoard).catch(() => {}),
        apiService.getCheckin().then((c) => { water.current = c.water_glasses; setCheckin(c); }).catch(() => {}),
        apiService.getRecentMeals().then((r) => setRecent(r.recent || [])).catch(() => {}),
      ]);
      if (!p) throw new Error("profile");
      useMeals.getState().setCalorieTarget(p.targets.calories);
      setError(false);
      ensureMealReminders(p.targets.protein).catch(() => {});
    } catch {
      setError(!useProfile.getState().profile);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [version]);
  useFocusEffect(
    useCallback(() => {
      if (loaded) load();
    }, [loaded])
  );

  // Quick taps stack up: count from the latest value, not the last render's
  const water = useRef<number | null>(null);
  if (checkin && water.current === null) water.current = checkin.water_glasses;
  const addWater = async (delta: number) => {
    if (!checkin) return;
    const next = Math.max(0, Math.min(30, (water.current ?? checkin.water_glasses) + delta));
    if (next === water.current) return;
    water.current = next;
    setCheckin((c) => (c ? { ...c, water_glasses: next } : c));
    try {
      const res = await apiService.updateCheckin({ water_glasses: next });
      if (water.current === res.water_glasses) setCheckin(res);
    } catch {
      apiService
        .getCheckin()
        .then((c) => {
          water.current = c.water_glasses;
          setCheckin(c);
        })
        .catch(() => {});
    }
  };

  const repeat = async (m: RecentMeal) => {
    setRepeating(m.id);
    try {
      const type = mealTypeNow(profile?.meal_times);
      const res = await apiService.repeatMeal(m.id, { meal_type: type });
      haptics.success();
      await applyMealSaved(res);
      useUI.getState().bump();
      useUI.getState().showToast({
        meal: res.meal,
        title: mealTitle(type, res.meal.items || [], res.meal.description),
        protein: res.meal.protein,
        xp: res.gamification?.xp_awarded || 0,
        gamification: res.gamification,
      });
    } catch {
      haptics.error();
    } finally {
      setRepeating(null);
    }
  };

  if (!profile && !loaded) {
    return (
      <SafeAreaView style={s.screen} edges={["top"]}>
        <View style={{ padding: 16, gap: 12 }}>
          <Skeleton height={60} />
          <Skeleton height={190} radius={20} />
          <Skeleton height={140} radius={16} />
          <Skeleton height={110} radius={16} />
        </View>
      </SafeAreaView>
    );
  }
  if (!profile) {
    return (
      <SafeAreaView style={s.screen} edges={["top"]}>
        <ErrorState offline message="Pull down or tap to try again. The server may be waking up." onAction={load} />
      </SafeAreaView>
    );
  }

  const target = profile.targets.protein || 1;
  const protein = totals.protein;
  const pct = Math.round((protein / target) * 100);
  const kcalTarget = profile.targets.calories || 1;
  const kcalLeft = kcalTarget - totals.calories;
  const big = W >= 400 ? 80 : 72;
  const ringSize = W >= 400 ? 124 : 112;
  const days = streak?.current_streak ?? 0;
  const ticks = days > 0 ? ((days - 1) % 7) + 1 : 0;
  const next = nextMeal(profile.meal_times);
  const me = board?.me;
  const gap = H < 900 ? 12 : 16;
  const onVio = colors.onViolet;
  const repeatable = recent.slice(0, 3);

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <LiftScrollView testID="today-scroll" contentContainerStyle={{ padding: 16, paddingBottom: 120, gap }} onRefresh={load}>
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <Overline>{dayLabel()}</Overline>
            <Text accessibilityRole="header" style={s.hello} numberOfLines={2}>
              Let&apos;s go, {firstName(profile)}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Level ${profile.level}, open profile`} onPress={() => router.push("/(tabs)/you")} style={s.lvl} testID="level-pill">
            <MemberAvatar url={profile.avatar_url} initials={profile.initials || "A"} bg={colors.violet} fg={onVio} size={36} testID="level-avatar" />
            <Text style={s.lvlText} numberOfLines={1}>
              LV {profile.level}
            </Text>
          </Pressable>
        </View>

        <Hero pad={16}>
          <View style={s.rowBetween}>
            <Overline color={palette.sun}>Protein today</Overline>
            <Text style={s.heroMeta}>Target {target} g</Text>
          </View>
          <View style={[s.rowBetween, { marginTop: 6, gap: 8 }]}>
            <View style={s.baseline} accessible accessibilityLabel={`${protein} grams of protein today, ${pct} percent of your ${target} gram target`}>
              <SlamNumber value={protein} style={[s.heroNum, { fontSize: big, lineHeight: Math.round(big * 1.12) }]} testID="protein-today" />
              <Text style={s.heroG}>G</Text>
            </View>
            <ShakerMeter value={protein} target={target} height={ringSize} />
          </View>
          <Text style={s.heroLine}>{proteinLine(protein, target, profile.food_style)}</Text>
        </Hero>

        <View style={s.row}>
          <Card pad={14} style={{ flex: 1, minWidth: 0 }}>
            <Overline>Calories</Overline>
            <View style={[s.baseline, { marginTop: 8, gap: 4 }]}>
              <Text style={s.kcal} numberOfLines={1} adjustsFontSizeToFit>
                {totals.calories.toLocaleString("en-IN")}
              </Text>
              <Text style={s.kcalOf}>/ {kcalTarget.toLocaleString("en-IN")}</Text>
            </View>
            <View style={s.track} accessible accessibilityLabel={`${totals.calories} of about ${kcalTarget} calories`}>
              <View style={[s.trackFill, { width: `${Math.min(100, (totals.calories / kcalTarget) * 100)}%` }]} />
            </View>
            <Text style={s.tileSub}>{kcalLeft >= 0 ? `${kcalLeft.toLocaleString("en-IN")} left today` : `${(-kcalLeft).toLocaleString("en-IN")} over the guide`}</Text>
          </Card>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Streak: ${days} days, ${streak?.freezes ?? 0} freezes. Open streak`}
            onPress={() => router.push("/(tabs)/streak")}
            style={({ pressed }) => [s.streak, pressed ? s.pressed : null]}
            testID="streak-tile"
          >
            <View style={s.rowBetween}>
              <Overline color={palette.ink}>Streak</Overline>
              <View style={s.freeze}>
                <Ic name="snow" color={palette.ink} size={16} sw={2.4} />
                <Text style={s.freezeText}>{streak?.freezes ?? 0}</Text>
              </View>
            </View>
            <View style={[s.baseline, { marginTop: 8, gap: 6 }]}>
              <Text style={s.streakNum}>{days}</Text>
              <Text style={s.streakDays}>{days === 1 ? "DAY" : "DAYS"}</Text>
            </View>
            <View style={s.ticks}>
              {Array.from({ length: 7 }, (_, i) => (
                <View key={i} style={[s.tick, { backgroundColor: i < ticks ? palette.ink : "rgba(13,11,9,0.18)" }]} />
              ))}
            </View>
            <Text style={[s.tileSub, { color: palette.ink }]} numberOfLines={1}>
              {streak?.logged_today ? "Locked in today" : days ? "Log today to keep it" : "Log a meal to start"}
            </Text>
          </Pressable>
        </View>

        <View style={[s.row, { gap: 10 }]}>
          <SmallTile
            icon="trophy"
            label={board?.solo ? "League" : "Gym"}
            value={board?.opted_out || !me ? "—" : `#${me.rank}`}
            sub={board?.opted_out ? "Board off" : !me ? "No board yet" : board?.to_next ? `${board.to_next.points} pts to #${board.to_next.rank}` : me.points ? "Top of the board" : "Log to score"}
            bg={colors.violet}
            fg={onVio}
            onPress={() => router.push("/(tabs)/gym")}
            a11y={`${board?.solo ? "Solo league" : "Gym board"}${me ? `: rank ${me.rank}, ${me.points} points` : ""}`}
            testID="gym-tile"
          />
          <WaterTile glasses={checkin?.water_glasses ?? 0} goal={checkin?.water_goal ?? 8} onAdd={() => addWater(1)} onRemove={() => addWater(-1)} />
          <SmallTile
            icon="clock"
            label="Next"
            value={next ? to12h(next.time, false) : "—"}
            sub={next ? mealLabel(next.type) : "No reminders"}
            onPress={() => useUI.getState().openLog(next ? { mealType: next.type } : {})}
            a11y={next ? `Next meal: ${mealLabel(next.type)} at ${to12h(next.time)}. Log it` : "Log a meal"}
            testID="next-tile"
          />
        </View>

        {repeatable.length ? (
          <View>
            <Overline style={{ marginBottom: 8 }}>Log again in one tap</Overline>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {repeatable.map((m) => (
                <Chip
                  key={m.id}
                  icon="repeat"
                  label={repeating === m.id ? "Logging…" : m.description || "Meal"}
                  accessibilityLabel={`Log ${m.description || "this meal"} again`}
                  onPress={() => repeat(m)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {todayMeals.length ? (
          <Card pad={14}>
            <Overline size={12}>Latest meals</Overline>
            {todayMeals
              .slice()
              .reverse()
              .map((m, i) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.description || "Meal"}, ${m.protein} grams protein. Edit`}
                  onPress={() => useUI.getState().openLog({ editMeal: m })}
                  style={[s.meal, i ? { borderTopWidth: 1, borderTopColor: colors.divider } : null]}
                >
                  <Text style={s.mealTime}>{formatTime(m.created_at)}</Text>
                  <Text style={s.mealName} numberOfLines={1}>
                    {m.description || "Meal"}
                  </Text>
                  <Text style={s.mealP}>{m.protein} G</Text>
                </Pressable>
              ))}
          </Card>
        ) : loaded ? (
          <Card pad={14}>
            <Overline size={12}>Latest meals</Overline>
            <Text style={[s.tileSub, { marginTop: 8 }]}>Nothing logged yet today. Tap LOG and type it like you’d text a friend.</Text>
          </Card>
        ) : null}
        {error ? <Text style={s.err}>Some numbers couldn’t load. Pull down to retry.</Text> : null}
      </LiftScrollView>
      <LoggedToast />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  hello: { marginTop: 6, fontFamily: fonts.display, fontSize: 34, lineHeight: 40, textTransform: "uppercase", color: colors.text },
  // 48 tall with a 2px line leaves 44: a 36 avatar sits 4 from the top, bottom and left
  lvl: { height: 48, flexShrink: 0, paddingLeft: 4, paddingRight: 14, borderRadius: 24, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 8 },
  // Android adds uneven space around Anton unless the font padding is off and the line is fixed
  lvlText: { fontFamily: fonts.display, fontSize: 18, lineHeight: 28, letterSpacing: 0.7, color: colors.text, includeFontPadding: false, textAlignVertical: "center" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  baseline: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  heroMeta: { fontFamily: fonts.semibold, fontSize: 14, color: colors.onHeroMuted },
  heroNum: { fontFamily: fonts.display, color: colors.onHero },
  heroG: { fontFamily: fonts.display, fontSize: 28, color: colors.onHeroMuted },
  ringPct: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.onHero },
  ringSub: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onHeroMuted },
  heroLine: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.onHero, marginTop: 4 },
  row: { flexDirection: "row", gap: 10 },
  kcal: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, color: colors.text, flexShrink: 1 },
  kcalOf: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.track, marginTop: 12, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 5, backgroundColor: colors.text },
  tileSub: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, color: colors.textMuted, marginTop: 8 },
  streak: {
    flex: 1,
    minWidth: 0,
    backgroundColor: palette.sun,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: isDark ? palette.sun : colors.line,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 16,
    padding: 14,
  },
  freeze: { flexDirection: "row", alignItems: "center", gap: 4 },
  freezeText: { fontFamily: fonts.bold, fontSize: 14, color: palette.ink },
  streakNum: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, color: palette.ink },
  streakDays: { fontFamily: fonts.bold, fontSize: 14, color: palette.ink },
  ticks: { flexDirection: "row", gap: 3, marginTop: 12 },
  tick: { flex: 1, height: 22, borderRadius: 4 },
  small: {
    flex: 1,
    minWidth: 0,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 16,
    padding: 12,
  },
  smallHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  smallVal: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, marginTop: 8 },
  smallSub: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17, marginTop: 4 },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 4 },
  meal: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 10 },
  mealTime: { width: 44, fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted },
  mealName: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  mealP: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  err: { fontFamily: fonts.semibold, fontSize: 14, color: colors.error, textAlign: "center" },
});
