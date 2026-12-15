import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors, fonts } from "../../constants/theme";
import { useOnboarding } from "../../store/useOnboarding";
import { Ic } from "../../components/launch/Ic";
import { MealTimesEditor } from "../../components/launch/MealTimesEditor";
import { OnbShell } from "../../components/launch/OnbShell";

export default function Times() {
  const times = useOnboarding((s) => s.mealTimes);
  return (
    <OnbShell step={5} title="When do you eat?" sub="One friendly nudge at each meal you pick. Nothing else." onCta={() => router.push("/(onboarding)/target")}>
      <View style={{ gap: 10 }}>
        <MealTimesEditor value={times} onChange={(t) => useOnboarding.getState().set({ mealTimes: t })} />
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 2 }}>
          <Ic name="bell" color={colors.text} size={18} sw={2.4} />
          <Text style={s.note}>Quiet hours 10 PM to 7 AM. Skip any reminder.</Text>
        </View>
      </View>
    </OnbShell>
  );
}

const s = StyleSheet.create({ note: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text } });
