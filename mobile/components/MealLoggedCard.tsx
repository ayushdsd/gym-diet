import { CheckIcon } from "./icons/icons";
import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { colors, fonts, type } from "../constants/theme";

type MealLoggedCardProps = {
  onComplete?: () => void;
  xp?: number;
};

export const MealLoggedCard: React.FC<MealLoggedCardProps> = ({ onComplete, xp = 10 }) => {
  const scale = useSharedValue(0);
  const checkScale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Card pop in - subtle scale animation
    scale.value = withTiming(1, {
      duration: 150,
      easing: Easing.out(Easing.ease),
    });

    // Check mark animation - subtle
    checkScale.value = withDelay(
      200,
      withSequence(
        withTiming(1.05, { duration: 150, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 150, easing: Easing.out(Easing.ease) })
      )
    );

    // Fade out after delay
    const timeout = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 300 });
      scale.value = withTiming(0.8, { duration: 300 });
      if (onComplete) {
        setTimeout(onComplete, 300);
      }
    }, 2000);

    return () => clearTimeout(timeout);
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  return (
    <Animated.View style={[styles.card, cardStyle]} accessibilityLiveRegion="polite" accessible accessibilityLabel={`Meal logged, plus ${xp} XP`}>
      <Animated.View style={[styles.check, checkStyle]}>
        <CheckIcon size={18} color={colors.onPrimary} strokeWidth={3} />
      </Animated.View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Meal logged</Text>
        <Text style={styles.sub}>Added to today's totals</Text>
      </View>
      <Text style={styles.xp}>+{xp} XP</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    alignSelf: "stretch",
    padding: 14,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "rgba(95,217,145,0.35)",
  },
  check: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  title: { ...type.headline, color: colors.textPrimary },
  sub: { ...type.footnote, color: colors.textSecondary },
  xp: { fontFamily: fonts.display, fontSize: 22, color: colors.primary },
});
