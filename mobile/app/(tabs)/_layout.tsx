import { Pressable, StyleSheet, Text, View } from "react-native";
import { useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { haptics } from "../../utils/haptics";
import { colors, fonts, palette } from "../../constants/theme";
import { useUI } from "../../store/useUI";
import { useAuth } from "../../store/useAuth";
import { useProfile } from "../../store/useProfile";
import { LogSheet } from "../../components/log/LogSheet";
import { Ic, IcName } from "../../components/launch/Ic";
import { AppTabs } from "../../navigation/AppTabs";
import { resetTo } from "../../navigation/goBack";
import { PARENT } from "../../navigation/tabHistory";

const TABS: { name: string; label: string; icon: IcName }[] = [
  { name: "index", label: "Today", icon: "home" },
  { name: "coach", label: "Coach", icon: "dumbbell" },
  { name: "add-meal-placeholder", label: "LOG", icon: "plus" },
  { name: "gym", label: "Gym", icon: "users" },
  { name: "you", label: "You", icon: "user" },
];

/** Full-screen while lifting: no tab bar on the logger and its summary. */
const NO_BAR = new Set(["workout", "workout-done"]);

function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  if (NO_BAR.has(current)) return null;
  const active = PARENT[current] ?? current;
  return (
    <View style={[s.nav, { height: 76 + insets.bottom, paddingBottom: 6 + insets.bottom }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        if (t.name === "add-meal-placeholder") {
          return (
            <View key={t.name} style={s.logWrap}>
              <Pressable
                testID="log-meal-fab"
                accessibilityRole="button"
                accessibilityLabel="Log a meal"
                onPress={() => {
                  haptics.medium();
                  useUI.getState().openLog();
                }}
                style={({ pressed }) => [s.log, pressed ? { transform: [{ translateY: 2 }], borderBottomWidth: 4 } : null]}
              >
                <Ic name="plus" color={palette.ink} size={30} sw={3} />
                <Text style={s.logText}>LOG</Text>
              </Pressable>
            </View>
          );
        }
        const on = active === t.name;
        return (
          <Pressable
            key={t.name}
            testID={`tab-${t.name}`}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            onPress={() => {
              haptics.selection();
              const route = state.routes.find((r) => r.name === t.name);
              const event = navigation.emit({ type: "tabPress", target: route?.key ?? t.name, canPreventDefault: true });
              if (!event.defaultPrevented) navigation.navigate(t.name as never);
            }}
            style={s.item}
          >
            <View style={[s.pill, on ? { backgroundColor: palette.sun } : null]}>
              <Ic name={t.icon} color={on ? palette.ink : colors.textMuted} size={22} sw={2.2} />
            </View>
            <Text style={[s.label, { color: on ? colors.text : colors.textMuted, fontFamily: on ? fonts.bold : fonts.semibold }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { isAuthenticated, token, isLoading } = useAuth();

  // Auth guard: back to login if signed out or the session expired
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated || !token) {
      const { gymId } = useAuth.getState();
      resetTo(gymId ? "/(auth)/login" : "/(auth)/select-location");
    }
  }, [isAuthenticated, token, isLoading]);

  useEffect(() => {
    if (token) useProfile.getState().load();
  }, [token]);

  if (isLoading || !isAuthenticated || !token) return null;

  return (
    <>
      <AppTabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      >
        <AppTabs.Screen name="index" options={{ title: "Today" }} />
        <AppTabs.Screen name="coach" options={{ title: "Coach" }} />
        <AppTabs.Screen name="add-meal-placeholder" options={{ title: "Log" }} />
        <AppTabs.Screen name="gym" options={{ title: "Gym" }} />
        <AppTabs.Screen name="you" options={{ title: "You" }} />
        {/* Not in the bar: which tab each one belongs to is in navigation/tabHistory.ts */}
        {Object.keys(PARENT).map((name) => (
          <AppTabs.Screen key={name} name={name} />
        ))}
      </AppTabs>
      <LogSheet />
    </>
  );
}

const s = StyleSheet.create({
  nav: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    backgroundColor: colors.nav,
    borderTopWidth: 2,
    borderTopColor: colors.line,
  },
  item: { flex: 1, height: 64, alignItems: "center", justifyContent: "center", gap: 4 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, lineHeight: 16 },
  logWrap: { flex: 1, alignItems: "center" },
  log: {
    width: 68,
    height: 68,
    marginTop: -30,
    borderRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: palette.ink,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: palette.orange,
    alignItems: "center",
    justifyContent: "center",
    gap: 0,
  },
  logText: { fontFamily: fonts.display, fontSize: 12, lineHeight: 15, letterSpacing: 1, color: palette.ink },
});
