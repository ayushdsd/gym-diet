import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useOnboarding, proteinBounds, targetsFor } from "../../store/useOnboarding";
import { useProfile } from "../../store/useProfile";
import { Ic } from "../../components/launch/Ic";
import { Hero, Overline, Stepper, SunsetBar } from "../../components/launch/Kit";
import { Dialog } from "../../components/launch/Dialog";
import { OnbShell } from "../../components/launch/OnbShell";
import { SlamNumber } from "../../components/power/Power";
import { DAY_IDEAS, perKgLine } from "../../utils/proteinIdeas";

export default function Target() {
  const o = useOnboarding();
  const goal = o.goalType || "muscle_gain";
  const suggested = useMemo(() => targetsFor(o.gender, o.age, o.height, o.weight, goal), [o.gender, o.age, o.height, o.weight, goal]);
  const bounds = proteinBounds(o.weight);
  const protein = o.proteinTarget ?? suggested.protein;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(protein);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ideas = DAY_IDEAS[o.foodStyle || "default"];

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiService.completeOnboarding({
        gender: o.gender,
        age: o.age,
        height: o.height,
        weight: o.weight,
        goal_type: goal,
        food_style: o.foodStyle || undefined,
        meal_times: o.mealTimes,
        protein_target: o.proteinTarget,
      });
      if (o.trainsAtHome) await apiService.updateSettings({ board_opt_out: true }).catch(() => {});
      useAuth.getState().setOnboardingCompleted(true);
      await useProfile.getState().load();
      // The answers are saved: back must not walk into the questions again
      if (router.canDismiss()) router.dismissAll();
      router.replace("/(onboarding)/first-log");
    } catch {
      setError("Couldn't save your target. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const clamp = (v: number) => Math.max(bounds.min, Math.min(bounds.max, v));

  return (
    <OnbShell step={6} title="Your target" sub="Built from your goal, body and food style." cta="Looks good" onCta={submit} loading={busy} error={error}>
      <View style={{ gap: 16 }}>
        <Hero pad={18}>
          <View style={s.headRow}>
            <Overline color={palette.sun}>Your daily protein</Overline>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit your protein target"
              onPress={() => {
                setDraft(protein);
                setEditing(true);
              }}
              style={s.edit}
              testID="edit-protein"
            >
              <Ic name="edit" color={colors.onHero} size={16} sw={2.4} />
              <Text style={s.editText}>Edit</Text>
            </Pressable>
          </View>
          <View style={s.numRow} accessible accessibilityLabel={`${protein} grams of protein a day`}>
            <SlamNumber value={protein} style={s.big} testID="protein-target" />
            <Text style={s.g}>G</Text>
          </View>
          <SunsetBar h={8} style={{ marginTop: 8 }} />
          <Text style={s.heroLine}>{perKgLine(protein, o.weight, goal)}</Text>
        </Hero>
        <View style={{ gap: 8 }}>
          <Overline size={12}>A day that gets there</Overline>
          <View style={s.chips}>
            {ideas.map(([name, g]) => (
              <View key={name} style={s.chip}>
                <Text style={s.chipText}>{name}</Text>
                <Text style={s.chipG}>{g}G</Text>
              </View>
            ))}
          </View>
          <Text style={s.guide}>Calories guide: about {suggested.calories.toLocaleString("en-IN")} a day. A guide, not a limit.</Text>
        </View>
      </View>
      <Dialog
        visible={editing}
        title="Daily protein"
        onClose={() => setEditing(false)}
        primary="Save"
        onPrimary={() => {
          o.set({ proteinTarget: draft === suggested.protein ? null : draft });
          setEditing(false);
        }}
      >
        <Stepper value={`${draft} g`} what="protein" onMinus={() => setDraft(clamp(draft - 5))} onPlus={() => setDraft(clamp(draft + 5))} testID="protein-stepper" />
        <Text style={s.dlgNote}>
          Between {bounds.min} and {bounds.max} g for your weight. We suggest {suggested.protein} g.
        </Text>
      </Dialog>
    </OnbShell>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  edit: { height: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: colors.onHero, flexDirection: "row", alignItems: "center", gap: 6 },
  editText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onHero },
  numRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 },
  big: { fontFamily: fonts.display, fontSize: 112, lineHeight: 120, color: colors.onHero },
  g: { fontFamily: fonts.display, fontSize: 40, color: palette.sun },
  heroLine: { marginTop: 12, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.onHeroMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  chipG: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  guide: { marginTop: 4, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.textMuted },
  dlgNote: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
