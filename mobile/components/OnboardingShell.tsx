import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { OnboardingProgress } from "./OnboardingProgress";
import { colors, spacing, type, gutter, fonts, borderRadius } from "../constants/theme";
import { Button, IconButton, StickyFooter } from "./ui";
import { ArrowLeftIcon, ArrowRightIcon, MinusIcon, PlusIcon } from "./icons/icons";
import { haptics } from "../utils/haptics";

type ShellProps = {
  step: number;
  total?: number;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  nextLabel?: string;
  nextDisabled?: boolean;
  onNext: () => void;
  showBack?: boolean;
};

/** Shared frame for the five onboarding steps: back, progress, big title, content, Next. */
export function OnboardingShell({ step, total = 5, title, subtitle, children, nextLabel = "Next", nextDisabled, onNext, showBack = true }: ShellProps) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          {showBack && router.canGoBack() ? (
            <IconButton
              accessibilityLabel="Go back"
              onPress={() => {
                haptics.light();
                router.back();
              }}
            >
              <ArrowLeftIcon size={22} color={colors.textPrimary} />
            </IconButton>
          ) : (
            <View style={{ height: 44 }} />
          )}
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(300)}>
            <OnboardingProgress step={step} total={total} />
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(80).duration(340)} style={styles.body}>
            {children}
          </Animated.View>
        </ScrollView>
        <StickyFooter>
          <Button
            title={nextLabel}
            onPress={onNext}
            disabled={nextDisabled}
            iconRight={<ArrowRightIcon size={18} color={nextDisabled ? colors.textTertiary : colors.onPrimary} strokeWidth={2.5} />}
            testID="onboarding-next"
          />
        </StickyFooter>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type NumberStepProps = {
  value: string;
  onChange: (v: string) => void;
  unit: string;
  placeholder: string;
  min: number;
  max: number;
  error?: string | null;
  label: string;
  onSubmit: () => void;
};

/** Big scoreboard-style number entry with -/+ steppers. */
export function NumberStep({ value, onChange, unit, placeholder, min, max, error, label, onSubmit }: NumberStepProps) {
  const [focused, setFocused] = useState(false);
  const step = (d: number) => {
    const n = parseInt(value || placeholder, 10);
    const next = Math.max(min, Math.min(max, (isNaN(n) ? parseInt(placeholder, 10) : n) + d));
    haptics.selection();
    onChange(String(next));
  };
  return (
    <View>
      <View style={[styles.numberCard, focused && styles.numberCardFocused, !!error && styles.numberCardError]}>
        <IconButton accessibilityLabel={`Decrease ${label}`} onPress={() => step(-1)} size={48}>
          <MinusIcon size={22} color={colors.textPrimary} />
        </IconButton>
        <View style={styles.numberCenter}>
          <TextInput
            value={value}
            onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            placeholder={placeholder}
            placeholderTextColor={colors.borderStrong}
            style={styles.numberInput}
            maxLength={3}
            autoFocus
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={onSubmit}
            returnKeyType="next"
            selectionColor={colors.primary}
            accessibilityLabel={`${label} in ${unit}`}
            accessibilityHint={`Between ${min} and ${max}`}
          />
          <Text style={styles.unit}>{unit}</Text>
        </View>
        <IconButton accessibilityLabel={`Increase ${label}`} onPress={() => step(1)} size={48}>
          <PlusIcon size={22} color={colors.textPrimary} />
        </IconButton>
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        <Text style={styles.hint}>
          Between {min} and {max} {unit}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: { paddingHorizontal: gutter - 4, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  scroll: { paddingHorizontal: gutter, paddingBottom: spacing.xxl, paddingTop: spacing.sm },
  title: { ...type.display, color: colors.textPrimary, textTransform: "uppercase", marginTop: spacing.lg },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: spacing.sm },
  body: { marginTop: spacing.xxl, gap: spacing.md },
  numberCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  numberCardFocused: { borderColor: colors.primary },
  numberCardError: { borderColor: colors.error },
  numberCenter: { alignItems: "center", flex: 1 },
  numberInput: {
    fontFamily: fonts.display,
    fontSize: 88,
    lineHeight: 96,
    color: colors.textPrimary,
    textAlign: "center",
    minWidth: 160,
    padding: 0,
    fontVariant: ["tabular-nums"],
    // @ts-ignore web only
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  unit: { ...type.overline, color: colors.primaryText, textTransform: "uppercase", marginTop: -4 },
  error: { ...type.footnote, color: colors.error, marginTop: spacing.md, textAlign: "center" },
  hint: { ...type.footnote, color: colors.textTertiary, marginTop: spacing.md, textAlign: "center" },
});
