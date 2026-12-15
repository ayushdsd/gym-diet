import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from "react-native-reanimated";
import { colors, spacing, borderRadius, type } from "../constants/theme";

type XPProgressBarProps = {
  currentXP: number;
  xpToNextLevel?: number;
  level?: number;
  testID?: string;
};

/**
 * XP progress toward the next level.
 * Accepts xpToNextLevel directly, or level (xpToNextLevel = (level + 1)² × 100 − currentXP).
 */
export const XPProgressBar: React.FC<XPProgressBarProps> = React.memo(({ currentXP, xpToNextLevel: xpToNextLevelProp, level, testID }) => {
  const progress = useSharedValue(0);

  const calculateXPToNextLevel = (currentLevel: number, totalXP: number): number =>
    Math.max(0, (currentLevel + 1) ** 2 * 100 - totalXP);

  const xpToNextLevel = xpToNextLevelProp ?? (level !== undefined ? calculateXPToNextLevel(level, currentXP) : 0);
  const totalForNext = currentXP + xpToNextLevel;
  const pct = totalForNext === 0 ? 0 : (currentXP / totalForNext) * 100;

  useEffect(() => {
    progress.value = withTiming(pct, { duration: 800, easing: Easing.out(Easing.exp) });
  }, [pct]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.labelRow}>
        <Text style={styles.xpText}>
          <Text style={styles.currentXP}>{currentXP.toLocaleString()}</Text>
          <Text style={styles.targetXP}> / {totalForNext.toLocaleString()} XP</Text>
        </Text>
        <Text style={styles.toGo}>{xpToNextLevel.toLocaleString()} to next level</Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityLabel="Experience points toward next level"
        accessibilityValue={{ min: 0, max: totalForNext, now: currentXP }}
      >
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: { width: "100%" },
  labelRow: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.sm, justifyContent: "space-between", alignItems: "baseline", marginBottom: spacing.sm },
  xpText: {},
  currentXP: { ...type.statSmall, color: colors.textPrimary },
  targetXP: { ...type.footnote, color: colors.textTertiary },
  toGo: { ...type.caption, color: colors.textSecondary },
  track: { height: 12, backgroundColor: colors.track, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: colors.xp, borderRadius: 4 },
});
