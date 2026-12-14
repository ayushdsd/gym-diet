import React, { useEffect } from "react";
import { View, Dimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withDelay,
  withTiming,
  Easing,
} from "react-native-reanimated";

const { width, height } = Dimensions.get("window");

type ConfettiPieceProps = {
  delay: number;
  color: string;
  startX: number;
};

const ConfettiPiece: React.FC<ConfettiPieceProps> = ({ delay, color, startX }) => {
  const translateY = useSharedValue(-20);
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 100 }));
    scale.value = withDelay(delay, withSpring(1, { damping: 24 }));
    translateY.value = withDelay(
      delay,
      withTiming(height + 50, { duration: 2000, easing: Easing.out(Easing.quad) })
    );
    translateX.value = withDelay(
      delay,
      withTiming((Math.random() - 0.5) * 200, { duration: 2000 })
    );
    rotate.value = withDelay(
      delay,
      withTiming(Math.random() * 720, { duration: 2000 })
    );

    const timeout = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 300 });
    }, delay + 1700);

    return () => clearTimeout(timeout);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          position: "absolute",
          left: startX,
          top: 0,
          width: 6,
          height: 22,
          backgroundColor: color,
          borderRadius: 2,
        },
      ]}
    />
  );
};

type ConfettiAnimationProps = {
  trigger: boolean;
};

export const ConfettiAnimation: React.FC<ConfettiAnimationProps> = ({ trigger }) => {
  if (!trigger) return null;

  // Sunset streamers that fall straight: celebratory without the kid-party wobble
  const colors = ["#5B3DF5", "#FF6FA8", "#FF5A1F", "#FFB81C"];
  const pieces = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    delay: Math.random() * 300,
    color: colors[Math.floor(Math.random() * colors.length)],
    startX: Math.random() * width,
  }));

  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="none">
      {pieces.map((piece) => (
        <ConfettiPiece
          key={piece.id}
          delay={piece.delay}
          color={piece.color}
          startX={piece.startX}
        />
      ))}
    </View>
  );
};
