import { MapPinIcon, DumbbellIcon } from "../../components/icons/icons";
import { useRouter } from "expo-router";
import { useState, useEffect } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useAuth } from "../../store/useAuth";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { useSlowHint, WAKING_SERVER_TEXT } from "../../hooks/useSlowHint";
import { colors, spacing, type, gutter, fonts } from "../../constants/theme";
import {
  Button,
  EmptyState,
  ErrorState,
  InlineBanner,
  ScreenHeader,
  SelectRow,
  Skeleton,
  StickyFooter,
} from "../../components/ui";

type Gym = {
  id: number;
  name: string;
};

function Monogram({ name, active }: { name: string; active: boolean }) {
  return (
    <Text style={[styles.monogram, active && { color: colors.onPrimary }]}>
      {name.trim().charAt(0).toUpperCase()}
    </Text>
  );
}

export default function SelectGym() {
  const router = useRouter();
  const authLoading = useAuth((s) => s.isLoading);
  const setGymId = useAuth((s) => s.setGymId);
  const location = useAuth((s) => s.location);
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const slow = useSlowHint(loading);
  const [selectedGymId, setSelectedGymId] = useState<number | null>(null);

  useEffect(() => {
    if (authLoading) return; // wait until the saved session is restored
    // Redirect if no location selected
    if (!location) {
      router.replace("/(auth)/select-location");
      return;
    }
    loadGyms();
  }, [location, authLoading]);

  const loadGyms = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      // Fetch gyms filtered by location
      const url = `${API_BASE_URL}/gyms?location=${encodeURIComponent(location!)}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Failed to fetch gyms");
      }
      const data = await response.json();
      setGyms(data);
    } catch (error) {
      console.error("Error loading gyms:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const selectGym = (gymId: number) => {
    setSelectedGymId(gymId);
    setGymId(gymId);
  };

  const continueToLogin = () => {
    if (!selectedGymId) return;
    haptics.light();
    router.push("/(auth)/login");
  };

  const goToRegister = () => {
    if (!selectedGymId) return;
    haptics.light();
    router.push("/(auth)/register");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/select-location"))}
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
          {location ? (
            <View style={styles.locationChip}>
              <MapPinIcon size={14} color={colors.primaryText} />
              <Text style={styles.locationChipText} numberOfLines={1}>
                {location}
              </Text>
            </View>
          ) : null}
          <Text style={styles.title} accessibilityRole="header">
            Pick your gym
          </Text>
          <Text style={styles.subtitle}>
            Your plan, leaderboard and gym updates come from here.
          </Text>
        </Animated.View>

        {loading ? (
          <View style={styles.list} accessible accessibilityLabel="Loading gyms">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={64} radius={14} />
            ))}
            {slow && <InlineBanner tone="info" message={WAKING_SERVER_TEXT} />}
          </View>
        ) : loadError ? (
          <ErrorState
            offline
            title="Can't reach the server"
            message="Check your connection and try again."
            onAction={loadGyms}
          />
        ) : gyms.length === 0 ? (
          <EmptyState
            icon={<DumbbellIcon size={24} color={colors.textSecondary} />}
            title="No gyms here yet"
            message="Try another area, or ask your gym to join AI Diet Tracker."
            actionTitle="Change area"
            onAction={() => router.replace("/(auth)/select-location")}
          />
        ) : (
          <View style={styles.list} accessibilityRole="radiogroup">
            {gyms.map((gym, index) => (
              <Animated.View key={gym.id} entering={FadeInDown.delay(60 + index * 50).duration(320)}>
                <SelectRow
                  title={gym.name}
                  subtitle={location ?? undefined}
                  icon={<Monogram name={gym.name} active={selectedGymId === gym.id} />}
                  selected={selectedGymId === gym.id}
                  onPress={() => selectGym(gym.id)}
                />
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>

      <StickyFooter>
        <Button title="Log in" onPress={continueToLogin} disabled={!selectedGymId} />
        <Button title="Create an account" variant="ghost" size="md" onPress={goToRegister} disabled={!selectedGymId} />
      </StickyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  header: { marginBottom: spacing.xl },
  locationChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.lg,
    maxWidth: "100%",
  },
  locationChipText: { ...type.footnote, color: colors.primaryText },
  title: { ...type.display, color: colors.textPrimary, textTransform: "uppercase" },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: spacing.sm },
  list: { gap: spacing.sm + 2 },
  monogram: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary },
});
