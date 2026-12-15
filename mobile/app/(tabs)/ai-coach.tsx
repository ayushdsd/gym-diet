import { LightbulbIcon, UtensilsIcon, FlameIcon, SparklesIcon, ChartIcon, ChevronRightIcon, ZapIcon, InfoIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, StyleSheet, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { apiService } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useMeals } from "../../store/useMeals";
import { useGamification } from "../../store/useGamification";
import { haptics } from "../../utils/haptics";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Card, SectionHeader } from "../../components/ui";
import { ScaleTouchable } from "../../components/ScaleTouchable";

const PROMPTS = ["Log my lunch", "Is my protein on track?", "Ideas for a veg dinner"];

export default function AICoach() {
  const router = useRouter();
  const token = useAuth((s) => s.token);
  const { macroTotals } = useMeals();
  const { currentLevel, totalXp, currentStreak } = useGamification();
  const [refreshing, setRefreshing] = useState(false);

  // Keep "Today" fresh whenever this tab is opened
  const loadSummary = useCallback(async () => {
    try {
      const [daily] = await Promise.all([apiService.getDailyTotals(), useGamification.getState().fetchGamificationData()]);
      if (daily?.totals) useMeals.getState().setMacroTotals(daily.totals);
    } catch {
      // Keep showing the last known values
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (token) loadSummary();
    }, [token, loadSummary])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSummary();
    setRefreshing(false);
  };

  const openChat = () => {
    haptics.medium();
    router.push("/(tabs)/ai-chat");
  };

  const quickActions = [
    {
      id: 1,
      title: "Log a meal",
      description: "Describe it and the coach fills in the macros",
      icon: <UtensilsIcon size={20} color={colors.primaryText} />,
      action: openChat,
    },
    {
      id: 2,
      title: "Monthly progress",
      description: "See which days you hit your targets",
      icon: <ChartIcon size={20} color={colors.primaryText} />,
      action: () => {
        haptics.light();
        router.push("/(tabs)/monthly-progress");
      },
    },
    {
      id: 3,
      title: "Suggest a dinner",
      description: "Meal ideas that fit what's left today",
      icon: <LightbulbIcon size={20} color={colors.primaryText} />,
      action: openChat,
    },
  ];

  const stats = [
    { label: "Level", value: String(currentLevel), icon: <ZapIcon size={16} color={colors.level} filled /> },
    { label: "Streak", value: `${currentStreak}d`, icon: <FlameIcon size={16} color={colors.streak} /> },
    { label: "Protein", value: `${macroTotals.protein}g`, icon: <View style={[styles.dot, { backgroundColor: colors.protein }]} /> },
    { label: "Total XP", value: totalXp.toLocaleString("en-IN"), icon: <SparklesIcon size={16} color={colors.primaryText} filled /> },
  ];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surfaceRaised} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.overline}>AI nutrition coach</Text>
          <Text style={styles.title} accessibilityRole="header">
            Coach
          </Text>
        </View>

        {/* Ask card */}
        <Animated.View entering={FadeInDown.duration(380)}>
          <ScaleTouchable onPress={openChat} style={styles.askCard} accessibilityRole="button" accessibilityLabel="Ask your coach. Opens the chat" scaleTo={0.98}>
            <View style={styles.askTop}>
              <View style={styles.askIcon}>
                <SparklesIcon size={22} color={colors.onPrimary} filled />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.askTitle}>Ask your coach</Text>
                <Text style={styles.askSub}>Log meals, check macros, get ideas.</Text>
              </View>
            </View>
            <View style={styles.fakeInput}>
              <Text style={styles.fakeInputText}>"I had paneer tikka and 2 rotis"</Text>
            </View>
          </ScaleTouchable>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prompts}>
            {PROMPTS.map((p) => (
              <ScaleTouchable key={p} onPress={openChat} style={styles.prompt} accessibilityRole="button" accessibilityLabel={p}>
                <Text style={styles.promptText}>{p}</Text>
              </ScaleTouchable>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Today */}
        <Animated.View entering={FadeInDown.delay(80).duration(380)} style={styles.section}>
          <SectionHeader title="Today" />
          <View style={styles.statsGrid}>
            {stats.map((s) => (
              <View key={s.label} style={styles.statCell} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
                <View style={styles.statLabelRow}>
                  {s.icon}
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Quick actions */}
        <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.section}>
          <SectionHeader title="Shortcuts" />
          <Card padded={false}>
            {quickActions.map((a, i) => (
              <View key={a.id}>
                <ScaleTouchable onPress={a.action} style={styles.actionRow} accessibilityRole="button" accessibilityLabel={`${a.title}. ${a.description}`} scaleTo={0.99}>
                  <View style={styles.actionIcon}>{a.icon}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.actionTitle}>{a.title}</Text>
                    <Text style={styles.actionDescription}>{a.description}</Text>
                  </View>
                  <ChevronRightIcon size={20} color={colors.textTertiary} />
                </ScaleTouchable>
                {i < quickActions.length - 1 && <View style={styles.rowDivider} />}
              </View>
            ))}
          </Card>
        </Animated.View>

        {/* Tips */}
        <Animated.View entering={FadeInDown.delay(200).duration(380)} style={styles.section}>
          <SectionHeader title="Coach's notes" />
          <View style={{ gap: spacing.sm + 2 }}>
            <Tip text="Aim for about 1.6 to 2.2 g of protein per kg of body weight when you're training for muscle." />
            <Tip text="Dal, curd, paneer, eggs and soya chunks are easy ways to add protein to Indian meals." />
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <View style={styles.tip}>
      <InfoIcon size={18} color={colors.textSecondary} />
      <Text style={styles.tipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingBottom: spacing.xxxl },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.xl },
  overline: { ...type.overline, color: colors.textTertiary, textTransform: "uppercase" },
  title: { ...type.display, color: colors.textPrimary, textTransform: "uppercase", marginTop: 2 },
  askCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.primaryLine,
    padding: spacing.lg + 2,
  },
  askTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  askIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  askTitle: { ...type.title3, color: colors.textPrimary },
  askSub: { ...type.subhead, color: colors.textSecondary },
  fakeInput: {
    marginTop: spacing.lg,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
  },
  fakeInputText: { ...type.callout, color: colors.textTertiary },
  prompts: { gap: spacing.sm, paddingTop: spacing.md },
  prompt: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: 999,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
  },
  promptText: { ...type.footnote, color: colors.textPrimary },
  section: { marginTop: spacing.xl },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm + 2 },
  statCell: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    padding: spacing.lg,
  },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  statLabel: { ...type.footnote, color: colors.textSecondary },
  statValue: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, color: colors.textPrimary, marginTop: spacing.xs, fontVariant: ["tabular-nums"] },
  dot: { width: 10, height: 10, borderRadius: 5 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, minHeight: 72 },
  actionIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  actionTitle: { ...type.headline, color: colors.textPrimary },
  actionDescription: { ...type.subhead, color: colors.textSecondary },
  rowDivider: { height: 1, backgroundColor: colors.divider, marginLeft: 72 },
  tip: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
  },
  tipText: { ...type.subhead, color: colors.textSecondary, flex: 1 },
});
