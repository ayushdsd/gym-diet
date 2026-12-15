import { MapPinIcon, LightbulbIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, StyleSheet, RefreshControl, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useState, useEffect } from "react";
import { useAuth } from "../../store/useAuth";
import { useGym, GymBanner } from "../../store/useGym";
import { apiService } from "../../services/api";
import { GymBannerCarousel } from "../../components/GymBannerCarousel";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Card, ErrorState, SectionHeader, Skeleton } from "../../components/ui";

export default function GymScreen() {
  const token = useAuth((s) => s.token);
  const { gymData, setGymData } = useGym();
  const [refreshing, setRefreshing] = useState(false);
  const [banners, setBanners] = useState<GymBanner[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadGymData();
  }, []);

  const loadGymData = async () => {
    setLoadError(false);
    try {
      if (token) {
        apiService.setToken(token);
        const profile = await apiService.getUserProfile();
        
        if (profile.gym) {
          const gymInfo = {
            id: profile.gym.id,
            name: profile.gym.name,
            location: profile.gym.location,
            logo_url: profile.gym.logo_url,
            primary_color: profile.gym.primary_color,
            description: profile.gym.description,
          };
          
          setGymData(gymInfo);
          
          // Mock banners - in production, these would come from the backend
          const mockBanners: GymBanner[] = [
            {
              id: 1,
              title: "Strength Challenge Week",
              subtitle: "Join our weekly challenge and win prizes",
              gradient_start: "rgba(59, 130, 246, 0.8)",
              gradient_end: "rgba(37, 99, 235, 0.9)",
            },
            {
              id: 2,
              title: "New Equipment Arrived",
              subtitle: "Check out our new squat racks and cable machines",
              gradient_start: "rgba(16, 185, 129, 0.8)",
              gradient_end: "rgba(5, 150, 105, 0.9)",
            },
            {
              id: 3,
              title: "Group Training Sessions",
              subtitle: "Join our weekly group training every Monday at 6 PM",
              gradient_start: "rgba(245, 158, 11, 0.8)",
              gradient_end: "rgba(217, 119, 6, 0.9)",
            },
          ];
          
          setBanners(mockBanners);
        }
      }
    } catch (error) {
      console.error("Failed to load gym data:", error);
      setLoadError(true);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadGymData();
    setRefreshing(false);
  };

  const handleBannerPress = (banner: GymBanner) => {
    // Handle banner action (e.g., navigate to detail page, open URL)
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surfaceRaised} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(380)} style={styles.header}>
          <Text style={styles.overline}>Your gym</Text>
          {gymData ? (
            <View style={styles.gymRow}>
              {gymData.logo_url ? (
                <Image source={{ uri: gymData.logo_url }} style={styles.logo} resizeMode="contain" />
              ) : (
                <View style={styles.logo}>
                  <Text style={styles.logoText}>{gymData.name.trim().charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.gymName} accessibilityRole="header" numberOfLines={2}>
                  {gymData.name}
                </Text>
                {gymData.location ? (
                  <View style={styles.locRow}>
                    <MapPinIcon size={14} color={colors.textTertiary} />
                    <Text style={styles.gymLocation}>{gymData.location}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ) : loadError ? (
            <ErrorState
              offline
              compact
              title="Can't load your gym"
              message="Check your connection. If the app was idle, the server may take a minute to wake up."
              onAction={loadGymData}
              style={{ marginTop: spacing.md }}
            />
          ) : (
            <View style={styles.gymRow}>
              <Skeleton width={64} height={64} radius={18} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="70%" height={26} />
                <Skeleton width="40%" height={14} />
              </View>
            </View>
          )}
        </Animated.View>

        {/* Announcements */}
        {!loadError && (
          <Animated.View entering={FadeInDown.delay(80).duration(380)}>
            <SectionHeader title="Announcements" style={styles.sectionPad} />
            <GymBannerCarousel banners={banners} onBannerPress={handleBannerPress} />
          </Animated.View>
        )}

        {/* About */}
        {gymData && (
          <Animated.View entering={FadeInDown.delay(140).duration(380)} style={[styles.section, styles.sectionPad]}>
            <SectionHeader title="About" />
            <Card>
              <Text style={styles.aboutDescription}>
                {gymData.description || `Welcome to ${gymData.name}. Log your meals here and your coach can see how your nutrition supports your training.`}
              </Text>
            </Card>
          </Animated.View>
        )}

        {/* Trainer tip */}
        <Animated.View entering={FadeInDown.delay(200).duration(380)} style={[styles.section, styles.sectionPad]}>
          <SectionHeader title="Trainer tip of the day" />
          <Card style={styles.tipCard}>
            <View style={styles.tipIcon}>
              <LightbulbIcon size={20} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tipText}>
                Stay hydrated during workouts. Drink water before, during and after your training session.
              </Text>
              <Text style={styles.tipTrainer}>Coach Mike</Text>
            </View>
          </Card>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: spacing.xxxl },
  header: { paddingHorizontal: gutter, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  overline: { ...type.overline, color: colors.textTertiary, textTransform: "uppercase" },
  gymRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg, marginTop: spacing.md },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontFamily: fonts.display, fontSize: 34, color: colors.onPrimary },
  gymName: { ...type.title1, color: colors.textPrimary, textTransform: "uppercase" },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  gymLocation: { ...type.subhead, color: colors.textSecondary },
  section: { marginTop: spacing.xl },
  sectionPad: { paddingHorizontal: gutter },
  aboutDescription: { ...type.body, color: colors.textSecondary },
  tipCard: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  tipIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  tipText: { ...type.body, color: colors.textPrimary },
  tipTrainer: { ...type.footnote, color: colors.textTertiary, marginTop: spacing.sm },
});
