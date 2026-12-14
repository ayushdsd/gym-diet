import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle, GestureResponderEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
  /** How far the element shrinks while pressed */
  scaleTo?: number;
  children?: React.ReactNode;
};

/**
 * Drop-in replacement for TouchableOpacity with a soft spring "press" scale.
 * Keeps the same style/layout, so it can replace TouchableOpacity anywhere.
 */
export function ScaleTouchable({
  style,
  activeOpacity = 0.85,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handleIn = (e: GestureResponderEvent) => {
    scale.value = withSpring(scaleTo, { damping: 18, stiffness: 380, mass: 0.6 });
    opacity.value = withTiming(Math.max(activeOpacity, 0.6), { duration: 90 });
    onPressIn?.(e);
  };
  const handleOut = (e: GestureResponderEvent) => {
    scale.value = withSpring(1, { damping: 14, stiffness: 300, mass: 0.6 });
    opacity.value = withTiming(1, { duration: 160 });
    onPressOut?.(e);
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={handleIn}
      onPressOut={handleOut}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

export default ScaleTouchable;
