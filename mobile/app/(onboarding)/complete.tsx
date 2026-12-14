import { ArrowRightIcon, UtensilsIcon, SparklesIcon, FlameIcon } from "../../components/icons/icons";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { AnimatedCounter } from "../../components/AnimatedCounter";
import { useRouter } from "expo-router";
import { useState, useEffect } from "react";
import { useOnboarding } from "../../store/useOnboarding";
import { useAuth } from "../../store/useAuth";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { colors, spacing, type, gutter, fonts } from "../../constants/theme";
import { Button, Card, InlineBanner, StickyFooter } from "../../components/ui";
import { useSlowHint, WAKING_SERVER_TEXT } from "../../hooks/useSlowHint";

const goalLabels = {
  fat_loss: "lose fat",
  maintenance: "maintain",
  muscle_gain: "build muscle",
};

export default function CompleteScreen() {
  const router = useRouter();
  const { gender, age, height, weight, goalType, calculateTargets, reset } = useOnboarding();
  const { token, setOnboardingCompleted } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const slow = useSlowHint(loading);
  const [targets, setTargets] = useState<{
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  } | null>(null);

  const errorModal = useCustomModal();

  useEffect(() => {
    // Calculate targets when component mounts
    const calculated = calculateTargets();
    if (calculated) {
      setTargets(calculated);
    } else {
      // If calculation fails, go back to start
      errorModal.showModal({
        title: "Let's start over",
        message: "Some of your answers are missing. We'll take you back to the first question.",
        confirmText: "Start again",
        cancelText: "",
        type: "default",
        onConfirm: () => router.replace("/(onboarding)/gender"),
      });
    }
  }, []);

  const saveOnboarding = async () => {
    if (!targets || !token) {
      return;
    }

    setLoading(true);
    setSaveError(null);
    haptics.light();

    try {
      const response = await fetch(`${API_BASE_URL}/user/onboarding`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gender,
          age,
          height,
          weight,
          goal_type: goalType,
          target_calories: targets.calories,
          target_protein: targets.protein,
          target_carbs: targets.carbs,
          target_fats: targets.fats,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save onboarding data");
      }

      const data = await response.json();
      // The server calculates the final targets
      if (data?.targets) setTargets(data.targets);

      // Update auth store
      setOnboardingCompleted(true);

      // Reset onboarding store
      reset();

      haptics.success();

      // Navigate to tabs
      router.replace("/(tabs)");
    } catch (error) {
      console.error("Error saving onboarding:", error);
      haptics.error();
      setSaveError("Couldn't save your plan. Check your connection and tap Start tracking again.");
    } finally {
      setLoading(false);
    }
  };

  const macros = targets
    ? [
        { label: "Protein", value: targets.protein, color: colors.protein },
        { label: "Carbs", value: targets.carbs, color: colors.carbs },
        { label: "Fats", value: targets.fats, color: colors.fats },
      ]
    : [];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {targets ? (
          <>
            <Animated.View entering={FadeIn.duration(300)}>
              <Text style={styles.kicker}>Your plan</Text>
              <Text style={styles.title} accessibilityRole="header">
                Built to{"\n"}
                {goalType ? goalLabels[goalType] : "fit you"}
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(100).duration(380)}>
              <Card style={styles.targetsCard}>
                <Text style={styles.overline}>Daily calories</Text>
                <View style={styles.calRow} accessible accessibilityLabel={`${targets.calories} calories a day`}>
                  <AnimatedCounter value={targets.calories} style={styles.calValue} />
                  <Text style={styles.calUnit}>kcal</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.macroRow}>
                  {macros.map((m) => (
                    <View key={m.label} style={styles.macroItem} accessible accessibilityLabel={`${m.label} ${m.value} grams`}>
                      <View style={[styles.macroBar, { backgroundColor: m.color }]} />
                      <Text style={styles.macroValue}>
                        {m.value}
                        <Text style={styles.macroUnit}>g</Text>
                      </Text>
                      <Text style={styles.macroLabel}>{m.label}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(200).duration(380)} style={styles.howList}>
              <How icon={<UtensilsIcon size={20} color={colors.primaryText} />} title="Log what you eat" text="Tap + to add a meal. It takes seconds." />
              <How icon={<SparklesIcon size={20} color={colors.primaryText} />} title="Let AI do the maths" text="Describe a meal in plain words and get the macros." />
              <How icon={<FlameIcon size={20} color={colors.primaryText} filled={false} />} title="Keep the streak alive" text="Hit your targets to earn XP, levels and badges." />
            </Animated.View>

            {saveError ? <InlineBanner message={saveError} style={{ marginTop: spacing.lg }} /> : null}
          </>
        ) : null}
      </ScrollView>

      {targets ? (
        <StickyFooter>
          <Button
            title="Start tracking"
            loadingTitle="Saving your plan"
            onPress={saveOnboarding}
            loading={loading}
            iconRight={<ArrowRightIcon size={18} color={colors.onPrimary} strokeWidth={2.5} />}
            testID="start-tracking"
          />
          {slow && <Text style={styles.wakingText}>{WAKING_SERVER_TEXT}</Text>}
        </StickyFooter>
      ) : null}

      <CustomModal
        visible={errorModal.visible}
        title={errorModal.config.title}
        message={errorModal.config.message}
        confirmText={errorModal.config.confirmText}
        cancelText={errorModal.config.cancelText}
        type={errorModal.config.type}
        onConfirm={errorModal.handleConfirm}
        onCancel={errorModal.handleConfirm}
      />
    </SafeAreaView>
  );
}

function How({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <View style={styles.howRow}>
      <View style={styles.howIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.howTitle}>{title}</Text>
        <Text style={styles.howText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.xxl, paddingBottom: spacing.xxl },
  kicker: { ...type.overline, color: colors.primaryText, textTransform: "uppercase" },
  title: { ...type.hero, color: colors.textPrimary, textTransform: "uppercase", marginTop: spacing.sm, marginBottom: spacing.xl },
  targetsCard: { padding: spacing.xl },
  overline: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase" },
  calRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, marginTop: spacing.xs },
  calValue: { ...type.hero, fontSize: 72, lineHeight: 76, color: colors.primaryText },
  calUnit: { ...type.headline, color: colors.textTertiary },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.lg },
  macroRow: { flexDirection: "row", gap: spacing.lg },
  macroItem: { flex: 1 },
  macroBar: { height: 4, borderRadius: 2, width: 28, marginBottom: spacing.sm },
  macroValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.textPrimary },
  macroUnit: { ...type.callout, color: colors.textTertiary },
  macroLabel: { ...type.footnote, color: colors.textSecondary },
  howList: { marginTop: spacing.xl, gap: spacing.lg },
  howRow: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  howIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  howTitle: { ...type.headline, color: colors.textPrimary },
  howText: { ...type.subhead, color: colors.textSecondary, marginTop: 2 },
  wakingText: { ...type.footnote, color: colors.textTertiary, textAlign: "center" },
});
