import { TargetIcon, SparklesIcon, RefreshIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, RefreshControl, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { MonthlyGoalTracker } from "../../components/MonthlyGoalTracker";
import { useMonthlyGoalTracker } from "../../hooks/useMonthlyGoalTracker";
import { useAuth } from "../../store/useAuth";
import { useEffect, useState } from "react";
import { apiService } from "../../services/api";
import { colors, spacing, type, gutter, fonts } from "../../constants/theme";
import { Card, ErrorState, ScreenHeader, SectionHeader } from "../../components/ui";

/**
 * Dedicated page for Monthly Nutrition Progress.
 * Shows full calendar grid with goal completion tracking.
 */
export default function MonthlyProgressScreen() {
  const token = useAuth((s) => s.token);
  const { monthlyGoals, loading, refresh } = useMonthlyGoalTracker(token);
  const [refreshing, setRefreshing] = useState(false);
  const [targets, setTargets] = useState<{ protein: number; carbs: number; fats: number } | null>(null);

  useEffect(() => {
    apiService.getUserTargets().then(setTargets).catch(() => {});
  }, [token]);

  const range = (t: number) => `${Math.round(t * 0.9)}–${Math.round(t * 1.1)} g`;

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const rows = targets
    ? [
        { label: "Protein", color: colors.protein, value: range(targets.protein), target: targets.protein },
        { label: "Carbs", color: colors.carbs, value: range(targets.carbs), target: targets.carbs },
        { label: "Fats", color: colors.fats, value: range(targets.fats), target: targets.fats },
      ]
    : [];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Monthly progress" subtitle="Days you hit your targets" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surfaceRaised} />}
      >
        <Animated.View entering={FadeInDown.duration(380)}>
          {!loading && !monthlyGoals ? (
            <Card>
              <ErrorState compact offline title="Couldn't load this month" message="Check your connection and try again." onAction={refresh} />
            </Card>
          ) : (
            <MonthlyGoalTracker data={monthlyGoals} loading={loading} />
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(380)} style={styles.section}>
          <SectionHeader title="What counts as a hit" />
          <Card>
            <Text style={styles.body}>A day counts when protein, carbs and fats all land within 10% of your targets:</Text>
            <View style={styles.rangeList}>
              {rows.length
                ? rows.map((r) => (
                    <View key={r.label} style={styles.rangeRow}>
                      <View style={[styles.dot, { backgroundColor: r.color }]} />
                      <Text style={styles.rangeLabel}>{r.label}</Text>
                      <Text style={styles.rangeValue}>{r.value}</Text>
                    </View>
                  ))
                : ["Protein", "Carbs", "Fats"].map((l) => (
                    <View key={l} style={styles.rangeRow}>
                      <Text style={styles.rangeLabel}>{l}</Text>
                      <Text style={styles.rangeValue}>…</Text>
                    </View>
                  ))}
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.section}>
          <SectionHeader title="Staying consistent" />
          <View style={{ gap: spacing.sm + 2 }}>
            <Tip icon={<TargetIcon size={18} color={colors.primary} />} text="Log meals as you eat them, not at the end of the day." />
            <Tip icon={<SparklesIcon size={18} color={colors.primary} />} text="Use AI logging when you don't know the exact macros." />
            <Tip icon={<RefreshIcon size={18} color={colors.primary} />} text="Pull down on this screen to see your latest days." />
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={styles.tip}>
      <View style={styles.tipIcon}>{icon}</View>
      <Text style={styles.tipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxxl },
  section: { marginTop: spacing.xl },
  body: { ...type.subhead, color: colors.textSecondary },
  rangeList: { marginTop: spacing.md, gap: spacing.sm },
  rangeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 28 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rangeLabel: { ...type.callout, color: colors.textPrimary, flex: 1 },
  rangeValue: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  tip: { flexDirection: "row", gap: spacing.md, alignItems: "center", paddingVertical: spacing.sm },
  tipIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  tipText: { ...type.subhead, color: colors.textSecondary, flex: 1 },
});
