import React, { useEffect } from "react";
import { View, StyleSheet, Text } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing } from "react-native-reanimated";
import { colors, type, spacing } from "../constants/theme";

type Props = { step: number; total?: number };

/** Segmented progress for the onboarding steps, with a "Step x of y" label. */
export function OnboardingProgress({ step, total = 5 }: Props) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      <View style={styles.row}>
        {Array.from({ length: total }).map((_, i) => (
          <Segment key={i} state={i + 1 < step ? "done" : i + 1 === step ? "current" : "todo"} />
        ))}
      </View>
      <Text style={styles.label}>
        Step {step} of {total}
      </Text>
    </View>
  );
}

function Segment({ state }: { state: "done" | "current" | "todo" }) {
  const fill = useSharedValue(state === "done" ? 1 : 0);
  useEffect(() => {
    fill.value = withDelay(120, withTiming(state === "todo" ? 0 : 1, { duration: 420, easing: Easing.out(Easing.exp) }));
  }, [state]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 2, backgroundColor: colors.primary },
  label: { ...type.overline, color: colors.textTertiary, textTransform: "uppercase", marginTop: spacing.md },
});
