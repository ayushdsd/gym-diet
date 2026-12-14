import { FlameIcon, SnowflakeIcon, UtensilsIcon, TrashIcon, ChevronRightIcon, CheckIcon, PlusIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, RefreshControl, StyleSheet, Image, Pressable } from "react-native";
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
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Button, Card, ErrorState, IconButton, SectionHeader, Skeleton } from "../../components/ui";
import { ScaleTouchable } from "../../components/ScaleTouchable";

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

function MacroColumn({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const p = pct(value, target);
  return (
    <View
      style={styles.macroCol}
      accessible
      accessibilityLabel={`${label}: ${value} of ${target} grams`}
    >
      <View style={styles.macroLabelRow}>
        <View style={[styles.macroDot, { backgroundColor: color }]} />
        <Text style={styles.macroLabel}>{label}</Text>
      </View>
      <Text style={styles.macroValue}>
        {value}
        <Text style={styles.macroTarget}>/{target}g</Text>
      </Text>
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
  const gaugeColor = isOver ? colors.error : isGoalReached ? colors.success : colors.primary;

  const gymLogo = gymData?.logo_url;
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
            <Text style={styles.date}>{dateLabel}</Text>
            <Text style={styles.greeting} numberOfLines={1} accessibilityRole="header">
              {getGreeting()}
              {userName ? `, ${userName}` : ""}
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
            <FlameIcon size={18} color={currentStreak > 0 ? colors.streak : colors.textTertiary} filled={currentStreak > 0} />
            <Text style={styles.streakText}>{currentStreak}</Text>
          </ScaleTouchable>
        </View>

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
            {/* Fuel gauge */}
            <Animated.View entering={FadeInDown.duration(380)} style={styles.block}>
              <Card style={styles.hero}>
                <View style={styles.heroTop}>
                  <Text style={styles.overline}>Calories today</Text>
                  {isGoalReached && !isOver ? (
                    <View style={[styles.statusChip, { backgroundColor: colors.successSoft }]}>
                      <CheckIcon size={12} color={colors.success} strokeWidth={3} />
                      <Text style={[styles.statusChipText, { color: colors.success }]}>Goal hit</Text>
                    </View>
                  ) : isOver ? (
                    <View style={[styles.statusChip, { backgroundColor: colors.errorSoft }]}>
                      <Text style={[styles.statusChipText, { color: colors.error }]}>Over target</Text>
                    </View>
                  ) : null}
                </View>

                {showSkeleton ? (
                  <>
                    <Skeleton width={180} height={56} style={{ marginTop: spacing.sm }} />
                    <Skeleton height={12} style={{ marginTop: spacing.lg }} />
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
                      <Text style={styles.calValue}>{macroTotals.calories.toLocaleString("en-IN")}</Text>
                      <Text style={styles.calTarget}>/ {macroTargets.calories.toLocaleString("en-IN")} kcal</Text>
                    </View>
                    <Bar value={calorieProgress} color={gaugeColor} height={12} />
                    <Text style={styles.remaining}>
                      {remaining >= 0 ? (
                        <>
                          <Text style={{ color: colors.textPrimary, fontFamily: fonts.semibold }}>{remaining.toLocaleString("en-IN")} kcal</Text> left
                          {todayMeals.length > 0 ? ` · ${todayMeals.length} meal${todayMeals.length === 1 ? "" : "s"} logged` : ""}
                        </>
                      ) : (
                        <>
                          <Text style={{ color: colors.error, fontFamily: fonts.semibold }}>{(-remaining).toLocaleString("en-IN")} kcal</Text> over target
                        </>
                      )}
                    </Text>
                  </>
                )}

                <View style={styles.divider} />

                <View style={styles.macroRow}>
                  <MacroColumn label="Protein" value={macroTotals.protein} target={macroTargets.protein} color={colors.protein} />
                  <MacroColumn label="Carbs" value={macroTotals.carbs} target={macroTargets.carbs} color={colors.carbs} />
                  <MacroColumn label="Fats" value={macroTotals.fats} target={macroTargets.fats} color={colors.fats} />
                </View>
              </Card>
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
                <View style={styles.chipsRow}>
                  <View style={styles.statChip}>
                    <FlameIcon size={14} color={colors.streak} />
                    <Text style={styles.statChipText}>
                      {currentStreak} day streak
                    </Text>
                  </View>
                  <View style={styles.statChip}>
                    <SnowflakeIcon size={14} color={colors.freeze} />
                    <Text style={styles.statChipText}>
                      {streakFreezeCount} freeze{streakFreezeCount === 1 ? "" : "s"}
                    </Text>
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
                    <UtensilsIcon size={24} color={colors.primary} />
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
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  headerText: { flex: 1 },
  date: { ...type.overline, color: colors.textTertiary, textTransform: "uppercase" },
  greeting: { ...type.title1, color: colors.textPrimary, marginTop: 2 },
  gymLogo: { width: 36, height: 36, borderRadius: 10 },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.md + 2,
    borderRadius: 999,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  streakText: { fontFamily: fonts.display, fontSize: 20, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  block: { marginBottom: spacing.xl },
  hero: { padding: spacing.xl - 2 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 24 },
  overline: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase" },
  statusChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusChipText: { ...type.caption, fontFamily: fonts.bold },
  calRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.md },
  calValue: { ...type.hero, fontSize: 64, lineHeight: 68, color: colors.textPrimary },
  calTarget: { ...type.headline, color: colors.textTertiary },
  remaining: { ...type.subhead, color: colors.textSecondary, marginTop: spacing.md },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.lg + 2 },
  macroRow: { flexDirection: "row", gap: spacing.lg },
  macroCol: { flex: 1, gap: 6 },
  macroLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroLabel: { ...type.caption, color: colors.textSecondary },
  macroValue: { ...type.stat, color: colors.textPrimary },
  macroTarget: { ...type.footnote, color: colors.textTertiary },
  levelRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  levelHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  levelTitle: { ...type.title3, color: colors.textPrimary },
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
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  emptyTitle: { ...type.title3, color: colors.textPrimary },
  emptyText: { ...type.subhead, color: colors.textSecondary, textAlign: "center", marginTop: 4, maxWidth: 280 },
  mealRow: { flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg, paddingRight: spacing.xs, minHeight: 68, gap: spacing.sm },
  mealText: { flex: 1 },
  mealName: { ...type.headline, color: colors.textPrimary },
  mealMeta: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
  mealKcal: { ...type.statSmall, color: colors.textPrimary },
  mealKcalUnit: { ...type.caption, color: colors.textTertiary },
  mealDivider: { height: 1, backgroundColor: colors.divider, marginLeft: spacing.lg },
  xpGainContainer: { position: "absolute", top: 120, left: 0, right: 0, alignItems: "center" },
});
