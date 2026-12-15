import { FlameIcon, SnowflakeIcon, UtensilsIcon, TrashIcon, ChevronRightIcon, CheckIcon, PlusIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, RefreshControl, StyleSheet, Image, Pressable, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeOutLeft, LinearTransition, useSharedValue, useAnimatedStyle, withTiming, Easing } from "react-native-reanimated";
import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { XPProgressBar } from "../../components/XPProgressBar";
import { ConfettiAnimation } from "../../components/ConfettiAnimation";
import { LevelBadge } from "../../components/LevelBadge";
import { XPGainAnimation } from "../../components/XPGainAnimation";
import { BadgeUnlockPopup } from "../../components/BadgeUnlockPopup";
import { MonthlyGoalPreview } from "../../components/MonthlyGoalPreview";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { useXPAnimation } from "../../hooks/useXPAnimation";
import { useMonthlyGoalTracker } from "../../hooks/useMonthlyGoalTracker";
import { apiService } from "../../services/api";
import { ensureMealReminders } from "../../services/notificationService";
import { MEAL_TYPE_LABELS } from "../../utils/meals";
import { useAuth } from "../../store/useAuth";
import { useMeals } from "../../store/useMeals";
import { useGamification } from "../../store/useGamification";
import { useGym } from "../../store/useGym";
import { useUI } from "../../store/useUI";
import { haptics } from "../../utils/haptics";
import { colors, spacing, borderRadius, type, gutter, fonts, card } from "../../constants/theme";
import { Button, Card, ErrorState, IconButton, SectionHeader, Skeleton } from "../../components/ui";
import { ScaleTouchable } from "../../components/ScaleTouchable";
import { SlamNumber, StreakBand, SunsetStripe, TicketBar } from "../../components/power/Power";

const DEFAULT_MACRO_TARGETS = {
  protein: 150,
  carbs: 250,
  fats: 60,
  calories: 2000,
};

const pct = (v: number, t: number) => (t > 0 ? (v / t) * 100 : 0);

function formatTime(iso: string) {
  try {
    const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z");
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Animated horizontal fill used by the calorie gauge and macro bars. */
function Bar({ value, color, height = 8 }: { value: number; color: string; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.max(0, Math.min(100, value)), { duration: 800, easing: Easing.out(Easing.exp) });
  }, [value]);
  const s = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.track, overflow: "hidden" }}>
      <Animated.View style={[{ height: "100%", borderRadius: height, backgroundColor: color }, s]} />
    </View>
  );
}

function MacroCard({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const p = pct(value, target);
  return (
    <View style={styles.macroCard} accessible accessibilityLabel={`${label}: ${value} of ${target} grams`}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      <Text style={styles.macroTarget} numberOfLines={1}>OF {target}G</Text>
      <Bar value={p} color={color} height={6} />
    </View>
  );
}
export default function Dashboard() {
  const router = useRouter();
  const token = useAuth((s) => s.token);
  const { macroTotals, setMacroTotals, todayMeals, setTodayMeals, deleteMeal } = useMeals();
  const openMealSheet = useUI((s) => s.setMealSheetOpen);

  const { totalXp, currentLevel, currentStreak, streakFreezeCount, fetchGamificationData } = useGamification();

  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [progress, setProgress] = useState({ total_xp: 0, level: 0, streak_days: 0 });
  const [showConfetti, setShowConfetti] = useState(false);
  const [macroTargets, setMacroTargets] = useState(DEFAULT_MACRO_TARGETS);
  const { xpGain, badgeUnlock, triggerXPGain, clearXPGain, clearBadgeUnlock, checkForBadgeUnlock } = useXPAnimation();

  const { monthlyGoals, loading: loadingMonthly, refresh: refreshMonthlyGoals } = useMonthlyGoalTracker(token);
  const [userName, setUserName] = useState("");
  const { gymData, setGymData } = useGym();

  // Custom modal for delete confirmation
  const deleteModal = useCustomModal();

  useEffect(() => {
    const loadUserName = async () => {
      try {
        if (token) {
          apiService.setToken(token);
          const profile = await apiService.getUserProfile();
          const name = profile.email?.split("@")[0] || "";
          setUserName(name);

          // Load gym data
          if (profile.gym && !gymData) {
            setGymData({
              id: profile.gym.id,
              name: profile.gym.name,
              location: profile.gym.location,
              logo_url: profile.gym.logo_url,
              primary_color: profile.gym.primary_color,
              description: profile.gym.description,
            });
          }
        }
      } catch (error) {
        console.error("Failed to load user name:", error);
      }
    };
    loadUserName();
  }, [token]);

  const loadData = async (isRefresh = false) => {
    try {
      if (token) {
        apiService.setToken(token);
        const [dailyData, progressData, targetsData, mealsData] = await Promise.all([
          apiService.getDailyTotals(),
          apiService.getUserProgress(),
          apiService.getUserTargets(),
          fetch(`${apiService.baseUrl}/meals/today`, {
            headers: { Authorization: `Bearer ${token}` },
          }).then((res) => res.json()),
        ]);

        if (isRefresh && progress.total_xp > 0) {
          const xpDiff = progressData.total_xp - progress.total_xp;
          if (xpDiff > 0) {
            triggerXPGain(xpDiff);
            haptics.success();
          }

          checkForBadgeUnlock(progress.level, progressData.level, progressData.streak_days);
        }

        setMacroTotals(dailyData.totals);
        setTodayMeals(Array.isArray(mealsData) ? mealsData : []);
        setProgress(progressData);
        setMacroTargets(targetsData);
        useMeals.getState().setCalorieTarget(targetsData.calories);
        setLoadError(false);
        setLoaded(true);

        // Rebuild meal reminders from today's meals (skips meals already logged)
        ensureMealReminders(targetsData.protein).catch(() => {});

        // Same rule as the server's daily goal: protein >= 90%, calories within 10%
        const allMacrosHit =
          dailyData.totals.protein >= targetsData.protein * 0.9 &&
          Math.abs(dailyData.totals.calories - targetsData.calories) <= targetsData.calories * 0.1;

        if (allMacrosHit && !showConfetti) {
          setShowConfetti(true);
          haptics.success();
          setTimeout(() => setShowConfetti(false), 3000);
        }
      }
    } catch (error) {
      console.error("Failed to load dashboard data:", error);
      setLoadError(true);
    }
  };

  useEffect(() => {
    loadData();
    if (token) {
      fetchGamificationData();
    }
  }, [token]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadData(true), refreshMonthlyGoals(), fetchGamificationData()]);
    setRefreshing(false);
  };

  const handleDeleteMeal = async (mealId: number, name: string) => {
    deleteModal.showModal({
      title: "Delete this meal?",
      message: `"${name}" will be removed from today, along with the XP it earned.`,
      confirmText: "Delete",
      cancelText: "Keep it",
      type: "destructive",
      onConfirm: async () => {
        try {
          if (token) {
            apiService.setToken(token);
            const response = await fetch(`${apiService.baseUrl}/meals/${mealId}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });

            if (response.ok) {
              const data = await response.json();

              // Update Zustand store with new XP values
              if (data.xp_removed > 0) {
                useGamification.setState({
                  totalXp: data.new_total_xp,
                  currentLevel: data.new_level,
                });
              }

              // Remove meal from local state
              deleteMeal(mealId);

              // Reload data to update totals
              await loadData();

              haptics.success();
            } else {
              throw new Error("delete_failed");
            }
          }
        } catch (error) {
          console.error("Failed to delete meal:", error);
          deleteModal.showModal({
            title: "Couldn't delete",
            message: "Something went wrong deleting that meal. Check your connection and try again.",
            confirmText: "OK",
            cancelText: "",
            type: "default",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const dateLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });

  // Progress
  const calorieProgress = pct(macroTotals.calories, macroTargets.calories);
  const isGoalReached = calorieProgress >= 90;
  const isOver = calorieProgress > 110;
  const remaining = macroTargets.calories - macroTotals.calories;
  const gaugeColor = isOver ? colors.pink : isGoalReached ? colors.successFill : colors.primary;

  const gymLogo = gymData?.logo_url;
  const narrow = useWindowDimensions().width < 380;
  const showSkeleton = !loaded && !loadError;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceRaised}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.date}>
              {dateLabel}
              {currentLevel ? ` · Level ${currentLevel}` : ""}
            </Text>
            <Text style={[styles.greeting, narrow && styles.greetingNarrow]} numberOfLines={2} accessibilityRole="header">
              {getGreeting()}
              {userName ? `,\n${userName.length > 14 ? userName.slice(0, 13) + "…" : userName}` : ""}
            </Text>
          </View>
          {gymLogo ? <Image source={{ uri: gymLogo }} style={styles.gymLogo} resizeMode="contain" /> : null}
          <ScaleTouchable
            onPress={() => {
              haptics.light();
              router.push("/(tabs)/gamification-profile");
            }}
            accessibilityRole="button"
            accessibilityLabel={`${currentStreak} day streak. Open your progress`}
            style={styles.streakPill}
          >
            <FlameIcon size={26} color={colors.ink} filled={currentStreak > 0} />
          </ScaleTouchable>
        </View>

        <StreakBand days={currentStreak} freezes={streakFreezeCount} style={styles.band} />

        {loadError && !loaded ? (
          <Card style={styles.block}>
            <ErrorState
              compact
              offline
              title="Can't load today"
              message="Check your connection. If the app was idle, the server may take a minute to wake up."
              onAction={() => {
                setLoadError(false);
                loadData();
              }}
            />
          </Card>
        ) : (
          <>
            {/* Calorie hero: ink card, sunset stripe, scoreboard number, tickets */}
            <Animated.View entering={FadeInDown.duration(320)} style={styles.blockSm}>
              <Card tone="ink" padded={false} style={styles.hero}>
                <SunsetStripe height={8} />
                <View style={styles.heroBody}>
                  <View style={styles.heroTop}>
                    <Text style={styles.overline}>Calories today</Text>
                    {isGoalReached && !isOver ? (
                      <View style={[styles.statusChip, { backgroundColor: colors.successFill }]}>
                        <CheckIcon size={12} color={colors.ink} strokeWidth={3} />
                        <Text style={styles.statusChipText}>GOAL HIT</Text>
                      </View>
                    ) : isOver ? (
                      <View style={[styles.statusChip, { backgroundColor: colors.pink }]}>
                        <Text style={styles.statusChipText}>OVER TARGET</Text>
                      </View>
                    ) : !showSkeleton ? (
                      <Text style={styles.heroPct}>{Math.round(calorieProgress)}%</Text>
                    ) : null}
                  </View>

                  {showSkeleton ? (
                    <>
                      <Skeleton width={200} height={72} style={{ marginTop: spacing.sm, backgroundColor: colors.inkHigh }} />
                      <Skeleton height={14} style={{ marginTop: spacing.lg, backgroundColor: colors.inkHigh }} />
                    </>
                  ) : (
                    <>
                      <View
                        style={styles.calRow}
                        accessible
                        accessibilityLabel={`${macroTotals.calories} of ${macroTargets.calories} calories. ${
                          remaining >= 0 ? `${remaining} left` : `${-remaining} over`
                        }`}
                      >
                        <SlamNumber value={macroTotals.calories} style={styles.calValue} testID="calories-today" />
                        <Text style={styles.calTarget}>/ {macroTargets.calories.toLocaleString("en-IN")}</Text>
                      </View>
                      <TicketBar value={calorieProgress / 100} color={gaugeColor} />
                      <Text style={styles.remaining}>
                        {remaining >= 0 ? (
                          <>
                            <Text style={styles.remainingStrong}>{remaining.toLocaleString("en-IN")} kcal</Text> left
                            {todayMeals.length > 0 ? ` · ${todayMeals.length} meal${todayMeals.length === 1 ? "" : "s"} logged` : ""}
                          </>
                        ) : (
                          <>
                            <Text style={[styles.remainingStrong, { color: colors.pink }]}>{(-remaining).toLocaleString("en-IN")} kcal</Text> over target
                          </>
                        )}
                      </Text>
                    </>
                  )}
                </View>
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(60).duration(320)} style={[styles.block, styles.macroRow]}>
              <MacroCard label="Protein" value={macroTotals.protein} target={macroTargets.protein} color={colors.proteinFill} />
              <MacroCard label="Carbs" value={macroTotals.carbs} target={macroTargets.carbs} color={colors.carbsFill} />
              <MacroCard label="Fats" value={macroTotals.fats} target={macroTargets.fats} color={colors.fatsFill} />
            </Animated.View>

            {/* Level & XP */}
            <Animated.View entering={FadeInDown.delay(80).duration(380)} style={styles.block}>
              <Card
                onPress={() => {
                  haptics.light();
                  router.push("/(tabs)/gamification-profile");
                }}
                accessibilityLabel={`Level ${currentLevel}, ${totalXp} XP. Open your progress`}
              >
                <View style={styles.levelRow}>
                  <LevelBadge level={currentLevel} size={56} animated={false} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.levelHeader}>
                      <Text style={styles.levelTitle}>Level {currentLevel}</Text>
                      <ChevronRightIcon size={20} color={colors.textTertiary} />
                    </View>
                    <XPProgressBar currentXP={totalXp} level={currentLevel} />
                  </View>
                </View>
              </Card>
            </Animated.View>

            {/* Today's meals */}
            <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.block}>
              <SectionHeader
                title={`Today's meals${todayMeals.length ? ` · ${todayMeals.length}` : ""}`}
                actionLabel={todayMeals.length ? "Add meal" : undefined}
                onAction={() => openMealSheet(true)}
              />
              {showSkeleton ? (
                <Card>
                  <Skeleton height={18} width="60%" />
                  <Skeleton height={14} width="40%" style={{ marginTop: spacing.sm }} />
                </Card>
              ) : todayMeals.length === 0 ? (
                <Card style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <UtensilsIcon size={24} color={colors.ink} />
                  </View>
                  <Text style={styles.emptyTitle}>Nothing on the plate yet</Text>
                  <Text style={styles.emptyText}>Log your first meal to start today's streak and earn XP.</Text>
                  <Button
                    title="Log a meal"
                    size="md"
                    icon={<PlusIcon size={18} color={colors.onPrimary} strokeWidth={2.5} />}
                    onPress={() => openMealSheet(true)}
                    style={{ marginTop: spacing.lg, alignSelf: "center" }}
                  />
                </Card>
              ) : (
                <Card padded={false}>
                  {todayMeals.map((meal, index) => (
                    <Animated.View
                      key={meal.id}
                      exiting={FadeOutLeft.duration(220)}
                      layout={LinearTransition.duration(240)}
                    >
                      <View style={styles.mealRow}>
                        <Pressable
                          style={styles.mealText}
                          onPress={() => router.push({ pathname: "/(tabs)/log-meal", params: { mealId: String(meal.id), draft: "", manual: "" } })}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${meal.description || "meal"}`}
                          accessibilityHint="Opens the meal so you can change it"
                          testID={`meal-row-${meal.id}`}
                        >
                          <Text style={styles.mealName} numberOfLines={1}>
                            {meal.description || "Meal"}
                          </Text>
                          <Text style={styles.mealMeta} numberOfLines={1}>
                            {meal.meal_type ? `${MEAL_TYPE_LABELS[meal.meal_type]} · ` : ""}
                            {meal.created_at ? `${formatTime(meal.created_at)} · ` : ""}
                            <Text style={{ color: colors.protein }}>P {meal.protein}</Text>
                            {"  "}
                            <Text style={{ color: colors.carbs }}>C {meal.carbs}</Text>
                            {"  "}
                            <Text style={{ color: colors.fats }}>F {meal.fats}</Text>
                          </Text>
                        </Pressable>
                        <Text style={styles.mealKcal}>
                          {meal.calories}
                          <Text style={styles.mealKcalUnit}> kcal</Text>
                        </Text>
                        <IconButton
                          variant="plain"
                          size={40}
                          accessibilityLabel={`Delete ${meal.description || "meal"}`}
                          onPress={() => handleDeleteMeal(meal.id, meal.description || "Meal")}
                        >
                          <TrashIcon size={18} color={colors.textTertiary} />
                        </IconButton>
                      </View>
                      {index < todayMeals.length - 1 && <View style={styles.mealDivider} />}
                    </Animated.View>
                  ))}
                </Card>
              )}
            </Animated.View>

            {/* Monthly */}
            <Animated.View entering={FadeInDown.delay(200).duration(380)} style={styles.block}>
              <SectionHeader title="This month" />
              <MonthlyGoalPreview
                data={monthlyGoals}
                loading={loadingMonthly}
                onPress={() => {
                  haptics.light();
                  router.push("/(tabs)/monthly-progress");
                }}
              />
            </Animated.View>
          </>
        )}
      </ScrollView>

      {/* Confetti Animation */}
      <ConfettiAnimation trigger={showConfetti} />

      {/* XP Gain Animation */}
      {xpGain !== null && (
        <View style={styles.xpGainContainer} pointerEvents="none">
          <XPGainAnimation xpAmount={xpGain} onComplete={clearXPGain} />
        </View>
      )}

      {/* Badge Unlock Popup */}
      {badgeUnlock && (
        <BadgeUnlockPopup
          title={badgeUnlock.title}
          description={badgeUnlock.description}
          icon={badgeUnlock.icon}
          onDismiss={clearBadgeUnlock}
        />
      )}

      <CustomModal
        visible={deleteModal.visible}
        title={deleteModal.config.title}
        message={deleteModal.config.message}
        confirmText={deleteModal.config.confirmText}
        cancelText={deleteModal.config.cancelText}
        type={deleteModal.config.type}
        onConfirm={deleteModal.handleConfirm}
        onCancel={deleteModal.handleCancel}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: gutter, paddingBottom: spacing.xxxl },
  header: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  headerText: { flex: 1 },
  date: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase" },
  greeting: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: 0.2, textTransform: "uppercase", color: colors.textPrimary, marginTop: 4 },
  greetingNarrow: { fontSize: 32, lineHeight: 38 },
  gymLogo: { width: 40, height: 40, borderRadius: 10, marginTop: 20 },
  streakPill: {
    width: 56,
    height: 56,
    marginTop: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
  },
  band: { marginBottom: spacing.lg },
  block: { marginBottom: spacing.xl },
  blockSm: { marginBottom: spacing.md },
  hero: { overflow: "hidden" },
  heroBody: { padding: spacing.lg + 2, paddingTop: spacing.lg },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 24 },
  overline: { ...type.overline, color: colors.sun, textTransform: "uppercase" },
  heroPct: { ...type.overline, color: colors.onInk },
  statusChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusChipText: { ...type.caption, fontFamily: fonts.heavy, color: colors.ink, letterSpacing: 0.8 },
  calRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.md },
  calValue: { fontFamily: fonts.display, fontSize: 80, lineHeight: 92, color: colors.onInk, fontVariant: ["tabular-nums"] },
  calTarget: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.onInkMuted },
  remaining: { ...type.subhead, color: colors.onInkMuted, marginTop: spacing.md },
  remainingStrong: { color: colors.onInk, fontFamily: fonts.bold },
  macroRow: { flexDirection: "row", gap: spacing.sm },
  macroCard: { ...card, flex: 1, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 4 },
  macroLabel: { ...type.overline, fontSize: 11, color: colors.textSecondary, textTransform: "uppercase" },
  macroValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  macroTarget: { fontFamily: fonts.heavy, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, color: colors.textTertiary, marginBottom: 4 },
  levelRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  levelHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  levelTitle: { ...type.title2, color: colors.textPrimary },
  chipsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  statChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceRaised,
  },
  statChipText: { ...type.footnote, color: colors.textSecondary },
  emptyCard: { alignItems: "center", paddingVertical: spacing.xl },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.sun,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  emptyTitle: { ...type.title2, color: colors.textPrimary },
  emptyText: { ...type.subhead, color: colors.textSecondary, textAlign: "center", marginTop: 4, maxWidth: 280 },
  mealRow: { flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg, paddingRight: spacing.xs, minHeight: 68, gap: spacing.sm },
  mealText: { flex: 1 },
  mealName: { ...type.headline, color: colors.textPrimary },
  mealMeta: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
  mealKcal: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  mealKcalUnit: { ...type.caption, color: colors.textTertiary },
  mealDivider: { height: 1, backgroundColor: colors.divider, marginLeft: spacing.lg },
  xpGainContainer: { position: "absolute", top: 120, left: 0, right: 0, alignItems: "center" },
});
