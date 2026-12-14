import { Tabs, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring, withTiming, useSharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MealLogBottomSheet } from "../../components/MealLogBottomSheet";
import { haptics } from "../../utils/haptics";
import { colors, fonts } from "../../constants/theme";
import { useUI } from "../../store/useUI";
import { useAuth } from "../../store/useAuth";
import {
  HomeIcon,
  ChatIcon,
  GymIcon,
  ProfileIcon,
  PlusIcon,
} from "../../components/icons/icons";

function TabBarIcon({ focused, Component }: { focused: boolean; Component: React.ComponentType<any> }) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: 180 });
  }, [focused]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scaleX: 0.6 + progress.value * 0.4 }],
  }));

  return (
    <View style={styles.iconWrap}>
      <Animated.View style={[styles.iconPill, pillStyle]} />
      <View style={{ zIndex: 1 }}>
        <Component size={22} color={focused ? colors.ink : colors.inactive} strokeWidth={focused ? 2.4 : 1.9} />
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const showMealSheet = useUI((s) => s.mealSheetOpen);
  const setShowMealSheet = useUI((s) => s.setMealSheetOpen);
  const insets = useSafeAreaInsets();
  const fabScale = useSharedValue(1);
  const router = useRouter();
  const { isAuthenticated, token, isLoading } = useAuth();

  // Auth guard: redirect to login if not authenticated
  useEffect(() => {
    // Don't redirect while auth is still loading
    if (isLoading) {
      return;
    }
    
    // Only redirect if definitely not authenticated
    if (!isAuthenticated || !token) {
      const { gymId } = useAuth.getState();
      router.replace(gymId ? "/(auth)/login" : "/(auth)/select-location");
    }
  }, [isAuthenticated, token, isLoading]);

  const fabRotation = useSharedValue(0);

  useEffect(() => {
    fabRotation.value = withSpring(showMealSheet ? 1 : 0, { damping: 24, stiffness: 180 });
  }, [showMealSheet]);

  // Animated style for FAB
  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));
  const fabIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${fabRotation.value * 45}deg` }],
  }));

  const handleFABPress = () => {
    fabScale.value = withSpring(0.88, { damping: 15, stiffness: 400 }, () => {
      fabScale.value = withSpring(1, { damping: 24, stiffness: 260 });
    });
    haptics.medium();
    setShowMealSheet(true);
  };

  // Show nothing while loading auth state
  if (isLoading) {
    return null;
  }

  // Show nothing if not authenticated (will redirect)
  if (!isAuthenticated || !token) {
    return null;
  }

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.inactive,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 2,
            borderTopColor: colors.ink,
            height: 76 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 6,
            elevation: 0,
          },
          tabBarLabelStyle: {
            fontFamily: fonts.bold,
            fontSize: 11,
            lineHeight: 18,
            letterSpacing: 0.2,
            marginTop: 2,
            paddingBottom: 2,
          },
          tabBarItemStyle: { paddingVertical: 2 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Today",
            tabBarIcon: ({ focused }) => (
              <TabBarIcon focused={focused} Component={HomeIcon} />
            ),
          }}
        />
        <Tabs.Screen
          name="gym"
          options={{
            title: "Gym",
            tabBarIcon: ({ focused }) => (
              <TabBarIcon focused={focused} Component={GymIcon} />
            ),
          }}
        />
        {/* Placeholder for center FAB */}
        <Tabs.Screen
          name="add-meal-placeholder"
          options={{
            title: "",
            tabBarIcon: () => null,
            tabBarButton: () => (
              <Pressable
                onPress={handleFABPress}
                style={styles.fabContainer}
                accessibilityRole="button"
                accessibilityLabel="Log a meal"
                testID="log-meal-fab"
              >
                <Animated.View style={[styles.fab, fabAnimatedStyle]}>
                  <Animated.View style={fabIconStyle}>
                    <PlusIcon size={28} color={colors.onPrimary} strokeWidth={2.75} />
                  </Animated.View>
                </Animated.View>
              </Pressable>
            ),
          }}
        />
        <Tabs.Screen
          name="ai-coach"
          options={{
            title: "Coach",
            tabBarIcon: ({ focused }) => (
              <TabBarIcon focused={focused} Component={ChatIcon} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ focused }) => (
              <TabBarIcon focused={focused} Component={ProfileIcon} />
            ),
          }}
        />
        {/* Hidden screens that don't appear in tabs */}
        <Tabs.Screen
          name="log-meal"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="ai-chat"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="gamification-profile"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="monthly-progress"
          options={{
            href: null,
          }}
        />
      </Tabs>

      {/* Meal Log Bottom Sheet */}
      <MealLogBottomSheet
        visible={showMealSheet}
        onClose={() => setShowMealSheet(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  iconWrap: { width: 56, height: 30, alignItems: "center", justifyContent: "center" },
  iconPill: {
    position: "absolute",
    width: 56,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.sun,
    zIndex: 0,
  },
  fabContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  fab: {
    marginTop: -22,
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.ink,
  },
});
