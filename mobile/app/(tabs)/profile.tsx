import { TrophyIcon, FlameIcon, SnowflakeIcon, ChevronRightIcon, LogOutIcon, MailIcon, DumbbellIcon, TargetIcon } from "../../components/icons/icons";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { LevelBadge } from "../../components/LevelBadge";
import { AnimatedCounter } from "../../components/AnimatedCounter";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { useAuth } from "../../store/useAuth";
import { useGamification } from "../../store/useGamification";
import { haptics } from "../../utils/haptics";
import { useEffect, useState } from "react";
import { apiService } from "../../services/api";
import { cancelAllNotifications } from "../../services/notificationService";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Button, Card, InlineBanner, SectionHeader, Skeleton } from "../../components/ui";
import { ScaleTouchable } from "../../components/ScaleTouchable";

const GOAL_LABELS: Record<string, string> = {
  fat_loss: "Lose fat",
  maintenance: "Maintain",
  muscle_gain: "Build muscle",
};

export default function Profile() {
  const router = useRouter();
  const { logout } = useAuth();
  const token = useAuth((s) => s.token);
  const gymId = useAuth((s) => s.gymId);
  const { 
    totalXp, 
    currentLevel, 
    currentStreak, 
    highestStreak,
    streakFreezeCount,
    hasNewlyUnlockedBadges,
    markProfileViewed,
    fetchGamificationData,
  } = useGamification();
  
  const [userInfo, setUserInfo] = useState<{
    email: string;
    gym_name: string;
    goal: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  
  // Custom modal for logout confirmation
  const logoutModal = useCustomModal();

  useEffect(() => {
    loadUserInfo();
    // Fetch gamification data
    if (token) {
      fetchGamificationData();
    }
    // Mark profile as viewed to clear notification badge
    markProfileViewed();
  }, [token]);

  const loadUserInfo = async () => {
    setLoadError(false);
    try {
      if (token) {
        apiService.setToken(token);
        const response = await apiService.getUserProfile();
        setUserInfo({
          email: response.email,
          gym_name: response.gym?.name || "Unknown Gym",
          goal: response.goal || "Not set",
        });
      }
    } catch (error) {
      console.error("Failed to load user info:", error);
      setLoadError(true);
      // Fallback so the screen still renders; the banner explains the gap
      setUserInfo({
        email: "Unavailable",
        gym_name: gymId ? `Gym #${gymId}` : "Unknown Gym",
        goal: "Not set",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logoutModal.showModal({
      title: 'Log out?',
      message: "You'll need your email and password to log back in. Your meals and streak stay saved.",
      confirmText: 'Log out',
      cancelText: 'Cancel',
      type: 'destructive',
      onConfirm: performLogout,
    });
  };

  const performLogout = async () => {
    try {
      haptics.medium();
      
      
      // Cancel all scheduled notifications
      await cancelAllNotifications();
      
      await logout();
      
      // Navigate to select-location
      router.replace("/(auth)/select-location");
    } catch (error) {
      console.error("🔴 Logout error:", error);
      logoutModal.showModal({
        title: "Couldn't log out",
        message: 'Something went wrong. Please try again.',
        confirmText: 'OK',
        cancelText: '',
        type: 'default',
        onConfirm: () => {},
      });
    }
  };

  const initial = (loadError ? "?" : userInfo?.email || "?").trim().charAt(0).toUpperCase();
  const goalLabel = userInfo ? GOAL_LABELS[userInfo.goal] ?? userInfo.goal : "";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Identity */}
        <Animated.View entering={FadeInDown.duration(380)} style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            {loading ? (
              <>
                <Skeleton width="70%" height={22} />
                <Skeleton width="45%" height={14} style={{ marginTop: 8 }} />
              </>
            ) : (
              <>
                <Text style={styles.name} numberOfLines={1} accessibilityRole="header">
                  {loadError ? "Profile" : userInfo?.email?.split("@")[0] || "Profile"}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {userInfo?.gym_name}
                </Text>
              </>
            )}
          </View>
        </Animated.View>

        {/* Progress */}
        <Animated.View entering={FadeInDown.delay(80).duration(380)}>
          <Card>
            <View style={styles.levelRow}>
              <LevelBadge level={currentLevel} size={72} animated={false} />
              <View style={{ flex: 1 }}>
                <Text style={styles.levelText}>Level {currentLevel}</Text>
                <View style={styles.xpRow}>
                  <AnimatedCounter value={totalXp} style={styles.xpValue} />
                  <Text style={styles.xpLabel}> total XP</Text>
                </View>
              </View>
            </View>

            <View style={styles.statsRow}>
              <Stat icon={<FlameIcon size={18} color={colors.streak} />} value={currentStreak} label="Current streak" unit="days" />
              <View style={styles.vDivider} />
              <Stat icon={<TrophyIcon size={18} color={colors.level} filled={false} />} value={highestStreak} label="Best streak" unit="days" />
              <View style={styles.vDivider} />
              <Stat icon={<SnowflakeIcon size={18} color={colors.freeze} />} value={streakFreezeCount} label="Freezes" unit="ready" />
            </View>

            <ScaleTouchable
              onPress={() => {
                haptics.light();
                router.push("/(tabs)/gamification-profile");
              }}
              style={styles.badgesRow}
              accessibilityRole="button"
              accessibilityLabel={`Badges and XP history${hasNewlyUnlockedBadges() ? ", new badge unlocked" : ""}`}
              scaleTo={0.98}
            >
              <View style={styles.badgesIcon}>
                <TrophyIcon size={20} color={colors.onPrimary} />
              </View>
              <Text style={styles.badgesText}>Badges & XP history</Text>
              {hasNewlyUnlockedBadges() && (
                <View style={styles.newPill}>
                  <Text style={styles.newPillText}>New</Text>
                </View>
              )}
              <ChevronRightIcon size={20} color={colors.textTertiary} />
            </ScaleTouchable>
          </Card>
        </Animated.View>

        {/* Account */}
        <Animated.View entering={FadeInDown.delay(140).duration(380)} style={styles.section}>
          <SectionHeader title="Account" />
          {loadError ? (
            <View style={{ marginBottom: spacing.md, gap: spacing.sm }}>
              <InlineBanner message="Couldn't load your account details. Check your connection." />
              <Button title="Try again" variant="secondary" size="md" onPress={loadUserInfo} />
            </View>
          ) : null}
          <Card padded={false}>
            {loading ? (
              <View style={{ padding: spacing.lg, gap: spacing.md }}>
                <Skeleton height={18} />
                <Skeleton height={18} />
                <Skeleton height={18} />
              </View>
            ) : userInfo ? (
              <>
                <InfoRow icon={<MailIcon size={18} color={colors.textSecondary} />} label="Email" value={userInfo.email} />
                <View style={styles.rowDivider} />
                <InfoRow icon={<DumbbellIcon size={18} color={colors.textSecondary} />} label="Gym" value={userInfo.gym_name} />
                <View style={styles.rowDivider} />
                <InfoRow icon={<TargetIcon size={18} color={colors.textSecondary} />} label="Goal" value={goalLabel} />
              </>
            ) : (
              <Text style={[styles.sub, { padding: spacing.lg }]}>Couldn't load your profile. Pull down on Today to retry.</Text>
            )}
          </Card>
        </Animated.View>

        <View style={styles.section}>
          <Button
            title="Log out"
            variant="danger"
            onPress={handleLogout}
            icon={<LogOutIcon size={18} color={colors.error} />}
            testID="logout-button"
          />
          <Text style={styles.version}>AI Diet Tracker v{Constants.expoConfig?.version ?? "1.2.0"}</Text>
        </View>
      </ScrollView>

      <CustomModal
        visible={logoutModal.visible}
        title={logoutModal.config.title}
        message={logoutModal.config.message}
        confirmText={logoutModal.config.confirmText}
        cancelText={logoutModal.config.cancelText}
        type={logoutModal.config.type}
        onConfirm={logoutModal.handleConfirm}
        onCancel={logoutModal.handleCancel}
      />
    </SafeAreaView>
  );
}

function Stat({ icon, value, label, unit }: { icon: React.ReactNode; value: number; label: string; unit: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value} ${unit}`}>
      {icon}
      <AnimatedCounter value={value} style={styles.statValue} />
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.infoRow} accessible accessibilityLabel={`${label}: ${value}`}>
      {icon}
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingBottom: spacing.xxxl },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  avatar: { width: 64, height: 64, borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.ink, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40, color: colors.onPrimary },
  name: { ...type.title1, color: colors.textPrimary },
  sub: { ...type.subhead, color: colors.textSecondary },
  levelRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  levelText: { ...type.title2, color: colors.textPrimary },
  xpRow: { flexDirection: "row", alignItems: "baseline", marginTop: 2 },
  xpValue: { fontFamily: fonts.display, fontSize: 22, color: colors.primaryText, fontVariant: ["tabular-nums"] },
  xpLabel: { ...type.footnote, color: colors.textTertiary },
  statsRow: {
    flexDirection: "row",
    marginTop: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  stat: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  statLabel: { ...type.caption, color: colors.textTertiary, textAlign: "center" },
  vDivider: { width: 1, backgroundColor: colors.divider },
  badgesRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.lg, minHeight: 48 },
  badgesIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  badgesText: { ...type.headline, color: colors.textPrimary, flex: 1 },
  newPill: { backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  newPillText: { ...type.caption, color: colors.onPrimary, fontFamily: fonts.bold },
  section: { marginTop: spacing.xl },
  infoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 56 },
  infoLabel: { ...type.callout, color: colors.textSecondary, width: 52 },
  infoValue: { ...type.callout, color: colors.textPrimary, flex: 1, textAlign: "right" },
  rowDivider: { height: 1, backgroundColor: colors.divider, marginLeft: 48 },
  version: { ...type.caption, color: colors.textTertiary, textAlign: "center", marginTop: spacing.lg },
});
