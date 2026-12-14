import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from "@expo-google-fonts/barlow";
import {
  BarlowCondensed_500Medium,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
} from "@expo-google-fonts/barlow-condensed";
import { colors } from "../constants/theme";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import "../global.css";
import { installSessionGuard } from "../services/sessionGuard";
import { useAuth } from "../store/useAuth";
import { wakeServer } from "../config/api";

installSessionGuard();
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Root Layout Component
 * 
 * Loads the Barlow / Barlow Condensed fonts behind the splash screen, then renders the stack
 * on the dark "Chalk & Saffron" ground. Badges draw vector icons (BadgeGrid maps the
 * server's badge ids to icons), so nothing else needs preloading.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_500Medium,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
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
    // Tapping a meal reminder opens the log meal screen
    if (Platform.OS === "web") return;
    const Notifications = require("expo-notifications");
    const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const url = response?.notification?.request?.content?.data?.url;
      if (typeof url === "string" && useAuth.getState().token) router.push(url as any);
    });
    return () => sub.remove();
  }, []);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" backgroundColor={colors.background} />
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
        <Stack.Screen name="+not-found" options={{ headerShown: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
