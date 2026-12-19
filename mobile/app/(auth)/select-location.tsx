import { MapPinIcon, SearchIcon } from "../../components/icons/icons";
import { useRouter } from "expo-router";
import { useState, useEffect, useMemo } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useAuth } from "../../store/useAuth";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { secureStorage } from "../../utils/secureStorage";
import { useSlowHint, WAKING_SERVER_TEXT } from "../../hooks/useSlowHint";
import { colors, spacing, type, gutter } from "../../constants/theme";
import { SOLO_LOCATION } from "../../utils/solo";
import {
  BrandMark,
  Button,
  EmptyState,
  ErrorState,
  InlineBanner,
  SelectRow,
  Skeleton,
  StickyFooter,
  TextField,
} from "../../components/ui";

export default function SelectLocation() {
  const router = useRouter();
  const setLocation = useAuth((s) => s.setLocation);
  const setGymId = useAuth((s) => s.setGymId);
  const [soloBusy, setSoloBusy] = useState(false);
  const [soloError, setSoloError] = useState<string | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const slow = useSlowHint(loading);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadLocations();
  }, []);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q ? locations.filter((loc) => loc.toLowerCase().includes(q)) : locations;
  }, [searchQuery, locations]);

  const loadLocations = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const response = await fetch(`${API_BASE_URL}/gyms/locations`);
      if (!response.ok) {
        throw new Error("Failed to fetch locations");
      }
      const data = await response.json();
      setLocations(data);
    } catch (error) {
      console.error("Error loading locations:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const continueToGyms = async () => {
    if (!selectedLocation) return;
    haptics.light();
    setLocation(selectedLocation);

    // Save location to secure storage
    try {
      await secureStorage.setItem("location", selectedLocation);
    } catch (error) {
      console.error("Error saving location:", error);
    }

    router.push("/(auth)/select-gym");
  };

  // No gym: join the Solo league (one shared board for everyone training on their own)
  const trainSolo = async () => {
    haptics.light();
    setSoloError(null);
    setSoloBusy(true);
    try {
      const response = await fetch(`${API_BASE_URL}/gyms/solo`);
      if (!response.ok) throw new Error("solo");
      const solo = await response.json();
      setGymId(solo.id);
      setLocation(SOLO_LOCATION);
      await secureStorage.setItem("location", SOLO_LOCATION).catch(() => {});
      router.push("/(auth)/register");
    } catch {
      setSoloError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setSoloBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
          <BrandMark />
          <Text style={styles.title} accessibilityRole="header">
            Where do{"\n"}you train?
          </Text>
          <Text style={styles.subtitle}>Pick your area and we'll show the gyms there.</Text>
        </Animated.View>

        {!loadError && (
          <TextField
            label="Search areas"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="e.g. Saket, Delhi"
            icon={<SearchIcon size={20} color={colors.textTertiary} />}
            autoCorrect={false}
            returnKeyType="search"
            containerStyle={styles.search}
            editable={!loading}
          />
        )}

        {loading ? (
          <View style={styles.list} accessibilityLabel="Loading areas" accessible>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={64} radius={14} />
            ))}
            {slow && <InlineBanner tone="info" message={WAKING_SERVER_TEXT} />}
          </View>
        ) : loadError ? (
          <ErrorState
            offline
            title="Can't reach the server"
            message="Check your connection and try again. The first load after a while can take up to a minute."
            onAction={loadLocations}
          />
        ) : filteredLocations.length === 0 ? (
          <EmptyState
            icon={<MapPinIcon size={24} color={colors.textSecondary} />}
            title={searchQuery ? "No areas match" : "No areas yet"}
            message={searchQuery ? "Try a shorter or different search." : "Ask your gym to get set up on AI Diet Tracker."}
          />
        ) : (
          <View style={styles.list} accessibilityRole="radiogroup">
            {filteredLocations.map((location, index) => (
              <Animated.View key={location} entering={FadeInDown.delay(60 + index * 40).duration(320)}>
                <SelectRow
                  title={location}
                  icon={
                    <MapPinIcon
                      size={20}
                      color={selectedLocation === location ? colors.onPrimary : colors.textSecondary}
                    />
                  }
                  selected={selectedLocation === location}
                  onPress={() => setSelectedLocation(location)}
                />
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>

      <StickyFooter>
        {soloError ? <InlineBanner message={soloError} /> : null}
        <Button
          title={selectedLocation ? "Show gyms" : "Choose an area"}
          onPress={continueToGyms}
          disabled={!selectedLocation || soloBusy}
          testID="continue-to-gyms"
        />
        <Button
          title="No gym? Train solo"
          loadingTitle="Setting up"
          variant="ghost"
          size="md"
          onPress={trainSolo}
          loading={soloBusy}
          accessibilityHint="Sign up without a gym and join the Solo league board"
          testID="train-solo"
        />
      </StickyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.xl, paddingBottom: spacing.xxl },
  header: { marginBottom: spacing.xl },
  title: { ...type.hero, color: colors.textPrimary, marginTop: spacing.xxl, textTransform: "uppercase" },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: spacing.sm },
  search: { marginBottom: spacing.xl },
  list: { gap: spacing.sm + 2 },
});
