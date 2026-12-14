import { CalendarIcon, ChevronRightIcon } from "./icons/icons";
import { View, Text, StyleSheet } from "react-native";
import { MonthlyGoalData } from "../services/api";
import { colors, spacing, type, borderRadius } from "../constants/theme";
import { Card, Skeleton } from "./ui";

type Props = {
  data: MonthlyGoalData | null;
  loading?: boolean;
  onPress: () => void;
};

/** Dashboard card: this month's goal days as a strip of squares, plus the hit rate. */
export function MonthlyGoalPreview({ data, loading, onPress }: Props) {
  if (loading && !data) {
    return (
      <Card>
        <Skeleton width={140} height={14} />
        <Skeleton height={28} style={{ marginTop: spacing.md }} />
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${data.month}: goal hit on ${data.completed_count} of ${data.total_days} days, ${data.completion_rate} percent. Open monthly progress.`}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <CalendarIcon size={18} color={colors.textSecondary} />
          <Text style={styles.title}>{data.month}</Text>
        </View>
        <ChevronRightIcon size={20} color={colors.textTertiary} />
      </View>

      <View style={styles.statsRow}>
        <Text style={styles.big}>
          {data.completed_count}
          <Text style={styles.bigUnit}> / {data.total_days} days</Text>
        </Text>
        <Text style={styles.rate}>{data.completion_rate}% hit</Text>
      </View>

      <View style={styles.strip}>
        {data.days.map((d) => (
          <View
            key={d.date}
            style={[
              styles.cell,
              d.status === "completed" && { backgroundColor: colors.primary },
              d.status === "missed" && d.date !== todayKey && { backgroundColor: "rgba(255,107,107,0.35)" },
              d.date === todayKey && styles.today,
            ]}
          />
        ))}
      </View>
      <View style={styles.legend}>
        <Legend color={colors.primary} label="Goal hit" />
        <Legend color="rgba(255,107,107,0.35)" label="Missed" />
        <Legend color={colors.track} label="No log" />
      </View>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase" },
  statsRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: spacing.md },
  big: { ...type.title1, color: colors.textPrimary },
  bigUnit: { ...type.callout, color: colors.textTertiary },
  rate: { ...type.headline, color: colors.primary },
  strip: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: spacing.md },
  cell: { width: 14, height: 14, borderRadius: 4, backgroundColor: colors.track },
  today: { borderWidth: 1.5, borderColor: colors.textPrimary },
  legend: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { ...type.caption, color: colors.textTertiary },
});
