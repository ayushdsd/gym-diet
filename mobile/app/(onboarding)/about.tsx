import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors, fonts } from "../../constants/theme";
import { useOnboarding } from "../../store/useOnboarding";
import { Ic } from "../../components/launch/Ic";
import { Chip, IconBtn, Overline } from "../../components/launch/Kit";
import { OnbShell } from "../../components/launch/OnbShell";

function Stat({ label, value, unit, onMinus, onPlus }: { label: string; value: string; unit: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={s.stat}>
      <View style={{ flex: 1 }} accessible accessibilityLabel={`${label}: ${value} ${unit}`}>
        <Overline size={12}>{label}</Overline>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 6 }}>
          <Text style={s.val}>{value}</Text>
          <Text style={s.unit}>{unit}</Text>
        </View>
      </View>
      <IconBtn name="minus" label={`Less ${label.toLowerCase()}`} onPress={onMinus} />
      <IconBtn name="plus" label={`More ${label.toLowerCase()}`} onPress={onPlus} />
    </View>
  );
}

export default function About() {
  const o = useOnboarding();
  const imp = o.units === "imperial";
  const ft = Math.floor(o.height / 30.48);
  const inch = Math.round((o.height - ft * 30.48) / 2.54);
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  return (
    <OnbShell step={3} title="About you" sub={`Rough numbers are fine. You can switch to ${imp ? "cm and kg" : "feet and lbs"}.`} onCta={() => router.push("/(onboarding)/food")}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }} accessibilityRole="radiogroup" accessibilityLabel="Body type for the calorie maths">
          <Chip label="Male" selected={o.gender === "male"} onPress={() => o.set({ gender: "male" })} />
          <Chip label="Female" selected={o.gender === "female"} onPress={() => o.set({ gender: "female" })} />
          <Chip label={imp ? "Use cm, kg" : "Use ft, lbs"} icon="repeat" onPress={() => o.set({ units: imp ? "metric" : "imperial" })} style={{ marginLeft: "auto" }} />
        </View>
        <Stat label="Age" value={`${o.age}`} unit="YRS" onMinus={() => o.set({ age: clamp(o.age - 1, 13, 100) })} onPlus={() => o.set({ age: clamp(o.age + 1, 13, 100) })} />
        <Stat
          label="Height"
          value={imp ? `${ft}'${inch}"` : `${o.height}`}
          unit={imp ? "FT" : "CM"}
          onMinus={() => o.set({ height: clamp(o.height - (imp ? 3 : 1), 120, 230) })}
          onPlus={() => o.set({ height: clamp(o.height + (imp ? 3 : 1), 120, 230) })}
        />
        <Stat
          label="Weight"
          value={imp ? `${Math.round(o.weight * 2.2046)}` : `${o.weight}`}
          unit={imp ? "LBS" : "KG"}
          onMinus={() => o.set({ weight: clamp(o.weight - 1, 30, 250), proteinTarget: null })}
          onPlus={() => o.set({ weight: clamp(o.weight + 1, 30, 250), proteinTarget: null })}
        />
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 4, paddingHorizontal: 2 }}>
          <Ic name="lock" color={colors.text} size={18} sw={2.4} />
          <Text style={s.note}>Private. Only used to set your protein.</Text>
        </View>
      </View>
    </OnbShell>
  );
}

const s = StyleSheet.create({
  stat: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.line, borderBottomColor: colors.shadowEdge, backgroundColor: colors.surface },
  val: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.text },
  unit: { fontFamily: fonts.bold, fontSize: 15, color: colors.textMuted },
  note: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});
