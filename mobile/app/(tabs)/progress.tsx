/**
 * Progress: consistency, not weight. Month calendar (protein hit / logged / freeze),
 * last week's protein bars, opt-in private weight and a training note.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { colors, fonts, isDark, palette } from "../../constants/theme";
import { apiService, Checkin, Consistency, WeightResponse } from "../../services/api";
import { useProfile } from "../../store/useProfile";
import { useUI } from "../../store/useUI";
import { shortDate } from "../../utils/mealTimes";
import { Ic } from "../../components/launch/Ic";
import { Card, Chip, Hero, IconBtn, Overline, ScreenHead, Switch } from "../../components/launch/Kit";
import { Dialog, fieldStyle } from "../../components/launch/Dialog";
import { ErrorState, Skeleton } from "../../components/ui";

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function shiftMonth(key: string, by: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return monthKey(d);
}

export default function Progress() {
  const { height: H } = useWindowDimensions();
  const profile = useProfile((p) => p.profile);
  const version = useUI((u) => u.dataVersion);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [data, setData] = useState<Consistency | null>(null);
  const [error, setError] = useState(false);
  const [checkin, setCheckin] = useState<Checkin | null>(null);
  const [weight, setWeight] = useState<WeightResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [kg, setKg] = useState("");
  const [note, setNote] = useState("");
  const [energy, setEnergy] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const load = useCallback(async (m = month) => {
    try {
      const [c] = await Promise.all([
        apiService.getConsistency(m),
        apiService.getCheckin().then(setCheckin).catch(() => {}),
        apiService.getWeight().then(setWeight).catch(() => {}),
      ]);
      setData(c);
      setError(false);
    } catch {
      setError(true);
    }
  }, [month]);

  useEffect(() => {
    load(month);
  }, [month, version]);
  useFocusEffect(useCallback(() => void load(month), [month]));

  const toggleWeight = async (on: boolean) => {
    try {
      const p = await apiService.updateSettings({ track_weight: on });
      useProfile.getState().setProfile(p);
      setWeight((w) => (w ? { ...w, track_weight: on } : w));
      if (on) setWeightOpen(true);
    } catch {
      // switch stays as it was
    }
  };

  const saveWeight = async () => {
    const v = parseFloat(kg.replace(",", "."));
    if (!isFinite(v) || v < 25 || v > 350) {
      setFormErr("Enter your weight in kg, like 72.5");
      return;
    }
    setBusy(true);
    try {
      setWeight(await apiService.logWeight(v));
      setWeightOpen(false);
      setKg("");
      setFormErr(null);
    } catch {
      setFormErr("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const saveNote = async () => {
    setBusy(true);
    try {
      setCheckin(await apiService.updateCheckin({ note: note.trim() || null, ...(energy ? { energy } : {}) }));
      setNoteOpen(false);
    } catch {
      setFormErr("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const ch = H < 900 ? 32 : 42;
  const bh = H < 900 ? 56 : 72;
  const g = H < 900 ? 12 : 16;
  const isThisMonth = month === monthKey(new Date());
  const weightOn = !!(weight?.track_weight ?? profile?.track_weight);

  let cells: React.ReactNode[] = [];
  if (data) {
    const first = new Date(data.days[0].date + "T00:00:00");
    const lead = (first.getDay() + 6) % 7;
    cells = Array.from({ length: lead }, (_, i) => <View key={`l${i}`} style={{ width: "14.28%", height: ch }} />);
    for (const d of data.days) {
      const n = parseInt(d.date.slice(8), 10);
      let st: any = { backgroundColor: "transparent", borderColor: "transparent" };
      let fg = colors.textMuted;
      let label = `${shortDate(d.date)}`;
      let inner: React.ReactNode = null;
      if (d.today) {
        st = { backgroundColor: palette.sun, borderColor: colors.line, borderStyle: "solid" };
        fg = palette.ink;
        label += d.protein_hit ? ", today, protein hit" : d.logged ? ", today, logged" : ", today";
      } else if (d.protein_hit) {
        st = { backgroundColor: palette.orange, borderColor: colors.line };
        fg = palette.ink;
        label += ", protein hit";
      } else if (d.logged) {
        st = { backgroundColor: colors.surface, borderColor: colors.line };
        fg = colors.text;
        label += ", logged";
      } else if (d.freeze || d.paused) {
        st = { backgroundColor: colors.surface2, borderColor: colors.textMuted, borderStyle: "dashed" };
        inner = <Ic name={d.paused ? "pause" : "snow"} color={colors.text} size={16} sw={2.4} />;
        label += d.paused ? ", festival pause" : ", freeze used";
      }
      cells.push(
        <View key={d.date} style={{ width: "14.28%", padding: 2 }}>
          <View accessible accessibilityLabel={label} style={[s.cell, { height: ch }, st, d.today ? s.todayRing : null]}>
            {inner || <Text style={[s.cellText, { color: fg }]}>{n}</Text>}
          </View>
        </View>
      );
    }
  }

  const lw = data?.last_week;
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: g }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load(month);
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
      >
        <ScreenHead over="Your consistency" title="Progress" />
        {error && !data ? <ErrorState onAction={() => load(month)} message="Pull down to try again." /> : null}
        {!data && !error ? <Skeleton height={330} radius={16} /> : null}
        {data ? (
          <Card pad={12}>
            <View style={s.calHead}>
              <Text style={s.month}>{data.month_label.split(" ")[0]}</Text>
              <View style={{ flexDirection: "row", gap: 4 }}>
                <IconBtn name="back" label="Previous month" border={false} onPress={() => setMonth(shiftMonth(month, -1))} />
                <IconBtn name="chev" label="Next month" border={false} disabled={isThisMonth} onPress={() => setMonth(shiftMonth(month, 1))} />
              </View>
            </View>
            <View style={s.grid}>
              {"MTWTFSS".split("").map((d, i) => (
                <Text key={i} style={s.dow} accessibilityElementsHidden>
                  {d}
                </Text>
              ))}
              {cells}
            </View>
            <View style={s.legend}>
              {[
                { st: { backgroundColor: palette.orange, borderColor: colors.line, borderStyle: "solid" as const }, t: "Protein hit" },
                { st: { backgroundColor: colors.surface, borderColor: colors.line, borderStyle: "solid" as const }, t: "Logged" },
                { st: { borderColor: colors.textMuted, borderStyle: "dashed" as const }, t: "Freeze" },
              ].map((l) => (
                <View key={l.t} style={s.legItem}>
                  <View style={[s.legBox, l.st]} />
                  <Text style={s.legText}>{l.t}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {lw ? (
          <Hero pad={14} stripe={false}>
            <Overline color={palette.sun} size={12}>
              {`Last week · ${shortDate(lw.start).split(" ")[0]} to ${shortDate(lw.end)}`}
            </Overline>
            <View style={s.weekRow}>
              <View>
                <Text style={s.weekBig}>
                  {lw.protein_days} / 7
                </Text>
                <Text style={s.weekSub}>days on protein</Text>
                <Text style={s.weekMuted}>{lw.logged_days === 7 ? "Logged all 7" : `Logged ${lw.logged_days} of 7`}</Text>
              </View>
              <View style={s.bars} accessible accessibilityLabel={`Protein each day last week: ${lw.days.map((d) => `${d.protein_pct}%`).join(", ")}`}>
                {lw.days.map((d, i) => {
                  const v = Math.min(d.protein_pct, 112);
                  return (
                    <View key={d.date} style={s.barCol}>
                      <View style={{ height: bh, width: "100%", justifyContent: "flex-end" }}>
                        <View
                          style={[
                            { height: Math.max(d.logged ? 4 : 0, (v / 112) * bh), borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
                            d.protein_hit ? { backgroundColor: palette.orange, borderWidth: 2, borderColor: isDark ? colors.line : palette.ink } : { backgroundColor: colors.neutral },
                          ]}
                        />
                      </View>
                      <Text style={s.barDay}>{"MTWTFSS"[i]}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </Hero>
        ) : null}

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Card pad={12} style={{ flex: 1, minWidth: 0 }}>
            <View style={s.tileHead}>
              <Ic name="scale" color={colors.text} size={22} sw={2.2} />
              <Switch value={weightOn} onChange={toggleWeight} label="Track weight" testID="weight-switch" />
            </View>
            <Pressable accessibilityRole="button" disabled={!weightOn} onPress={() => setWeightOpen(true)} accessibilityLabel={weightOn ? "Log today's weight" : "Track weight is off"}>
              <Text style={s.tileTitle}>{weightOn && weight?.latest ? `${weight.latest.kg} KG` : "Track weight"}</Text>
              <Text style={s.tileSub}>{weightOn ? (weight?.latest ? `${shortDate(weight.latest.date)} · tap to update` : "Private. Tap to log.") : "Off. Private if on."}</Text>
            </Pressable>
          </Card>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Training notes. Edit"
            onPress={() => {
              setNote(checkin?.note || "");
              setEnergy(checkin?.energy ?? null);
              setNoteOpen(true);
            }}
            style={{ flex: 1, minWidth: 0 }}
          >
            <Card pad={12} style={{ flex: 1 }}>
              <View style={s.tileHead}>
                <Ic name="bolt" color={colors.text} size={22} sw={2.2} />
                <Overline size={12}>Notes</Overline>
              </View>
              <Text style={s.tileTitle} numberOfLines={2}>
                {checkin?.latest_note || "Add a note"}
              </Text>
              <Text style={s.tileSub}>{checkin?.week_energy ? `Energy ${checkin.week_energy}/5 this week` : "Lifts, energy, how training felt"}</Text>
            </Card>
          </Pressable>
        </View>
      </ScrollView>

      <Dialog visible={weightOpen} title="Today's weight" onClose={() => setWeightOpen(false)} primary="Save" onPrimary={saveWeight} busy={busy}>
        <TextInput value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder="72.5" placeholderTextColor={colors.textMuted} style={fieldStyle} accessibilityLabel="Weight in kilograms" autoFocus />
        <Text style={s.tileSub}>Only you see this. It never shows on the gym board or share cards.</Text>
        {formErr ? <Text style={s.err}>{formErr}</Text> : null}
      </Dialog>
      <Dialog visible={noteOpen} title="Training note" onClose={() => setNoteOpen(false)} primary="Save note" onPrimary={saveNote} busy={busy}>
        <TextInput value={note} onChangeText={setNote} maxLength={120} placeholder="Bench 60 × 8" placeholderTextColor={colors.textMuted} style={fieldStyle} accessibilityLabel="Note" autoFocus />
        <Overline size={12}>Energy today</Overline>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} label={String(n)} selected={energy === n} onPress={() => setEnergy(n)} style={{ paddingHorizontal: 18 }} accessibilityLabel={`Energy ${n} of 5`} />
          ))}
        </View>
        {formErr ? <Text style={s.err}>{formErr}</Text> : null}
      </Dialog>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  calHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  month: { fontFamily: fonts.display, fontSize: 22, textTransform: "uppercase", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dow: { width: "14.28%", textAlign: "center", fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted, paddingBottom: 4 },
  cell: { borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  todayRing: { outlineWidth: 2, outlineColor: colors.text, outlineOffset: 2 } as any,
  cellText: { fontFamily: fonts.display, fontSize: 17 },
  legend: { flexDirection: "row", gap: 14, flexWrap: "wrap", marginTop: 12 },
  legItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legBox: { width: 14, height: 14, borderRadius: 4, borderWidth: 2 },
  legText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  weekRow: { flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: 6 },
  weekBig: { fontFamily: fonts.display, fontSize: 56, lineHeight: 64, color: colors.onHero },
  weekSub: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onHero },
  weekMuted: { fontFamily: fonts.medium, fontSize: 14, color: colors.onHeroMuted },
  bars: { flex: 1, flexDirection: "row", gap: 4, padding: 8, borderRadius: 12, backgroundColor: colors.heroInset },
  barCol: { flex: 1, alignItems: "center", gap: 6 },
  barDay: { fontFamily: fonts.bold, fontSize: 12, color: colors.onHeroMuted },
  tileHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tileTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 24, textTransform: "uppercase", color: colors.text, marginTop: 8 },
  tileSub: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 4 },
  err: { fontFamily: fonts.semibold, fontSize: 14, color: colors.error },
});
