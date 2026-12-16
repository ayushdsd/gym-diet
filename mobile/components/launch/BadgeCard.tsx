import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, isDark, palette } from "../../constants/theme";
import type { Badge } from "../../services/api";
import { Ic, IcName } from "./Ic";
import { Bar, Stripes } from "./Kit";

export type Rarity = "common" | "rare" | "legendary";
const ICONS: Record<string, IcName> = {
  first_meal: "check",
  consistent_logger: "edit",
  macro_master: "bolt",
  week_warrior: "flame",
  month_champion: "trophy",
  century_club: "star",
  level_10: "star",
  level_20: "sparkle",
  level_50: "trophy",
  photo_finish: "cam",
  say_it: "mic",
  protein_30: "flame",
  desi_protein: "leaf",
  iron_week: "dumbbell",
};

export function rarityOf(b: Badge): Rarity {
  return b.rarity || (b.tier === "gold" ? "legendary" : b.tier === "silver" ? "rare" : "common");
}

/** Height of every card in the Trophy room grid, so the rows line up whatever the text length. */
export const BADGE_CELL_HEIGHT = 256;

export function BadgeCard({ b, big, fixed }: { b: Badge; big?: boolean; fixed?: boolean }) {
  const r = rarityOf(b);
  const locked = !b.unlocked;
  const sc = big ? 1.6 : 1;
  let bg = colors.surface, fg = colors.text, sub = colors.textMuted, bd = colors.line, emb = isDark ? colors.surface3 : colors.background, embFg = colors.text, tier = colors.textMuted;
  if (locked) {
    bg = colors.surface2; emb = colors.surface3; bd = colors.textMuted;
  } else if (r === "legendary") {
    bg = palette.ink; fg = palette.chalk; sub = "#C9BAA9"; bd = palette.sun; emb = palette.sun; embFg = palette.ink; tier = palette.sun;
  } else if (r === "rare") {
    bg = palette.violet; fg = "#FFFFFF"; sub = "#E4DEFF"; emb = "#FFFFFF"; embFg = palette.violet; tier = "#FFFFFF";
  }
  const desc = b.unlocked && typeof b.owned_percent === "number" ? `${b.description}. ${b.owned_percent}% have it.` : b.description;
  return (
    <View
      accessible
      accessibilityLabel={`${b.name}, ${r}${locked ? ", locked" : ""}. ${desc}${b.progress ? `. ${b.progress.current} of ${b.progress.goal}` : ""}`}
      style={[s.badge, { backgroundColor: bg, borderColor: bd, borderStyle: locked ? "dashed" : "solid", borderRadius: 16 * sc }, fixed && s.fixed]}
    >
      {r === "legendary" && !locked ? <Stripes h={4} /> : null}
      <View style={[{ padding: 12 * sc, gap: 8 * sc }, fixed && { flex: 1 }]}>
        <View style={s.badgeTop}>
          <Text style={[s.tier, { color: tier, fontSize: 11 * sc, letterSpacing: 1.5 * sc }]}>{r.toUpperCase()}</Text>
          {locked ? <Ic name="lock" color={colors.textMuted} size={16} sw={2.4} /> : null}
        </View>
        <View style={[s.emb, { width: 56 * sc, height: 56 * sc, borderRadius: 18 * sc, backgroundColor: emb, opacity: locked ? 0.8 : 1 }]}>
          <Ic name={ICONS[b.key || ""] || "star"} color={embFg} size={28 * sc} sw={2.4} />
        </View>
        <View style={fixed ? { flex: 1 } : undefined}>
          <Text numberOfLines={fixed ? 2 : undefined} style={[s.bName, { color: fg, fontSize: 20 * sc, lineHeight: 24 * sc }]}>{b.name}</Text>
          <Text numberOfLines={fixed ? (locked && b.progress ? 2 : 3) : undefined} style={[s.bDesc, { color: sub, fontSize: 13 * sc, lineHeight: 18 * sc }]}>{desc}</Text>
          {locked && b.progress ? (
            <View style={{ marginTop: fixed ? "auto" : 8, paddingTop: fixed ? 8 : 0 }}>
              <Bar pct={(b.progress.current / b.progress.goal) * 100} color={colors.text} track={isDark ? colors.background : colors.surface3} h={8} />
              <Text style={s.prog}>
                {b.progress.current} / {b.progress.goal}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}


const s = StyleSheet.create({
  badge: { borderWidth: 2, borderBottomWidth: 6, borderBottomColor: colors.shadowEdge, overflow: "hidden" },
  fixed: { height: BADGE_CELL_HEIGHT },
  badgeTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tier: { fontFamily: fonts.bold },
  emb: { alignItems: "center", justifyContent: "center" },
  bName: { fontFamily: fonts.display, textTransform: "uppercase" },
  bDesc: { fontFamily: fonts.medium, marginTop: 4 },
  prog: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, marginTop: 6 },
});
