import React, { useEffect } from "react";
import { Text, TextProps } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  interpolate,
  Extrapolate,
} from "react-native-reanimated";

type AnimatedCounterProps = {
  value: number;
  duration?: number;
  className?: string;
  style?: TextProps["style"];
  testID?: string;
};

/**
 * AnimatedCounter component displays a number with smooth counting animation
 * 
 * Optimized with React.memo to prevent unnecessary re-renders.
 * 
 * **Validates: Requirements 10.4, 17.7**
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = React.memo(({
  value,
  duration = 1000,
  className,
  style,
  testID,
}) => {
  const animatedValue = useSharedValue(value);
  const [displayValue, setDisplayValue] = React.useState(value);

  useEffect(() => {
    animatedValue.value = withTiming(value, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
    
    // Update display value after animation
    const timer = setTimeout(() => {
      setDisplayValue(value);
    }, duration);
    
    return () => clearTimeout(timer);
  }, [value]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(
        animatedValue.value,
        [animatedValue.value - 1, animatedValue.value],
        [0.7, 1],
        Extrapolate.CLAMP
      ),
    };
  });

  return (
    <Animated.Text testID={testID} className={className} style={[style, animatedStyle]}>
      {displayValue.toLocaleString()}
    </Animated.Text>
  );
});
