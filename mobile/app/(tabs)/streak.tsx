import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService, StreakSummary } from "../../services/api";
import { useProfile } from "../../store/useProfile";
import { useUI } from "../../store/useUI";
import { shortDate } from "../../utils/mealTimes";
import { Ic } from "../../components/launch/Ic";
import { Card, Chip, Hero, IconBtn, Overline, ScreenHead, Switch } from "../../components/launch/Kit";
import { Dialog } from "../../components/launch/Dialog";
import { ErrorState, Skeleton } from "../../components/ui";

const BAND_COLORS = [palette.pink, palette.orange, palette.violet];

export default function Streak() {
  const router = useRouter();
  const version = useUI((u) => u.dataVersion);
  const [data, setData] = useState<StreakSummary | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [festOpen, setFestOpen] = useState(false);
  const [festDays, setFestDays] = useState(3);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiService.getStreak());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useFocusEffect(useCallback(() => void load(), [version]));

  const setFestival = async (days: number) => {
    setBusy(true);
    try {
      const p = await apiService.updateSettings({ festival_days: days });
      useProfile.getState().setProfile(p);
      await load();
      setFestOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const days = data?.current_streak ?? 0;
  const bands = data?.bands ?? [];
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
          <IconBtn name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/you"))} />
          <View style={{ flex: 1 }}>
            <ScreenHead over={data ? (data.logged_today ? `Day ${days} · locked in today` : days ? `Day ${days} · log today to keep it` : "Start today") : "Streak"} title="Streak" />
          </View>
        </View>
        {error && !data ? <ErrorState onAction={load} /> : null}
        {!data && !error ? <Skeleton height={240} radius={20} /> : null}
        {data ? (
          <>
            <Hero pad={16}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                    <Text style={s.big} testID="streak-days">{days}</Text>
                    <Text style={s.daysWord}>{days === 1 ? "DAY" : "DAYS"}</Text>
                  </View>
                  <Text style={s.best}>Best: {data.best_streak}. One log a day keeps it.</Text>
                </View>
                <View style={s.token} accessible accessibilityLabel={`${data.freezes} streak freeze${data.freezes === 1 ? "" : "s"} left`}>
                  <Ic name="snow" color={palette.ink} size={26} sw={2.6} />
                  <Text style={s.tokenText}>{data.freezes} LEFT</Text>
                </View>
              </View>
              <View style={{ gap: 8, marginTop: 14 }}>
                {(bands.length ? bands : [{ week: 1, days: [] as string[] }]).map((b, i) => {
                  const full = b.days.length >= 7;
                  const col = full ? BAND_COLORS[i % BAND_COLORS.length] : palette.sun;
                  return (
                    <View key={b.week} style={s.bandRow} accessible accessibilityLabel={`Week ${b.week}: ${b.days.length} of 7 days`}>
                      <Text style={s.weekLabel}>WEEK {b.week}</Text>
                      <View style={s.band}>
                        {Array.from({ length: 7 }, (_, k) => {
                          const st = b.days[k];
                          return <View key={k} style={[s.bandTick, { backgroundColor: st ? (st === "active" ? col : "#BFE3FF") : "rgba(255,246,236,0.14)" }]} />;
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            </Hero>

            <Card pad={12}>
              <View style={[s.infoRow, { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                <View style={[s.infoIcon, { backgroundColor: palette.ice, borderRadius: 22 }]}>
                  <Ic name="snow" color={palette.ink} size={22} sw={2.6} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.infoTitle}>{data.freezes} freeze{data.freezes === 1 ? "" : "s"} ready</Text>
                  <Text style={s.infoSub}>Saves a missed day by itself. New one each Monday.</Text>
                </View>
              </View>
              <View style={[s.infoRow, { paddingTop: 10 }]}>
                <View style={[s.infoIcon, { backgroundColor: palette.sun }]}>
                  <Ic name="repeat" color={palette.ink} size={22} sw={2.6} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.infoTitle}>Forgot to log?</Text>
                  <Text style={s.infoSub}>{data.repair.available ? "Add yesterday’s meals to repair." : "Yesterday is covered. Nice."}</Text>
                </View>
                <Pressable
                  testID="repair"
                  accessibilityRole="button"
                  accessibilityLabel={`Repair: log a meal for ${shortDate(data.repair.date)}`}
                  disabled={!data.repair.available}
                  onPress={() => useUI.getState().openLog({ day: "yesterday" })}
                  style={[s.repair, !data.repair.available ? { opacity: 0.45 } : null]}
                >
                  <Text style={s.repairText}>REPAIR</Text>
                </Pressable>
              </View>
            </Card>

            <View>
              <Overline size={12}>{data.next_milestone ? `Milestones · next at ${data.next_milestone}` : "Milestones · all done"}</Overline>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                {data.milestones.map((m) => (
                  <View key={m.days} accessible accessibilityLabel={`${m.days} days ${m.reached ? "done" : "to go"}`} style={[s.ms, m.reached ? s.msDone : null]}>
                    <Text style={[s.msNum, { color: m.reached ? palette.ink : colors.text }]}>{m.days}</Text>
                    <Text style={[s.msLabel, { color: m.reached ? palette.ink : colors.textMuted }]}>{m.reached ? "DONE" : "DAYS"}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={s.fest}>
              <Ic name="pause" color={colors.text} size={22} sw={2.4} />
              <View style={{ flex: 1 }}>
                <Text style={s.infoTitle}>Festival mode</Text>
                <Text style={s.infoSub}>
                  {data.festival_until ? `Paused until ${shortDate(data.festival_until)}. Your streak waits for you.` : "Pause for a wedding, Diwali or travel"}
                </Text>
              </View>
              <Switch value={!!data.festival_until} onChange={(on) => (on ? setFestOpen(true) : setFestival(0))} label="Festival mode" testID="festival-switch" />
            </View>
          </>
        ) : null}
      </ScrollView>
      <Dialog visible={festOpen} title="Pause your streak" onClose={() => setFestOpen(false)} primary={`Pause for ${festDays} day${festDays === 1 ? "" : "s"}`} onPrimary={() => setFestival(festDays)} busy={busy}>
        <Text style={s.infoSub}>Missed days in the pause don’t break your streak or use freezes. Up to {data?.festival_max_days ?? 7} days, starting today.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[1, 2, 3, 5, 7].map((n) => (
            <Chip key={n} label={`${n} day${n === 1 ? "" : "s"}`} selected={festDays === n} onPress={() => setFestDays(n)} />
          ))}
        </View>
      </Dialog>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  big: { fontFamily: fonts.display, fontSize: 80, lineHeight: 88, color: colors.onHero },
  daysWord: { fontFamily: fonts.display, fontSize: 26, color: palette.sun },
  best: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onHeroMuted, marginTop: 2 },
  token: { width: 72, height: 72, borderRadius: 36, backgroundColor: palette.ice, borderWidth: 3, borderColor: colors.onHero, alignItems: "center", justifyContent: "center" },
  tokenText: { fontFamily: fonts.bold, fontSize: 12, color: palette.ink, marginTop: 3 },
  bandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  weekLabel: { width: 62, fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.2, color: "#C9BAA9" },
  band: { flex: 1, flexDirection: "row", gap: 4, height: 22, padding: 4, borderRadius: 8, backgroundColor: "#000", borderWidth: 1.5, borderColor: "#3A2F26" },
  bandTick: { flex: 1, borderRadius: 3 },
  infoRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  infoIcon: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  infoTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
  infoSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  repair: { height: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, justifyContent: "center" },
  repairText: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 0.7, color: colors.text },
  ms: { flex: 1, height: 56, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: colors.textMuted, alignItems: "center", justifyContent: "center", gap: 2 },
  msDone: { borderStyle: "solid", borderColor: colors.line, backgroundColor: palette.orange },
  msNum: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  msLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.1 },
  fest: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 6, paddingHorizontal: 2 },
});
