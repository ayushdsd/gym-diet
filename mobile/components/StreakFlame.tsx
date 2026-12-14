import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withSpring } from "react-native-reanimated";
import { colors, fonts, type } from "../constants/theme";
import { FlameIcon, SnowflakeIcon } from "./icons/icons";

type StreakFlameProps = {
  streakDays: number;
  freezeCount: number;
  size?: number;
  testID?: string;
};

/** Streak counter: flame + day count, with freezes underneath. Pops when the streak grows. */
export const StreakFlame: React.FC<StreakFlameProps> = React.memo(({ streakDays, freezeCount, size = 40, testID }) => {
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (streakDays > 0) {
      pulse.value = withSequence(withSpring(1.15, { damping: 24, stiffness: 220 }), withSpring(1, { damping: 24, stiffness: 200 }));
    }
  }, [streakDays]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const active = streakDays > 0;

  return (
    <View testID={testID} style={styles.container} accessible accessibilityLabel={`${streakDays} day streak, ${freezeCount} freezes`}>
      <Animated.View style={style}>
        <FlameIcon size={size} color={active ? colors.streak : colors.textTertiary} filled={active} />
      </Animated.View>
      <Text style={[styles.days, { fontSize: size * 0.55 }]}>{streakDays}</Text>
      {freezeCount > 0 ? (
        <View style={styles.freeze}>
          <SnowflakeIcon size={12} color={colors.freeze} />
          <Text style={styles.freezeText}>{freezeCount}</Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { alignItems: "center" },
  days: { fontFamily: fonts.display, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  freeze: { flexDirection: "row", alignItems: "center", gap: 3 },
  freezeText: { ...type.caption, color: colors.freeze },
});
