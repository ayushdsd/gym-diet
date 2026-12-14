import { Stack } from "expo-router";
import { colors } from "../../constants/theme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 250,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
