import React, { useEffect } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withDelay } from "react-native-reanimated";
import { haptics } from "../utils/haptics";
import { colors, spacing, type, borderRadius } from "../constants/theme";
import { BadgeIcon } from "./BadgeIcon";

type BadgeUnlockPopupProps = {
  title: string;
  description: string;
  icon: string;
  onDismiss?: () => void;
};

/** Full-screen "badge unlocked" moment. Auto-dismisses after 3 s; tap to close sooner. */
export const BadgeUnlockPopup: React.FC<BadgeUnlockPopupProps> = ({ title, description, icon, onDismiss }) => {
  const scale = useSharedValue(0.85);
  const opacity = useSharedValue(0);
  const iconScale = useSharedValue(0);

  const close = () => {
    opacity.value = withTiming(0, { duration: 220 });
    if (onDismiss) setTimeout(onDismiss, 220);
  };

  useEffect(() => {
    haptics.success();
    opacity.value = withTiming(1, { duration: 240 });
    scale.value = withSpring(1, { damping: 14, stiffness: 180 });
    iconScale.value = withDelay(180, withSpring(1, { damping: 9, stiffness: 160 }));
    const timeout = setTimeout(close, 3000);
    return () => clearTimeout(timeout);
  }, []);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: opacity.value }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Dismiss" accessibilityRole="button">
        <Animated.View style={[styles.overlay, overlayStyle]} />
      </Pressable>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View style={[styles.card, cardStyle]} accessibilityLiveRegion="assertive" accessible accessibilityLabel={`Badge unlocked: ${title}. ${description}`}>
          <Text style={styles.kicker}>BADGE UNLOCKED</Text>
          <Animated.View style={[styles.iconCircle, iconStyle]}>
            <BadgeIcon icon={icon} size={44} color={colors.onPrimary} filled />
          </Animated.View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.scrim },
  center: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  card: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.primaryLine,
    padding: spacing.xl,
  },
  kicker: { ...type.overline, color: colors.primary },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: spacing.xl,
  },
  title: { ...type.title1, color: colors.textPrimary, textAlign: "center", textTransform: "uppercase" },
  description: { ...type.body, color: colors.textSecondary, textAlign: "center", marginTop: spacing.xs },
});
