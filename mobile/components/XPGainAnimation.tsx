import React, { useEffect } from "react";
import { Text, StyleSheet } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay, Easing } from "react-native-reanimated";
import { colors, fonts } from "../constants/theme";
import { ZapIcon } from "./icons/icons";

type XPGainAnimationProps = {
  xpAmount: number;
  onComplete?: () => void;
};

/** "+25 XP" chip that pops in and floats up. */
export const XPGainAnimation: React.FC<XPGainAnimationProps> = ({ xpAmount, onComplete }) => {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.6);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 180 });
    scale.value = withSpring(1, { damping: 24, stiffness: 260 });
    translateY.value = withDelay(300, withTiming(-48, { duration: 800, easing: Easing.out(Easing.cubic) }));

    const timeout = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 260 });
      if (onComplete) setTimeout(onComplete, 260);
    }, 1100);
    return () => clearTimeout(timeout);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.chip, animatedStyle]} accessibilityLiveRegion="polite" accessibilityLabel={`Plus ${xpAmount} XP`}>
      <ZapIcon size={16} color={colors.onPrimary} filled />
      <Text style={styles.text}>+{xpAmount} XP</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  chip: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: colors.onPrimary, letterSpacing: 0.5 },
});
