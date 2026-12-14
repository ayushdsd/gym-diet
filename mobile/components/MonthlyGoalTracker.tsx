import { View, Text, StyleSheet } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { CheckIcon, XIcon } from "./icons/icons";
import { colors, spacing, borderRadius, type, fonts } from "../constants/theme";
import { Skeleton } from "./ui";

type DayStatus = "completed" | "missed" | "no_data" | "future";

type DayData = {
  date: string;
  status: DayStatus;
  totals: { protein: number; carbs: number; fats: number; calories: number } | null;
};

type MonthlyGoalData = {
  month: string;
  days: DayData[];
  completed_count: number;
  total_days: number;
  completion_rate: number;
};

type Props = {
  data: MonthlyGoalData | null;
  loading?: boolean;
};

// "YYYY-MM-DD" -> parts, without timezone shifts from new Date("YYYY-MM-DD")
function parseDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { dayOfMonth: d, dayOfWeek: new Date(y, m - 1, d).getDay() };
}

const MISSED_BG = "rgba(255,107,107,0.16)";

/** Month calendar: each day is a tile. Goal hit = saffron + check, missed = red + cross, today = outlined. */
export function MonthlyGoalTracker({ data, loading }: Props) {
  const days = data?.days ?? [];
  const todayIso = days.length ? days[days.length - 1].date : null;

  if (loading && !data) {
    return (
      <View style={styles.container}>
        <Skeleton width={160} height={18} />
        <Skeleton height={240} radius={14} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.container}>
      <View style={styles.statsRow}>
        <View>
          <Text style={styles.big}>
            {data.completed_count}
            <Text style={styles.bigUnit}> / {data.total_days} days</Text>
          </Text>
          <Text style={styles.statLabel}>Targets hit in {data.month}</Text>
        </View>
        <View style={styles.rateBox}>
          <Text style={styles.rate}>{data.completion_rate}%</Text>
          <Text style={styles.statLabel}>Hit rate</Text>
        </View>
      </View>

      <View style={styles.weekRow}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={styles.weekLabel}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((day, index) => {
          const { dayOfWeek, dayOfMonth } = parseDay(day.date);
          // Today isn't over yet: show it as in progress rather than missed
          const isToday = day.date === todayIso && day.status !== "completed";
          const done = day.status === "completed";
          const missed = day.status === "missed" && !isToday;
          const label = `${dayOfMonth}: ${done ? "targets hit" : missed ? "missed" : isToday ? "today, in progress" : "nothing logged"}`;
          return (
            <View
              key={day.date}
              style={[styles.cellWrap, index === 0 && { marginLeft: `${(dayOfWeek * 100) / 7}%` }]}
              accessible
              accessibilityLabel={label}
            >
              <View
                style={[
                  styles.cell,
                  done && { backgroundColor: colors.primary },
                  missed && { backgroundColor: MISSED_BG },
                  isToday && styles.today,
                ]}
              >
                <Text style={[styles.dayNum, done && { color: colors.onPrimary }, missed && { color: colors.error }]}>{dayOfMonth}</Text>
                {done ? (
                  <CheckIcon size={10} color={colors.onPrimary} strokeWidth={3.5} />
                ) : missed ? (
                  <XIcon size={10} color={colors.error} strokeWidth={3} />
                ) : (
                  <View style={{ height: 10 }} />
                )}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        <Legend swatch={<View style={[styles.sw, { backgroundColor: colors.primary }]} />} label="Hit" />
        <Legend swatch={<View style={[styles.sw, { backgroundColor: MISSED_BG }]} />} label="Missed" />
        <Legend swatch={<View style={[styles.sw, { backgroundColor: colors.surfaceRaised }]} />} label="No log" />
        <Legend swatch={<View style={[styles.sw, { borderWidth: 1.5, borderColor: colors.textPrimary }]} />} label="Today" />
      </View>
    </Animated.View>
  );
}

function Legend({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <View style={styles.legendItem}>
      {swatch}
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg + 2,
  },
  statsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: spacing.xl },
  big: { ...type.display, color: colors.textPrimary },
  bigUnit: { ...type.callout, color: colors.textTertiary },
  statLabel: { ...type.footnote, color: colors.textTertiary },
  rateBox: { alignItems: "flex-end" },
  rate: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, color: colors.primary },
  weekRow: { flexDirection: "row", marginBottom: spacing.sm },
  weekLabel: { width: `${100 / 7}%`, textAlign: "center", ...type.caption, color: colors.textTertiary },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cellWrap: { width: `${100 / 7}%`, padding: 3 },
  cell: {
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  today: { borderWidth: 1.5, borderColor: colors.textPrimary, backgroundColor: "transparent" },
  dayNum: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary, fontVariant: ["tabular-nums"] },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, marginTop: spacing.lg },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  sw: { width: 12, height: 12, borderRadius: 4 },
  legendText: { ...type.caption, color: colors.textSecondary },
});
