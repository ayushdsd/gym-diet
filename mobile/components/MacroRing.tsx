import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, { useSharedValue, useAnimatedProps, withTiming, Easing } from "react-native-reanimated";
import { colors, fonts, type } from "../constants/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type MacroRingProps = {
  label: string;
  current: number;
  target: number;
  color: string;
  size?: number;
  strokeWidth?: number;
};

/** Ring gauge for one macro: value in the middle, label + % under it. */
export const MacroRing: React.FC<MacroRingProps> = ({ label, current, target, color, size = 120, strokeWidth = 10 }) => {
  const progress = useSharedValue(0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTarget = target > 0 ? target : 1;

  useEffect(() => {
    const percentage = Math.min((current / safeTarget) * 100, 100);
    progress.value = withTiming(percentage, { duration: 700, easing: Easing.out(Easing.exp) });
  }, [current, safeTarget]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference - (progress.value / 100) * circumference,
  }));

  const percentage = Math.round((current / safeTarget) * 100);
  const unit = label === "Calories" ? "" : "g";

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`${label}: ${current}${unit} of ${target}${unit}, ${percentage} percent`}
    >
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.track} strokeWidth={strokeWidth} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeLinecap="round"
            animatedProps={animatedProps}
            rotation="-90"
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        <View style={[styles.centerContent, { width: size, height: size }]}>
          <Text style={[styles.currentValue, { fontSize: Math.max(16, size * 0.22) }]}>
            {current}
            {unit}
          </Text>
          <Text style={styles.targetValue}>
            of {target}
            {unit}
          </Text>
        </View>
      </View>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.percentage, { color }]}>{percentage}%</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: "center" },
  centerContent: { position: "absolute", top: 0, left: 0, alignItems: "center", justifyContent: "center" },
  currentValue: { fontFamily: fonts.display, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  targetValue: { ...type.caption, color: colors.textTertiary },
  label: { ...type.footnote, color: colors.textSecondary, marginTop: 8 },
  percentage: { ...type.caption },
});
