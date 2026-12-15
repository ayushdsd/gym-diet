import { View, Text, StyleSheet, Modal, Pressable } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptics } from "../utils/haptics";
import { colors, spacing, borderRadius, type, gutter } from "../constants/theme";
import { SparklesIcon, SearchIcon, ChevronRightIcon } from "./icons/icons";
import { ScaleTouchable } from "./ScaleTouchable";

interface MealLogBottomSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** "Log a meal" sheet opened from the centre tab button: AI chat or manual entry. */
export function MealLogBottomSheet({ visible, onClose }: MealLogBottomSheetProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleAILogging = () => {
    haptics.light();
    onClose();
    router.push("/(tabs)/ai-chat");
  };

  const handleManualLogging = () => {
    haptics.light();
    onClose();
    router.push({ pathname: "/(tabs)/log-meal", params: { mealId: "", draft: "", manual: "" } });
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(180)} style={styles.backdrop} />
      </Pressable>

      <Animated.View
        entering={SlideInDown.duration(320)}
        exiting={SlideOutDown.duration(220)}
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}
        accessibilityViewIsModal
      >
        <View style={styles.handle} />
        <Text style={styles.title} accessibilityRole="header">
          Log a meal
        </Text>
        <Text style={styles.subtitle}>Every meal you log earns XP. Forgot one? You can log it for yesterday.</Text>

        <Option
          onPress={handleManualLogging}
          icon={<SearchIcon size={22} color={colors.onPrimary} strokeWidth={2.5} />}
          iconBg={colors.primary}
          title="Search foods"
          description="Roti, dal, paneer, eggs… or repeat a recent meal in one tap."
          highlight
        />
        <Option
          onPress={handleAILogging}
          icon={<SparklesIcon size={22} color={colors.textPrimary} filled />}
          iconBg={colors.surfaceHigh}
          title="Just type it"
          description='Write it like you say it: "2 roti, dal, thoda chawal".'
        />
      </Animated.View>
    </Modal>
  );
}

function Option({
  onPress,
  icon,
  iconBg,
  title,
  description,
  highlight,
}: {
  onPress: () => void;
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description: string;
  highlight?: boolean;
}) {
  return (
    <ScaleTouchable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      style={[styles.option, highlight && styles.optionHighlight]}
      scaleTo={0.98}
    >
      <View style={[styles.optionIcon, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.optionContent}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionDescription}>{description}</Text>
      </View>
      <ChevronRightIcon size={20} color={colors.textTertiary} />
    </ScaleTouchable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    paddingHorizontal: gutter,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: "center",
    marginBottom: spacing.md,
  },
  title: { ...type.title1, color: colors.textPrimary, textTransform: "uppercase" },
  subtitle: { ...type.subhead, color: colors.textSecondary, marginTop: -spacing.sm, marginBottom: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: 80,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
  },
  optionHighlight: { borderColor: colors.primaryLine },
  optionIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  optionContent: { flex: 1 },
  optionTitle: { ...type.headline, color: colors.textPrimary },
  optionDescription: { ...type.subhead, color: colors.textSecondary, marginTop: 2 },
});
