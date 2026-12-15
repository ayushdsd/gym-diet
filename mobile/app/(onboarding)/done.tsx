import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { useProfile } from "../../store/useProfile";
import { setRemindersEnabled } from "../../services/notificationService";
import { DEFAULT_MEAL_TIMES, reminderLine } from "../../utils/mealTimes";
import { Ic } from "../../components/launch/Ic";
import { Card, INK, Overline, Stamp } from "../../components/launch/Kit";
import { OnbShell } from "../../components/launch/OnbShell";

export default function Done() {
  const params = useLocalSearchParams<{ protein?: string; streak?: string }>();
  const profile = useProfile((s) => s.profile);
  const target = profile?.targets.protein ?? 0;
  const protein = parseInt(params.protein || "0", 10) || 0;
  const streak = parseInt(params.streak || "1", 10) || 1;
  const [busy, setBusy] = useState(false);

  const turnOn = async () => {
    setBusy(true);
    try {
      await setRemindersEnabled(true);
    } finally {
      setBusy(false);
      router.replace("/(tabs)");
    }
  };

  return (
    <OnbShell
      step={0}
      back={false}
      title="Day one, done"
      sub="Your first meal is in. Come back at your next meal to keep it going."
      cta="Turn on reminders"
      onCta={turnOn}
      loading={busy}
      cta2="Not now"
      onCta2={() => router.replace("/(tabs)")}
    >
      <View style={{ gap: 16 }}>
        <Stamp size={34} style={{ alignSelf: "flex-start" }} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={s.protein} accessible accessibilityLabel={`Protein ${protein} of ${target} grams`}>
            <Overline size={12} color={palette.sun}>
              Protein
            </Overline>
            <Text style={s.big}>
              {protein}
              <Text style={s.of}> / {target} G</Text>
            </Text>
          </View>
          <View style={s.streak} accessible accessibilityLabel={`Streak ${streak} day`}>
            <Overline size={12} color={INK}>
              Streak
            </Overline>
            <Text style={[s.big, { color: INK }]}>{streak}</Text>
          </View>
        </View>
        <Card pad={16}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View style={s.bell}>
              <Ic name="bell" color={colors.onViolet} size={24} sw={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.askTitle}>Nudge me at meal times?</Text>
              <Text style={s.askSub}>{reminderLine(profile?.meal_times || DEFAULT_MEAL_TIMES)}</Text>
            </View>
          </View>
        </Card>
      </View>
    </OnbShell>
  );
}

const s = StyleSheet.create({
  protein: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: colors.hero },
  streak: { width: 110, padding: 14, borderRadius: 16, backgroundColor: palette.sun, borderWidth: 2, borderColor: colors.line },
  big: { marginTop: 6, fontFamily: fonts.display, fontSize: 44, lineHeight: 50, color: colors.onHero },
  of: { fontSize: 22, color: colors.onHeroMuted },
  bell: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.violet, alignItems: "center", justifyContent: "center" },
  askTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, textTransform: "uppercase", color: colors.text },
  askSub: { marginTop: 6, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.textMuted },
});
