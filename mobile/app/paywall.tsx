/**
 * Plans screen. Payments aren't live yet: "Start free week" explains that Pro
 * is coming soon and AI logging stays free until then (PAYWALL_ENABLED=false on the server).
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { colors, fonts, palette } from "../constants/theme";
import { Btn, Card, IconBtn, INK, LinkBtn } from "../components/launch/Kit";
import { Ic } from "../components/launch/Ic";
import { haptics } from "../utils/haptics";

type Cell = true | false | string;
const ROWS: [string, Cell, Cell][] = [
  ["Search + manual logging", true, true],
  ["Streaks, badges, gym board", true, true],
  ["AI photo + voice logging", "3 a week", "Unlimited"],
  ["AI coach + weekly recap", false, true],
];

const PLANS = {
  annual: { name: "ANNUAL", price: "₹999", per: "per year", note: "₹83 a month", badge: "SAVE 44%" },
  monthly: { name: "MONTHLY", price: "₹149", per: "per month", note: "Cancel anytime", badge: "" },
} as const;
type PlanKey = keyof typeof PLANS;

function CellView({ v }: { v: Cell }) {
  if (v === true) return <Ic name="check" color={colors.text} size={20} sw={3} />;
  if (v) return <Text style={s.cellText}>{v}</Text>;
  return <Text style={s.dash}>–</Text>;
}

function fmt(d: Date) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

export default function Paywall() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [plan, setPlan] = useState<PlanKey>("annual");
  const [soon, setSoon] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  const remind = new Date(Date.now() + 5 * 864e5);
  const charge = new Date(Date.now() + 7 * 864e5);
  const p = PLANS[plan];

  return (
    <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={s.wrap}>
        <View style={s.top}>
          <IconBtn name="close" label="Close" onPress={close} border={false} />
          {from === "ai" ? (
            <View style={s.chip}>
              <Ic name="sparkle" color={INK} size={16} sw={2.4} />
              <Text style={s.chipText}>3 AI logs done</Text>
            </View>
          ) : null}
        </View>
        <View>
          <Text accessibilityRole="header" style={s.title}>
            Go Pro
          </Text>
          <Text style={s.sub}>Log by photo and voice as often as you eat. Your streak, board and badges stay free.</Text>
        </View>
        <Card pad={12}>
          <View style={s.thead}>
            <View style={{ flex: 1 }} />
            <Text style={[s.colHead, { width: 62 }]}>FREE</Text>
            <Text style={[s.proHead, { width: 70 }]}>PRO</Text>
          </View>
          {ROWS.map(([n, f, pro]) => (
            <View key={n} style={s.tr} accessible accessibilityLabel={`${n}: free ${f === true ? "yes" : f || "no"}, pro ${pro === true ? "yes" : pro}`}>
              <Text style={s.rowName}>{n}</Text>
              <View style={[s.cell, { width: 62 }]}>
                <CellView v={f} />
              </View>
              <View style={[s.cell, s.proCell]}>
                <CellView v={pro} />
              </View>
            </View>
          ))}
        </Card>
        <View style={{ flex: 1, minHeight: 6 }} />
        <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }} accessibilityRole="radiogroup">
          {(Object.keys(PLANS) as PlanKey[]).map((k) => {
            const pl = PLANS[k];
            const sel = k === plan;
            return (
              <Pressable
                key={k}
                testID={`plan-${k}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: sel }}
                accessibilityLabel={`${pl.name.toLowerCase()} plan, ${pl.price} ${pl.per}. ${pl.note}`}
                onPress={() => {
                  haptics.selection?.();
                  setPlan(k);
                }}
                style={[s.plan, { paddingTop: pl.badge ? 22 : 14, backgroundColor: sel ? colors.hero : colors.surface, borderColor: sel ? colors.text : colors.line, borderWidth: sel ? 3 : 2 }]}
              >
                {pl.badge ? (
                  <View style={s.save}>
                    <Text style={s.saveText}>{pl.badge}</Text>
                  </View>
                ) : null}
                <Text style={[s.planName, { color: sel ? palette.sun : colors.textMuted }]}>{pl.name}</Text>
                <Text style={[s.price, { color: sel ? colors.onHero : colors.text }]}>{pl.price}</Text>
                <Text style={[s.per, { color: sel ? colors.onHeroMuted : colors.textMuted }]}>{pl.per}</Text>
                <Text style={[s.planNote, { color: sel ? colors.onHero : colors.text }]}>{pl.note}</Text>
              </Pressable>
            );
          })}
        </View>
        {soon ? (
          <View style={s.soon} testID="pro-soon" accessibilityLiveRegion="polite">
            <Ic name="sparkle" color={INK} size={20} sw={2.4} />
            <Text style={s.soonText}>Pro is coming soon. Until then, AI photo and voice logging stay free and unlimited.</Text>
          </View>
        ) : (
          <Text style={s.terms}>
            Free for 7 days. We'll remind you on {fmt(remind)}. On {fmt(charge)} you pay {p.price} for a {plan === "annual" ? "year" : "month"} unless you cancel in Google Play before then.
          </Text>
        )}
        <View style={{ gap: 2 }}>
          <Btn
            title={soon ? "Keep logging" : "Start free week"}
            onPress={() => {
              if (soon) close();
              else {
                haptics.success();
                setSoon(true);
              }
            }}
            testID="paywall-start"
          />
          <LinkBtn title="Stay on Free" onPress={close} testID="paywall-free" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wrap: { flexGrow: 1, paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 48 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: palette.sun, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontFamily: fonts.bold, fontSize: 14, color: INK },
  title: { fontFamily: fonts.display, fontSize: 54, lineHeight: 56, textTransform: "uppercase", color: colors.text },
  sub: { marginTop: 8, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.textMuted },
  thead: { flexDirection: "row", alignItems: "center", paddingBottom: 6 },
  colHead: { textAlign: "center", fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.2, color: colors.textMuted },
  proHead: { textAlign: "center", fontFamily: fonts.display, fontSize: 16, color: colors.primaryText },
  tr: { flexDirection: "row", alignItems: "stretch", minHeight: 42, borderTopWidth: 1, borderTopColor: colors.divider },
  rowName: { flex: 1, alignSelf: "center", paddingRight: 6, paddingVertical: 8, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.text },
  cell: { alignItems: "center", justifyContent: "center" },
  proCell: { width: 70, backgroundColor: colors.surface2 },
  cellText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 16, textAlign: "center", color: colors.text },
  dash: { fontFamily: fonts.bold, fontSize: 16, color: colors.textMuted },
  plan: { flex: 1, paddingHorizontal: 12, paddingBottom: 12, borderRadius: 18, borderBottomWidth: 6, borderBottomColor: colors.shadowEdge },
  save: { position: "absolute", top: -13, left: 10, height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: palette.sun, borderWidth: 2, borderColor: INK, justifyContent: "center" },
  saveText: { fontFamily: fonts.bold, fontSize: 12, color: INK },
  planName: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.5 },
  price: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, marginTop: 8 },
  per: { fontFamily: fonts.semibold, fontSize: 14 },
  planNote: { fontFamily: fonts.semibold, fontSize: 14, marginTop: 6 },
  terms: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
  soon: { flexDirection: "row", gap: 10, alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: palette.sun, borderWidth: 2, borderColor: INK },
  soonText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: INK },
});
