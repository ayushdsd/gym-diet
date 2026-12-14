import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, fonts } from "../constants/theme";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from "react-native-reanimated";

type ChatMessageProps = {
  message: string;
  isUser: boolean;
  delay?: number;
  timestamp?: string;
};

export const ChatMessage: React.FC<ChatMessageProps> = ({ message, isUser, delay = 0, timestamp }) => {
  const translateX = useSharedValue(isUser ? 30 : -30);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Start animation immediately or with delay
    const timer = setTimeout(() => {
      translateX.value = withSpring(0, { damping: 20, stiffness: 150 });
      opacity.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.ease) });
    }, delay);

    return () => clearTimeout(timer);
  }, [delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: opacity.value,
  }));

  // Format timestamp to show time only (e.g., "2:30 PM")
  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    
    try {
      const date = new Date(isoString);
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      const displayMinutes = minutes < 10 ? `0${minutes}` : minutes;
      return `${displayHours}:${displayMinutes} ${ampm}`;
    } catch {
      return '';
    }
  };

  return (
    <Animated.View
      style={[
        animatedStyle,
        styles.container,
        isUser ? styles.containerUser : styles.containerAI,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isUser ? styles.bubbleUser : styles.bubbleAI,
        ]}
      >
        <Text style={isUser ? styles.textUser : styles.textAI}>
          {message}
        </Text>
        {timestamp && (
          <Text style={[styles.timestamp, isUser ? styles.timestampUser : styles.timestampAI]}>
            {formatTime(timestamp)}
          </Text>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 10 },
  containerUser: { alignItems: "flex-end" },
  containerAI: { alignItems: "flex-start" },
  bubble: { maxWidth: "84%", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  bubbleAI: { backgroundColor: colors.surfaceRaised, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  textUser: { color: colors.onPrimary, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  textAI: { color: colors.textPrimary, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  timestamp: { fontSize: 11, marginTop: 6, fontFamily: fonts.medium },
  timestampUser: { color: "rgba(28,18,4,0.65)", textAlign: "right" },
  timestampAI: { color: colors.textTertiary, textAlign: "left" },
});
