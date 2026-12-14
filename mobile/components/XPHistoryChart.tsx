import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable, LayoutChangeEvent } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import { XPHistoryDay } from "../store/useGamification";
import { colors, spacing, borderRadius, type, fonts } from "../constants/theme";
import { ChartIcon } from "./icons/icons";

type XPHistoryChartProps = {
  history: XPHistoryDay[];
};

const WINDOW = 14;

const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * XP earned per day over the last 14 days, as one-hue bars (one series: no legend).
 * Tap a bar to read its value; today is marked with a label, not colour alone.
 */
export const XPHistoryChart: React.FC<XPHistoryChartProps> = ({ history }) => {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const height = 160;
  const pad = { top: 12, right: 4, bottom: 24, left: 32 };

  // Always chart a fixed 14-day window ending today, so one active day
  // shows as one bar among empty days instead of a full-width block.
  const data = useMemo(() => {
    const byDay = new Map<string, number>();
    (history || []).forEach((d) => {
      const k = d.date.slice(0, 10);
      byDay.set(k, (byDay.get(k) || 0) + (d.total_xp || 0));
    });
    const days: { date: string; label: string; xp: number }[] = [];
    const now = new Date();
    for (let i = WINDOW - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const k = toKey(date);
      days.push({
        date: k,
        label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        xp: byDay.get(k) || 0,
      });
    }
    return days;
  }, [history]);

  const todayKey = toKey(new Date());
  const total = data.reduce((s, d) => s + d.xp, 0);
  const activeDays = data.filter((d) => d.xp > 0).length;
  const best = data.length ? Math.max(...data.map((d) => d.xp)) : 0;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  if (!data.length || total === 0) {
    return (
      <View style={styles.card}>
        <Header />
        <View style={styles.empty}>
          <ChartIcon size={24} color={colors.textTertiary} />
          <Text style={styles.emptyTitle}>No XP yet this month</Text>
          <Text style={styles.emptyText}>Log a meal to earn your first points. Your daily XP will chart here.</Text>
        </View>
      </View>
    );
  }

  const yMax = Math.max(50, Math.ceil(best / 50) * 50);
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(3, slot - 2); // 2px surface gap between bars
  const y = (v: number) => pad.top + plotH - (v / yMax) * plotH;
  const sel = selected !== null ? data[selected] : null;

  return (
    <View style={styles.card}>
      <Header />

      <View style={styles.readout} accessibilityLiveRegion="polite">
        {sel ? (
          <>
            <Text style={styles.readoutValue}>{sel.xp.toLocaleString("en-IN")} XP</Text>
            <Text style={styles.readoutLabel}>{sel.date === todayKey ? `Today, ${sel.label}` : sel.label}</Text>
          </>
        ) : (
          <>
            <Text style={styles.readoutValue}>{total.toLocaleString("en-IN")} XP</Text>
            <Text style={styles.readoutLabel}>in the last {WINDOW} days · tap a bar for a day</Text>
          </>
        )}
      </View>

      <View onLayout={onLayout} style={{ height }} accessible accessibilityLabel={`Daily XP chart. ${total} XP over ${data.length} days, best day ${best} XP.`}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {[0, yMax / 2, yMax].map((v) => (
              <React.Fragment key={v}>
                <Line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} stroke={colors.divider} strokeWidth={1} />
                <SvgText x={pad.left - 6} y={y(v) + 4} fontSize={10} fill={colors.textTertiary} textAnchor="end" fontFamily={fonts.medium}>
                  {v}
                </SvgText>
              </React.Fragment>
            ))}
            {data.map((d, i) => {
              const x = pad.left + i * slot + (slot - barW) / 2;
              const h = d.xp > 0 ? Math.max(4, (d.xp / yMax) * plotH) : 0;
              const isSel = selected === i;
              const isToday = d.date === todayKey;
              return (
                <React.Fragment key={d.date}>
                  {h > 0 && (
                    <Rect
                      x={x}
                      y={pad.top + plotH - h}
                      width={barW}
                      height={h}
                      rx={Math.min(4, barW / 2)}
                      fill={colors.primary}
                      opacity={selected === null || isSel ? 1 : 0.45}
                    />
                  )}
                  {isToday && (
                    <SvgText x={x + barW / 2} y={height - 6} fontSize={10} fill={colors.textPrimary} textAnchor="end" fontFamily={fonts.semibold}>
                      Today
                    </SvgText>
                  )}
                  {i === 0 && (
                    <SvgText x={x} y={height - 6} fontSize={10} fill={colors.textTertiary} textAnchor="start" fontFamily={fonts.medium}>
                      {d.label}
                    </SvgText>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
        )}
        {/* Hit targets wider than the bars */}
        <View style={[StyleSheet.absoluteFill, { flexDirection: "row", left: pad.left, right: pad.right }]}>
          {data.map((d, i) => (
            <Pressable
              key={d.date}
              style={{ flex: 1 }}
              onPress={() => setSelected(selected === i ? null : i)}
              accessibilityRole="button"
              accessibilityLabel={`${d.label}: ${d.xp} XP`}
            />
          ))}
        </View>
      </View>

      <View style={styles.statsRow}>
        <Stat label="Active days" value={String(activeDays)} />
        <Stat label="Daily avg" value={Math.round(total / Math.max(1, activeDays)).toLocaleString("en-IN")} />
        <Stat label="Best day" value={best.toLocaleString("en-IN")} />
      </View>
    </View>
  );
};

function Header() {
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        XP history
      </Text>
      <Text style={styles.subtitle}>Last 14 days</Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    padding: spacing.lg + 2,
  },
  header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  title: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase" },
  subtitle: { ...type.caption, color: colors.textTertiary },
  readout: { marginTop: spacing.md, marginBottom: spacing.md, minHeight: 50 },
  readoutValue: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  readoutLabel: { ...type.footnote, color: colors.textTertiary },
  statsRow: { flexDirection: "row", marginTop: spacing.lg, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.divider },
  stat: { flex: 1 },
  statValue: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  statLabel: { ...type.caption, color: colors.textTertiary },
  empty: { alignItems: "center", paddingVertical: spacing.xl, gap: 6 },
  emptyTitle: { ...type.headline, color: colors.textPrimary, marginTop: spacing.sm },
  emptyText: { ...type.subhead, color: colors.textSecondary, textAlign: "center", maxWidth: 280 },
});
