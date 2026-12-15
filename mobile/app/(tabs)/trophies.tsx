import React, { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService, Badge, GamificationProfile } from "../../services/api";
import { BadgeCard, Rarity, rarityOf } from "../../components/launch/BadgeCard";
import { Bar, Card, Chip, IconBtn, ScreenHead } from "../../components/launch/Kit";
import { ErrorState, Skeleton } from "../../components/ui";

export default function Trophies() {
  const router = useRouter();
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const [gp, setGp] = useState<GamificationProfile | null>(null);
  const [filter, setFilter] = useState<"all" | Rarity>("all");
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [b, g] = await Promise.all([apiService.getBadges(), apiService.getGamificationProfile()]);
      setBadges(b.badges);
      setGp(g);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useFocusEffect(useCallback(() => void load(), []));

  const owned = badges?.filter((b) => b.unlocked).length ?? 0;
  const shown = (badges || [])
    .filter((b) => filter === "all" || rarityOf(b) === filter)
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
          <IconBtn name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/you"))} />
          <View style={{ flex: 1 }}>
            <ScreenHead over={badges ? `${owned} of ${badges.length} collected` : "Badges"} title="Trophy room" />
          </View>
        </View>
        {error && !badges ? <ErrorState onAction={load} /> : null}
        {!badges && !error ? <Skeleton height={300} radius={16} /> : null}
        {gp ? (
          <Card pad={12}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={s.lvl}>
                <Text style={[s.lvlSmall, { color: colors.onViolet }]}>LEVEL</Text>
                <Text style={[s.lvlNum, { color: colors.onViolet }]}>{gp.current_level}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <Text style={s.xp}>{gp.total_xp.toLocaleString("en-IN")} XP</Text>
                  <Text style={s.toNext}>
                    {gp.xp_to_next_level} to level {gp.current_level + 1}
                  </Text>
                </View>
                <Bar pct={gp.level_progress_percentage} color={palette.orange} track={colors.track} h={10} style={{ marginTop: 8 }} />
              </View>
            </View>
          </Card>
        ) : null}
        {badges ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(["all", "common", "rare", "legendary"] as const).map((f) => (
                <Chip key={f} label={f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)} selected={filter === f} onPress={() => setFilter(f)} height={48} style={{ paddingHorizontal: 14 }} />
              ))}
            </ScrollView>
            <View style={s.grid}>
              {shown.map((b) => (
                <View key={b.id} style={s.cell}>
                  <BadgeCard b={b} />
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  lvl: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.violet, alignItems: "center", justifyContent: "center" },
  lvlSmall: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1 },
  lvlNum: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  xp: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  toNext: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  cell: { width: "50%", padding: 5 },
});
