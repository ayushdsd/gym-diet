import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, fonts } from "../../constants/theme";
import { apiErrorCode, apiService, FoodStyle, GoalType, MealTimes } from "../../services/api";
import { getRemindersEnabled, refreshMealReminders, setRemindersEnabled } from "../../services/notificationService";
import { useProfile } from "../../store/useProfile";
import { DEFAULT_MEAL_TIMES } from "../../utils/mealTimes";
import { Ic, IcName } from "../../components/launch/Ic";
import { MemberAvatar } from "../../components/launch/MemberAvatar";
import { Dialog } from "../../components/launch/Dialog";
import { goBack } from "../../navigation/goBack";
import { signOut } from "../../services/signOut";
import { Btn, Card, IconBtn, Overline, ScreenHead, Stepper, Switch } from "../../components/launch/Kit";
import { FoodStyleRows, GoalTiles } from "../../components/launch/Choices";
import { MealTimesEditor } from "../../components/launch/MealTimesEditor";
import { Skeleton } from "../../components/ui";

function AccountRow({ icon, title, sub, onPress, tone = colors.text, testID }: { icon: IcName; title: string; sub?: string; onPress: () => void; tone?: string; testID?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={sub ? `${title}. ${sub}` : title} onPress={onPress} style={({ pressed }) => [s.accRow, pressed ? { opacity: 0.7 } : null]} testID={testID}>
      <Ic name={icon} color={tone} size={22} sw={2.4} />
      <View style={{ flex: 1 }}>
        <Text style={[s.tName, { color: tone }]}>{title}</Text>
        {sub ? <Text style={s.tSub}>{sub}</Text> : null}
      </View>
      <Ic name="chev" color={colors.textMuted} size={20} sw={2.4} />
    </Pressable>
  );
}

export default function Settings() {
  const router = useRouter();
  const { section, at } = useLocalSearchParams<{ section?: string; at?: string }>();
  const profile = useProfile((p) => p.profile);
  const scroll = useRef<ScrollView>(null);
  const [y, setY] = useState<Record<string, number>>({});
  const [confirmOut, setConfirmOut] = useState(false);
  const scrolledFor = useRef<string | null>(null);
  const [protein, setProtein] = useState(0);
  const [kcal, setKcal] = useState(0);
  const [times, setTimes] = useState<MealTimes>(DEFAULT_MEAL_TIMES);
  const [reminders, setReminders] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setProtein(profile.targets.protein);
    setKcal(profile.targets.calories);
    setTimes(profile.meal_times);
  }, [profile?.id, profile?.targets.protein, profile?.targets.calories]);
  useEffect(() => {
    getRemindersEnabled().then(setReminders).catch(() => {});
  }, []);
  useEffect(() => {
    // Once per opening, so coming back from a page further in keeps your place
    const visit = `${section}|${at}`;
    if (!section || scrolledFor.current === visit) return;
    if (section !== "top" && y[section] === undefined) return;
    scrolledFor.current = visit;
    setMsg(null);
    setErr(null);
    scroll.current?.scrollTo({ y: section === "top" ? 0 : y[section] - 8, animated: section !== "top" });
  }, [section, at, y[section || ""]]);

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
          <IconBtn name="back" label="Back" onPress={() => goBack("/(tabs)/you")} testID="settings-back" />
          <View style={{ flex: 1 }}>
            <ScreenHead over="You" title="Settings" />
          </View>
        </View>
        {msg ? <Text style={s.msg} accessibilityLiveRegion="polite">{msg}</Text> : null}
        {err ? <Text style={s.err}>{err}</Text> : null}

        <Card pad={12}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${profile.display_name}, ${profile.email}. Edit profile`} onPress={() => router.push("/(tabs)/edit-profile")} style={({ pressed }) => [s.me, pressed ? { opacity: 0.7 } : null]} testID="settings-profile">
            <MemberAvatar url={profile.avatar_url} initials={profile.initials} bg={colors.violet} fg={colors.onViolet} size={56} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.meName} numberOfLines={1}>
                {profile.display_name}
              </Text>
              <Text style={s.tSub} numberOfLines={1}>
                {profile.email}
              </Text>
              <Text style={s.meEdit}>Edit profile</Text>
            </View>
            <Ic name="chev" color={colors.textMuted} size={20} sw={2.4} />
          </Pressable>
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
                <Text style={s.tSub}>Members see your name, photo and points, never meals or weight.</Text>
              </View>
              <Switch value={!profile.board_opt_out} label={profile.gym?.is_solo ? "Show me on the Solo league board" : "Show me on my gym board"} onChange={(v) => update({ board_opt_out: !v })} />
            </View>
          </Card>
        </View>

        <View style={{ gap: 10 }}>
          <Overline>Account</Overline>
          <Card pad={6}>
            <AccountRow icon="key" title="Change password" onPress={() => router.push("/(tabs)/change-password")} testID="settings-password" />
            <AccountRow icon="logout" title="Log out" onPress={() => setConfirmOut(true)} testID="settings-logout" />
            <AccountRow icon="trash" title="Delete account" sub="Removes your data for good" tone={colors.error} onPress={() => router.push("/(tabs)/delete-account")} testID="settings-delete" />
          </Card>
          {Constants.expoConfig?.version ? <Text style={s.version}>Spotter {Constants.expoConfig.version}</Text> : null}
        </View>
      </ScrollView>
      <Dialog
        visible={confirmOut}
        title="Log out?"
        onClose={() => setConfirmOut(false)}
        primary="Log out"
        onPrimary={() => {
          setConfirmOut(false);
          signOut();
        }}
      >
        <Text style={s.tSub}>You’ll need your email and password to log back in. Your meals and streak stay saved.</Text>
      </Dialog>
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
  me: { flexDirection: "row", alignItems: "center", gap: 12 },
  meName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, textTransform: "uppercase", color: colors.text },
  meEdit: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.primaryText },
  accRow: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingHorizontal: 12, paddingVertical: 8 },
  version: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, textAlign: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
});
