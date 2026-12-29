import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Anton_400Regular } from "@expo-google-fonts/anton";
import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_800ExtraBold,
} from "@expo-google-fonts/archivo";
import { colors, isDark } from "../constants/theme";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import "../global.css";
import { installSessionGuard } from "../services/sessionGuard";
import { useAuth } from "../store/useAuth";
import { wakeServer } from "../config/api";
import { useUI } from "../store/useUI";

installSessionGuard();
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Root Layout Component
 * 
 * Loads the Anton / Archivo fonts behind the splash screen, then renders the stack
 * on the warm "Golden Hour Pro" paper ground. Badges draw vector icons (BadgeGrid maps the
 * server's badge ids to icons), so nothing else needs preloading.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Anton_400Regular,
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    // Start waking the (free, sleeping) backend right away
    wakeServer();
  }, []);

  useEffect(() => {
    // Restore the saved session once, for every entry point (including deep links)
    useAuth.getState().loadSession();
  }, []);

  useEffect(() => {
    // Tapping a meal reminder opens Today with the log sheet ready for that meal
    if (Platform.OS === "web") return;
    const Notifications = require("expo-notifications");
    const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response?.notification?.request?.content?.data || {};
      const { token, onboardingCompleted } = useAuth.getState();
      if (!token || !onboardingCompleted) return;
      // Close a share or plans page first, so Today isn't opened a second time on top of it
      if (router.canDismiss()) router.dismissAll();
      router.navigate("/(tabs)" as any);
      if (data.log) {
        const mealType = ["breakfast", "lunch", "snack", "dinner"].includes(data.log) ? data.log : undefined;
        setTimeout(() => useUI.getState().openLog({ mealType }), 400);
      }
    });
    return () => sub.remove();
  }, []);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? "light" : "dark"} backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: Platform.select({ ios: "fade", android: "fade_from_bottom", default: "fade" }),
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="share" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="paywall" options={{ headerShown: false, presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="+not-found" options={{ headerShown: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
