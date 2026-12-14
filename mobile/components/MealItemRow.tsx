import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, type, borderRadius } from "../constants/theme";
import type { MealItem } from "../services/api";
import { quantityLabel } from "../utils/meals";
import { MinusIcon, PlusIcon, InfoIcon } from "./icons/icons";
import { IconButton } from "./ui";

/** One food in a meal, with − / + to change the amount. */
export function MealItemRow({
  item,
  onMinus,
  onPlus,
  compact,
  testID,
}: {
  item: MealItem;
  onMinus: () => void;
  onPlus: () => void;
  compact?: boolean;
  testID?: string;
}) {
  const shortName = item.name.split(" (")[0].split(" / ")[0].split(" with ")[0];
  return (
    <View style={[styles.row, compact && styles.compact]} testID={testID}>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {shortName}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {quantityLabel(item)} · {item.calories} kcal · <Text style={{ color: colors.protein }}>P {item.protein}</Text>
        </Text>
        {item.matched === false ? (
          <View style={styles.estimate}>
            <InfoIcon size={12} color={colors.warning} />
            <Text style={styles.estimateText}>AI estimate, not in our food list</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.stepper}>
        <IconButton size={36} accessibilityLabel={`Less ${shortName}`} onPress={onMinus} testID={testID ? `${testID}-minus` : undefined}>
          <MinusIcon size={16} color={colors.textPrimary} strokeWidth={2.5} />
        </IconButton>
        <Text style={styles.qty} accessibilityLabel={`${quantityLabel(item)}`}>
          {quantityLabel(item).split(" ")[0]}
        </Text>
        <IconButton size={36} accessibilityLabel={`More ${shortName}`} onPress={onPlus} testID={testID ? `${testID}-plus` : undefined}>
          <PlusIcon size={16} color={colors.textPrimary} strokeWidth={2.5} />
        </IconButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm + 2 },
  compact: { paddingVertical: spacing.xs + 2 },
  text: { flex: 1, minWidth: 0 },
  name: { ...type.headline, color: colors.textPrimary },
  meta: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
  estimate: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3, alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 1, borderRadius: borderRadius.xs, backgroundColor: colors.warningSoft },
  estimateText: { ...type.caption, color: colors.warning },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4 },
  qty: { ...type.headline, color: colors.textPrimary, minWidth: 34, textAlign: "center", fontVariant: ["tabular-nums"] },
});
