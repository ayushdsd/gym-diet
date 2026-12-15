import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from "react-native-reanimated";
import { colors, fonts, type } from "../constants/theme";
import { LoggedStamp } from "./power/Power";

type MealLoggedCardProps = {
  onComplete?: () => void;
  xp?: number;
};

/** Ink confirmation card with the LOGGED stamp. Fades out after 2 seconds. */
export const MealLoggedCard: React.FC<MealLoggedCardProps> = ({ onComplete, xp = 10 }) => {
  const opacity = useSharedValue(1);

  useEffect(() => {
    const timeout = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) });
      if (onComplete) setTimeout(onComplete, 260);
    }, 2200);
    return () => clearTimeout(timeout);
  }, []);

  const cardStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[styles.card, cardStyle]} accessibilityLiveRegion="polite">
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Added to today</Text>
        <Text style={styles.sub}>Your totals and streak are updated</Text>
      </View>
      <LoggedStamp xp={xp} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    alignSelf: "stretch",
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: colors.hero,
  },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.onHero, textTransform: "uppercase" },
  sub: { ...type.footnote, color: colors.onHeroMuted },
});
