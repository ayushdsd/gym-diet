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

/** Tier colour by level (the plate fill): paper → pink → violet → sun → orange. */
export function levelTierColor(level: number): string {
  if (level >= 30) return colors.primary;
  if (level >= 15) return colors.sun;
  if (level >= 5) return colors.accent;
  if (level >= 2) return colors.pink;
  return colors.surface;
}

/** Level plate: a squircle with the level number in the scoreboard face. */
export const LevelBadge: React.FC<LevelBadgeProps> = React.memo(({ level, size = 60, animated = true, testID }) => {
  const scale = useSharedValue(animated ? 0.6 : 1);

  useEffect(() => {
    if (animated) {
      scale.value = 0.6;
      scale.value = withSpring(1, { damping: 26, stiffness: 420 });
    }
  }, [level, animated]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const tier = levelTierColor(level);
  const onTier = level >= 5 && level < 15 ? colors.onInk : colors.ink;

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityLabel={`Level ${level}`}
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size * 0.24, backgroundColor: tier, borderColor: colors.ink, borderWidth: 2, borderBottomWidth: 4 },
        style,
      ]}
    >
      <Text style={[styles.lv, { fontSize: Math.max(9, size * 0.16), color: onTier }]}>LV</Text>
      <Text style={[styles.level, { fontSize: size * 0.44, lineHeight: size * 0.56, color: onTier }]}>{level}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  badge: { alignItems: "center", justifyContent: "center" },
  lv: { fontFamily: fonts.displaySemi, letterSpacing: 1, marginBottom: -4 },
  level: { fontFamily: fonts.display, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
});
