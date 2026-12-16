import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { cancelAllNotifications } from "../../services/notificationService";
import { useAuth } from "../../store/useAuth";
import { useProfile } from "../../store/useProfile";
import { haptics } from "../../utils/haptics";
import { Ic, IcName } from "../../components/launch/Ic";
import { Avatar, Card, Hero, Overline, ScreenHead } from "../../components/launch/Kit";
import { Dialog } from "../../components/launch/Dialog";
import { ErrorState, Skeleton } from "../../components/ui";
import { AppearancePicker } from "../../components/fun/AppearancePicker";
import { XPBar } from "../../components/fun/XPBar";
import { apiService } from "../../services/api";
import { xpSeen } from "../../utils/level";

function Row({ icon, title, sub, onPress, testID, tone }: { icon: IcName; title: string; sub?: string; onPress: () => void; testID?: string; tone?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={sub ? `${title}. ${sub}` : title} onPress={onPress} style={({ pressed }) => [s.row, pressed ? { opacity: 0.7 } : null]}>
      <View style={[s.rowIcon, tone ? { backgroundColor: tone } : null]}>
        <Ic name={icon} color={tone ? palette.ink : colors.text} size={22} sw={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{title}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
      <Ic name="chev" color={colors.textMuted} size={20} sw={2.4} />
    </Pressable>
  );
}

export default function You() {
  const router = useRouter();
  const profile = useProfile((p) => p.profile);
  const [confirmOut, setConfirmOut] = useState(false);
  const [xp, setXp] = useState<{ from: number | null; to: number } | null>(null);
  useFocusEffect(
    useCallback(() => {
      useProfile.getState().load();
      let live = true;
      Promise.all([apiService.getGamificationProfile(), xpSeen.get()])
        .then(([g, seen]) => {
          if (!live) return;
          const to = g.total_xp || 0;
          setXp({ from: seen === null ? null : Math.min(seen, to), to });
          xpSeen.set(to);
        })
        .catch(() => {});
      return () => {
        live = false;
      };
    }, [])
  );

  const logout = async () => {
    haptics.medium();
    setConfirmOut(false);
    await cancelAllNotifications().catch(() => {});
    useProfile.getState().reset();
    await useAuth.getState().logout();
    router.replace("/(auth)/select-location");
  };

  if (!profile) {
    return (
      <SafeAreaView style={s.screen} edges={["top"]}>
        <View style={{ padding: 16, gap: 12 }}>
          {useProfile.getState().error ? <ErrorState onAction={() => useProfile.getState().load()} /> : <Skeleton height={160} radius={20} />}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}>
        <ScreenHead over={profile.gym ? profile.gym.name : "Your profile"} title="You" />
        <Hero pad={16}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar initials={profile.initials} bg={colors.violet} fg={colors.onViolet} size={64} />
            <View style={{ flex: 1 }}>
              <Text style={s.name} numberOfLines={1}>
                {profile.display_name}
              </Text>
              <Text style={s.meta}>
                {profile.goal} · Level {profile.level}
              </Text>
            </View>
          </View>
          {xp ? (
            <View style={{ marginTop: 14 }}>
              <XPBar key={`${xp.from}-${xp.to}`} from={xp.from} to={xp.to} onInk testID="you-xp" />
            </View>
          ) : null}
          <View style={s.stats}>
            <View style={s.stat}>
              <Overline color={palette.sun} size={12}>
                Protein
              </Overline>
              <Text style={s.statVal}>{profile.targets.protein} G</Text>
            </View>
            <View style={s.stat}>
              <Overline color={colors.onHeroMuted} size={12}>
                Calorie guide
              </Overline>
              <Text style={s.statVal}>{profile.targets.calories.toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </Hero>

        <Card pad={6}>
          <Row icon="chart" title="Progress" sub="Your weeks, protein days and weight" onPress={() => router.push("/(tabs)/progress")} tone={palette.ice} testID="you-progress" />
          <Row icon="flame" title="Streak" sub="Freezes, repair, festival mode" onPress={() => router.push("/(tabs)/streak")} tone={palette.sun} testID="you-streak" />
          <Row icon="trophy" title="Trophy room" sub="Badges and level" onPress={() => router.push("/(tabs)/trophies")} tone={palette.orange} testID="you-trophies" />
          <Row icon="share" title="Share your week" sub="Story cards for Instagram and WhatsApp" onPress={() => router.push("/share")} tone={palette.pink} testID="you-share" />
        </Card>

        <AppearancePicker />

        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/paywall" } as any)} style={s.pro} testID="you-pro">
          <View style={{ flex: 1 }}>
            <Text style={s.proTitle}>GO PRO</Text>
            <Text style={s.proSub}>Unlimited photo and voice logging. Coming soon.</Text>
          </View>
          <Ic name="chev" color={palette.ink} size={22} sw={2.6} />
        </Pressable>

        <Card pad={6}>
          <Row icon="edit" title="Targets and goal" sub={`${profile.targets.protein} g protein · ${profile.goal}`} onPress={() => router.push({ pathname: "/(tabs)/settings", params: { section: "targets" } })} testID="you-settings" />
          <Row icon="bell" title="Meal times and reminders" sub="One nudge at each meal you pick" onPress={() => router.push({ pathname: "/(tabs)/settings", params: { section: "times" } })} />
          <Row icon="lock" title="Privacy" sub="Weight tracking, gym board" onPress={() => router.push({ pathname: "/(tabs)/settings", params: { section: "privacy" } })} />
        </Card>

        <Pressable accessibilityRole="button" onPress={() => setConfirmOut(true)} style={s.out} testID="logout">
          <Text style={s.outText}>Log out</Text>
        </Pressable>
        <Text style={s.foot}>{profile.email}</Text>
      </ScrollView>
      <Dialog visible={confirmOut} title="Log out?" onClose={() => setConfirmOut(false)} primary="Log out" onPrimary={logout}>
        <Text style={s.rowSub}>You’ll need your email and password to log back in. Your meals and streak stay saved.</Text>
      </Dialog>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  name: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, textTransform: "uppercase", color: colors.onHero },
  meta: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onHeroMuted },
  stats: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: colors.heroInset },
  statVal: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.onHero, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 10, paddingVertical: 8 },
  rowIcon: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  rowSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  pro: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 16, backgroundColor: palette.sun, borderWidth: 2, borderBottomWidth: 6, borderColor: palette.ink, borderBottomColor: colors.shadowEdge },
  proTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: palette.ink },
  proSub: { fontFamily: fonts.semibold, fontSize: 14, color: palette.ink },
  out: { minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 2, borderColor: colors.line },
  outText: { fontFamily: fonts.bold, fontSize: 16, color: colors.error },
  foot: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, textAlign: "center" },
});
