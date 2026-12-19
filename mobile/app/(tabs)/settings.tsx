import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, fonts } from "../../constants/theme";
import { apiErrorCode, apiService, FoodStyle, GoalType, MealTimes } from "../../services/api";
import { getRemindersEnabled, refreshMealReminders, setRemindersEnabled } from "../../services/notificationService";
import { useProfile } from "../../store/useProfile";
import { DEFAULT_MEAL_TIMES } from "../../utils/mealTimes";
import { Btn, Card, IconBtn, Overline, ScreenHead, Stepper, Switch } from "../../components/launch/Kit";
import { FoodStyleRows, GoalTiles } from "../../components/launch/Choices";
import { MealTimesEditor } from "../../components/launch/MealTimesEditor";
import { fieldStyle } from "../../components/launch/Dialog";
import { Skeleton } from "../../components/ui";

export default function Settings() {
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const profile = useProfile((p) => p.profile);
  const scroll = useRef<ScrollView>(null);
  const [y, setY] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [protein, setProtein] = useState(0);
  const [kcal, setKcal] = useState(0);
  const [times, setTimes] = useState<MealTimes>(DEFAULT_MEAL_TIMES);
  const [reminders, setReminders] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.display_name);
    setProtein(profile.targets.protein);
    setKcal(profile.targets.calories);
    setTimes(profile.meal_times);
  }, [profile?.id, profile?.targets.protein, profile?.targets.calories]);
  useEffect(() => {
    getRemindersEnabled().then(setReminders).catch(() => {});
  }, []);
  useEffect(() => {
    if (section && y[section] !== undefined) scroll.current?.scrollTo({ y: y[section] - 8, animated: true });
  }, [section, y[section || ""]]);

  if (!profile) return <Skeleton height={300} />;

  const update = async (body: Parameters<typeof apiService.updateSettings>[0], done?: string) => {
    setErr(null);
    try {
      const p = await apiService.updateSettings(body);
      useProfile.getState().setProfile(p);
      if (done) setMsg(done);
      return p;
    } catch {
      setErr("Couldn't save that. Try again.");
      return null;
    }
  };

  const saveTargets = async () => {
    setSaving(true);
    setErr(null);
    try {
      const r = await apiService.updateTargets({ protein, calories: kcal });
      await useProfile.getState().load();
      setMsg(r.warning === "steep_cut" ? "Saved. That calorie guide is a steep cut, so go easy and keep protein high." : "Targets saved.");
    } catch (e) {
      const code = apiErrorCode(e);
      setErr(code ? "That's outside the safe range. Try a value closer to your suggested target." : "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const lim = profile.protein_limits;
  const mark = (k: string) => (e: any) => {
    const v = e.nativeEvent.layout.y;
    setY((o) => (o[k] === v ? o : { ...o, [k]: v }));
  };

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
          <IconBtn name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/you"))} />
          <View style={{ flex: 1 }}>
            <ScreenHead over="You" title="Settings" />
          </View>
        </View>
        {msg ? <Text style={s.msg} accessibilityLiveRegion="polite">{msg}</Text> : null}
        {err ? <Text style={s.err}>{err}</Text> : null}

        <Card>
          <Overline size={12}>Your name</Overline>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            <TextInput value={name} onChangeText={setName} maxLength={40} style={[fieldStyle, { flex: 1, minWidth: 0 }]} accessibilityLabel="Your name" />
            <IconBtn name="check" label="Save name" size={56} bg={colors.primary} fg="#0D0B09" onPress={() => update({ display_name: name }, "Name saved.")} />
          </View>
        </Card>

        <View onLayout={mark("targets")} style={{ gap: 10 }}>
          <Overline>Goal</Overline>
          <GoalTiles value={profile.goal_type} onChange={(g: GoalType) => update({ goal_type: g }, "Goal changed. Your targets are updated.")} />
        </View>

        <Card>
          <Overline size={12}>Daily targets</Overline>
          <View style={s.tRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.tName}>Protein</Text>
              <Text style={s.tSub}>
                {lim.min}–{lim.max} g is safe for you
              </Text>
            </View>
            <Stepper value={`${protein}`} what="protein" onMinus={() => setProtein((p) => Math.max(lim.min, p - 5))} onPlus={() => setProtein((p) => Math.min(lim.max, p + 5))} />
          </View>
          <View style={s.tRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.tName}>Calorie guide</Text>
              <Text style={s.tSub}>A guide, not a limit. Never below {profile.calorie_floor.toLocaleString("en-IN")}.</Text>
            </View>
            <Stepper value={`${kcal}`} what="calories" onMinus={() => setKcal((k) => Math.max(profile.calorie_floor, k - 50))} onPlus={() => setKcal((k) => Math.min(6000, k + 50))} />
          </View>
          <Btn title="Save targets" onPress={saveTargets} loading={saving} style={{ marginTop: 12 }} disabled={protein === profile.targets.protein && kcal === profile.targets.calories} />
        </Card>

        <View style={{ gap: 10 }}>
          <Overline>Food style</Overline>
          <FoodStyleRows value={profile.food_style} onChange={(f: FoodStyle) => update({ food_style: f }, "Food style saved.")} />
        </View>

        <View onLayout={mark("times")} style={{ gap: 10 }}>
          <Overline>Meal times and reminders</Overline>
          <View style={s.switchRow}>
            <Text style={[s.tName, { flex: 1 }]}>Meal reminders</Text>
            <Switch
              value={reminders}
              label="Meal reminders"
              onChange={async (v) => {
                setReminders(v);
                await setRemindersEnabled(v);
              }}
            />
          </View>
          <MealTimesEditor
            value={times}
            onChange={async (t) => {
              setTimes(t);
              const p = await update({ meal_times: t });
              if (p) refreshMealReminders(p.targets.protein).catch(() => {});
            }}
          />
          <Text style={s.tSub}>Quiet hours 10 PM to 7 AM. Skip any reminder.</Text>
        </View>

        <View onLayout={mark("privacy")} style={{ gap: 10 }}>
          <Overline>Privacy</Overline>
          <Card pad={14}>
            <View style={s.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.tName}>Track weight</Text>
                <Text style={s.tSub}>Private. Never on the board or share cards.</Text>
              </View>
              <Switch value={profile.track_weight} label="Track weight" onChange={(v) => update({ track_weight: v })} />
            </View>
            <View style={[s.switchRow, { marginTop: 12 }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.tName}>Show me on my gym board</Text>
                <Text style={s.tSub}>Members see points, never meals or weight.</Text>
              </View>
              <Switch value={!profile.board_opt_out} label={profile.gym?.is_solo ? "Show me on the Solo league board" : "Show me on my gym board"} onChange={(v) => update({ board_opt_out: !v })} />
            </View>
          </Card>
          <Text style={s.tSub}>The app follows your phone’s light or dark setting.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  msg: { fontFamily: fonts.semibold, fontSize: 14, color: colors.success },
  err: { fontFamily: fonts.semibold, fontSize: 14, color: colors.error },
  tRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  tName: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  tSub: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
});
