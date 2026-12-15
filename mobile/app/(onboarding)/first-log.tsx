import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService, MealItem } from "../../services/api";
import { useFoods } from "../../store/useFoods";
import { useMeals } from "../../store/useMeals";
import { useGamification } from "../../store/useGamification";
import { useProfile } from "../../store/useProfile";
import { useUI, LogTab } from "../../store/useUI";
import { mealTypeNow } from "../../utils/mealTimes";
import { Chip } from "../../components/launch/Kit";
import { OnbShell } from "../../components/launch/OnbShell";
import { ConfirmCard } from "../../components/log/ConfirmCard";
import { aiError, useSaveMeal } from "../../components/log/useSaveMeal";

const EXAMPLE = "2 roti, dal, thoda chawal";

export default function FirstLog() {
  const [text, setText] = useState(EXAMPLE);
  const [items, setItems] = useState<MealItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { save, saving, error: saveErr } = useSaveMeal();
  const profile = useProfile((s) => s.profile);

  useEffect(() => {
    useFoods.getState().load();
  }, []);

  const later = (tab?: LogTab) => {
    router.replace("/(tabs)");
    if (tab) setTimeout(() => useUI.getState().openLog({ tab }), 300);
  };

  const check = async () => {
    const msg = text.trim();
    if (!msg) {
      setErr("Type what you ate, like “2 roti, dal”.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const d = await apiService.parseMeal(msg);
      setItems(d.items.map((i) => ({ ...i })));
    } catch (e) {
      setErr(aiError(e, "text"));
    } finally {
      setBusy(false);
    }
  };

  const log = async () => {
    if (!items?.length) {
      setErr("This meal has nothing in it yet. Add an item.");
      return;
    }
    const ok = await save({ items, source: "ai", mealType: mealTypeNow(profile?.meal_times), eatenAt: null });
    if (ok) {
      useUI.getState().showToast(null); // the Done screen celebrates instead
      const protein = Math.round(useMeals.getState().macroTotals.protein);
      const streak = Math.max(1, useGamification.getState().currentStreak);
      router.replace({ pathname: "/(onboarding)/done", params: { protein: String(protein), streak: String(streak) } } as any);
    }
  };

  const confirming = items !== null;
  return (
    <OnbShell
      step={0}
      back={false}
      title={confirming ? "Check your meal" : "Log your first meal"}
      sub={confirming ? "Fix anything that looks off, then log it." : "Type it like you'd text a friend. Hinglish works. Takes 10 seconds."}
      cta={confirming ? "Log it · +10 XP" : "Check and log"}
      onCta={confirming ? log : check}
      loading={busy || saving}
      cta2={confirming ? "Start over" : "I'll do it later"}
      onCta2={confirming ? () => setItems(null) : () => later()}
      error={err || saveErr}
    >
      {confirming ? (
        <ConfirmCard items={items} onChange={setItems} />
      ) : (
        <View style={{ gap: 14 }}>
          <View style={s.field}>
            <Text nativeID="first-meal-label" style={s.label}>
              Your last meal
            </Text>
            <TextInput
              testID="first-meal-input"
              accessibilityLabelledBy="first-meal-label"
              accessibilityLabel="Your last meal"
              value={text}
              onChangeText={setText}
              selectTextOnFocus
              multiline
              style={s.input}
              placeholder={EXAMPLE}
              placeholderTextColor={colors.textMuted}
              selectionColor={palette.orange}
              cursorColor={palette.orange}
              returnKeyType="done"
              blurOnSubmit
              onSubmitEditing={check}
            />
            <Text style={s.hint}>Pre-filled as an example. Type over it.</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Snap a photo" icon="cam" onPress={() => later("camera")} />
            <Chip label="Say it" icon="mic" onPress={() => later("voice")} />
          </View>
        </View>
      )}
    </OnbShell>
  );
}

const s = StyleSheet.create({
  field: {
    backgroundColor: colors.field,
    borderWidth: 2,
    borderColor: colors.text,
    borderBottomWidth: 6,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 18,
    padding: 16,
  },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.6, color: colors.textMuted, textTransform: "uppercase" },
  input: { marginTop: 10, fontFamily: fonts.medium, fontSize: 22, lineHeight: 30, color: colors.text, padding: 0, minHeight: 32, textAlignVertical: "top" },
  hint: { marginTop: 10, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
