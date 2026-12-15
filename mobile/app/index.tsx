import { useEffect, useState } from "react";
import { useRouter, usePathname } from "expo-router";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { colors } from "../constants/theme";
import { BrandMark } from "../components/ui";
import { useAuth } from "../store/useAuth";
import { takeReturnTo } from "../utils/themePref";

export default function Index() {
  const router = useRouter();
  const pathname = usePathname();
  const { token, gymId, onboardingCompleted, isLoading, isAuthenticated, loadSession } = useAuth();
  const [hasNavigated, setHasNavigated] = useState(false);

  // Load session on mount
  useEffect(() => {
    loadSession();
  }, []);

  // Navigate after session is loaded
  useEffect(() => {
    // Only navigate if we're on the index page, haven't navigated yet, and session is loaded
    if (pathname !== "/" || hasNavigated || isLoading) return;

    // Small delay to ensure router is ready
    const timeout = setTimeout(() => {
      setHasNavigated(true);
      
      
      // Check if user is authenticated
      if (isAuthenticated && token && gymId) {
        if (onboardingCompleted) {
          // After a theme change the app reloads; land back on You where the switch is
          const back = takeReturnTo();
          router.replace(back === "/(tabs)/you" ? "/(tabs)/you" : "/(tabs)");
        } else {
          router.replace("/(onboarding)/goal");
        }
      } else if (gymId) {
        router.replace("/(auth)/login");
      } else {
        router.replace("/(auth)/select-location");
      }
    }, 100);

    return () => clearTimeout(timeout);
  }, [pathname, hasNavigated, isLoading, isAuthenticated, token, gymId, onboardingCompleted, router]);

  return (
    <View style={styles.container}>
      <BrandMark size={56} showName={false} />
      <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 24 }} accessibilityLabel="Loading" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textMuted,
  },
});
