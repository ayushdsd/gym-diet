import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
import { colors, fonts } from "../constants/theme";

type LevelBadgeProps = {
  level: number;
  size?: number;
  animated?: boolean;
  testID?: string;
};

/** Tier colour by level: chalk → bronze → silver → gold → saffron. */
export function levelTierColor(level: number): string {
  if (level >= 30) return colors.primary;
  if (level >= 15) return colors.level;
  if (level >= 5) return "#C9D1D9";
  if (level >= 2) return "#D9915B";
  return colors.textSecondary;
}

/** Level plate: a squircle with the level number in the scoreboard face. */
export const LevelBadge: React.FC<LevelBadgeProps> = React.memo(({ level, size = 60, animated = true, testID }) => {
  const scale = useSharedValue(animated ? 0.6 : 1);

  useEffect(() => {
    if (animated) {
      scale.value = 0.6;
      scale.value = withSpring(1, { damping: 12, stiffness: 180 });
    }
  }, [level, animated]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const tier = levelTierColor(level);

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityLabel={`Level ${level}`}
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size * 0.32, borderColor: tier, borderWidth: Math.max(2, size * 0.05) },
        style,
      ]}
    >
      <Text style={[styles.lv, { fontSize: Math.max(9, size * 0.17), color: tier }]}>LV</Text>
      <Text style={[styles.level, { fontSize: size * 0.44, lineHeight: size * 0.48 }]}>{level}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  badge: { backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" },
  lv: { fontFamily: fonts.displaySemi, letterSpacing: 1, marginBottom: -2 },
  level: { fontFamily: fonts.display, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
});
