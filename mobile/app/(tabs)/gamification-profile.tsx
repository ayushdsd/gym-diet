import { TrophyIcon, FlameIcon, SnowflakeIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, RefreshControl, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useState, useEffect } from "react";
import { LevelBadge } from "../../components/LevelBadge";
import { XPProgressBar } from "../../components/XPProgressBar";
import { BadgeGrid } from "../../components/BadgeGrid";
import { XPHistoryChart } from "../../components/XPHistoryChart";
import { AnimatedCounter } from "../../components/AnimatedCounter";
import { useGamification } from "../../store/useGamification";
import { SunsetStripe, TicketBar } from "../../components/power/Power";
import { colors, spacing, type, gutter, fonts } from "../../constants/theme";
import { Card, EmptyState, ScreenHeader, SectionHeader, Skeleton } from "../../components/ui";

/**
 * GamificationProfileScreen displays comprehensive gamification stats
 * 
 * Shows:
 * - Level badge and XP progress bar
 * - Current streak and highest streak stats
 * - Streak freeze count
 * - All badges (unlocked and locked)
 * - XP history chart for last 30 days
 * 
 * Supports pull-to-refresh to reload all data.
 * 
 * **Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8**
 */
export default function GamificationProfileScreen() {
  const {
    totalXp,
    currentLevel,
    xpToNextLevel,
    currentStreak,
    highestStreak,
    streakFreezeCount,
    allBadges,
    xpHistory,
    isLoading,
    fetchGamificationData,
    fetchBadges,
    fetchXPHistory,
    markProfileViewed,
  } = useGamification();

  const [refreshing, setRefreshing] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadData();
    // Mark profile as viewed to clear notification badge
    markProfileViewed();
  }, []);

  const loadData = async () => {
    try {
      await Promise.all([
        fetchGamificationData(),
        fetchBadges(),
        fetchXPHistory(30),
      ]);
    } catch (error) {
      console.error("Failed to load gamification profile data:", error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const unlockedCount = allBadges.filter((b) => b.unlocked).length;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Your progress" subtitle="Levels, streaks and badges" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surfaceRaised} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Level */}
        <Animated.View entering={FadeInDown.duration(380)}>
          <Card tone="ink" padded={false} style={styles.levelCard}>
            <SunsetStripe height={8} />
            <View style={styles.levelBody} accessible accessibilityLabel={`Level ${currentLevel}. ${totalXp} XP, ${xpToNextLevel} to level ${currentLevel + 1}`}>
              <View style={styles.levelHeader}>
                <Text style={styles.levelNum}>{String(currentLevel).padStart(2, "0")}</Text>
                <View style={{ flex: 1, paddingBottom: 10 }}>
                  <Text style={styles.levelTitle}>Level {currentLevel}</Text>
                  <Text style={styles.levelSub}>
                    {xpToNextLevel.toLocaleString("en-IN")} XP to level {currentLevel + 1}
                  </Text>
                </View>
              </View>
              <TicketBar value={totalXp / Math.max(1, totalXp + xpToNextLevel)} count={18} height={22} style={{ marginTop: spacing.lg }} />
              <View style={styles.levelFoot}>
                <AnimatedCounter value={totalXp} style={styles.xpValue} />
                <Text style={styles.xpLabel}>{(totalXp + xpToNextLevel).toLocaleString("en-IN")} XP</Text>
              </View>
            </View>
          </Card>
        </Animated.View>

        {/* Streaks */}
        <Animated.View entering={FadeInDown.delay(80).duration(380)} style={styles.section}>
          <SectionHeader title="Streaks" />
          <View style={styles.streakRow}>
            <StreakTile icon={<FlameIcon size={20} color={colors.streak} />} value={currentStreak} label="Current" unit="days" />
            <StreakTile icon={<TrophyIcon size={20} color={colors.level} filled={false} />} value={highestStreak} label="Best" unit="days" />
            <StreakTile icon={<SnowflakeIcon size={20} color={colors.freeze} />} value={streakFreezeCount} label="Freezes" unit="ready" />
          </View>
          <Text style={styles.hint}>A freeze saves your streak on a day you miss. You earn one for each new level.</Text>
        </Animated.View>

        {/* Badges */}
        <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.section}>
          <SectionHeader title={allBadges.length ? `Badges · ${unlockedCount} of ${allBadges.length}` : "Badges"} />
          {allBadges.length > 0 ? (
            <BadgeGrid badges={allBadges} />
          ) : isLoading ? (
            <View style={{ flexDirection: "row", gap: spacing.sm + 2 }}>
              <Skeleton height={150} radius={20} style={{ flex: 1 }} />
              <Skeleton height={150} radius={20} style={{ flex: 1 }} />
            </View>
          ) : (
            <Card>
              <EmptyState
                compact
                icon={<TrophyIcon size={24} color={colors.textSecondary} filled={false} />}
                title="No badges yet"
                message="Log meals and hit your targets to start unlocking them."
              />
            </Card>
          )}
        </Animated.View>

        {/* XP history */}
        <Animated.View entering={FadeInDown.delay(200).duration(380)} style={styles.section}>
          <XPHistoryChart history={xpHistory} />
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StreakTile({ icon, value, label, unit }: { icon: React.ReactNode; value: number; label: string; unit: string }) {
  return (
    <Card style={styles.streakTile} accessibilityLabel={`${label}: ${value} ${unit}`}>
      {icon}
      <AnimatedCounter value={value} style={styles.streakValue} />
      <Text style={styles.streakLabel}>
        {label} <Text style={{ color: colors.textTertiary }}>{unit}</Text>
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  levelCard: { overflow: "hidden" },
  levelBody: { padding: spacing.lg + 2 },
  levelHeader: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md },
  levelNum: { fontFamily: fonts.display, fontSize: 104, lineHeight: 118, color: colors.onInk, fontVariant: ["tabular-nums"] },
  levelTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.primary, textTransform: "uppercase" },
  levelSub: { ...type.footnote, color: colors.onInkMuted },
  levelFoot: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: spacing.sm },
  xpValue: { fontFamily: fonts.heavy, fontSize: 13, color: colors.onInkMuted, fontVariant: ["tabular-nums"] },
  xpLabel: { fontFamily: fonts.heavy, fontSize: 13, color: colors.onInkMuted },
  section: { marginTop: spacing.xl },
  streakRow: { flexDirection: "row", gap: spacing.sm + 2 },
  streakTile: { flex: 1, padding: spacing.lg, gap: 6 },
  streakValue: { fontFamily: fonts.display, fontSize: 40, lineHeight: 50, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  streakLabel: { ...type.footnote, color: colors.textSecondary },
  hint: { ...type.footnote, color: colors.textTertiary, marginTop: spacing.md },
});
