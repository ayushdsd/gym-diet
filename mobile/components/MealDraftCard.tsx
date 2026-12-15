import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { colors, spacing, borderRadius, type, fonts } from "../constants/theme";
import type { MealDraft, MealItem, MealType } from "../services/api";
import { useFoods } from "../store/useFoods";
import { MEAL_TYPES, MEAL_TYPE_LABELS, guessMealType, quantityStep, sumItems, withQuantity } from "../utils/meals";
import { MealItemRow } from "./MealItemRow";
import { Chip } from "./Chip";
import { Button } from "./ui";
import { CheckIcon, EditIcon } from "./icons/icons";
import { haptics } from "../utils/haptics";

/**
 * What the AI understood from a message like "2 roti, dal, thoda chawal".
 * Nothing is saved until the user taps Log, so a wrong guess costs nothing.
 */
export function MealDraftCard({
  draft,
  onLog,
  onEdit,
  onDismiss,
  saving,
}: {
  draft: MealDraft;
  onLog: (items: MealItem[], mealType: MealType) => void;
  onEdit: (draft: MealDraft) => void;
  onDismiss: () => void;
  saving?: boolean;
}) {
  const byId = useFoods((s) => s.byId);
  const [items, setItems] = useState<MealItem[]>(draft.items);
  const [mealType, setMealType] = useState<MealType>(draft.meal_type || guessMealType());
  const totals = sumItems(items);

  const change = (index: number, direction: 1 | -1) => {
    haptics.selection();
    setItems((prev) => {
      const q = quantityStep(prev[index], direction);
      if (q <= 0) return prev.filter((_, i) => i !== index);
      return prev.map((it, i) => (i === index ? withQuantity(it, q, it.food_id ? byId[it.food_id] : undefined) : it));
    });
  };

  return (
    <Animated.View entering={FadeInDown.duration(260)} layout={LinearTransition.duration(200)} style={styles.card} testID="meal-draft-card">
      <Text style={styles.title}>Check and log</Text>
      <View style={styles.chips}>
        {MEAL_TYPES.map((t) => (
          <Chip key={t} label={MEAL_TYPE_LABELS[t]} selected={mealType === t} onPress={() => setMealType(t)} style={styles.chip} />
        ))}
      </View>
      {items.map((it, i) => (
        <MealItemRow key={`${it.name}-${i}`} item={it} onMinus={() => change(i, -1)} onPlus={() => change(i, 1)} compact testID={`draft-item-${i}`} />
      ))}
      {items.length === 0 ? <Text style={styles.empty}>Nothing left in this meal.</Text> : null}
      <View style={styles.totals}>
        <Text style={styles.totalMacros}>
          <Text style={{ color: colors.protein }}>P {totals.protein}</Text>
          {"  "}
          <Text style={{ color: colors.carbs }}>C {totals.carbs}</Text>
          {"  "}
          <Text style={{ color: colors.fats }}>F {totals.fats}</Text>
        </Text>
        <Text style={styles.kcal}>{totals.calories} KCAL</Text>
      </View>
      <View style={styles.actions}>
        <Button
          title="Change"
          variant="secondary"
          size="md"
          onPress={() => onEdit({ ...draft, items, meal_type: mealType })}
          icon={<EditIcon size={16} color={colors.textPrimary} />}
          style={{ flex: 1 }}
          testID="draft-edit"
        />
        <Button
          title="Log meal"
          size="md"
          loading={saving}
          loadingTitle="Saving"
          disabled={!items.length}
          onPress={() => onLog(items, mealType)}
          icon={<CheckIcon size={16} color={colors.onPrimary} strokeWidth={2.75} />}
          style={{ flex: 1.3 }}
          testID="draft-log"
        />
      </View>
      <Text style={styles.dismiss} onPress={onDismiss} accessibilityRole="button" suppressHighlighting>
        Not now
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.line,
    overflow: "hidden",
  },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, letterSpacing: 0.3, color: colors.textPrimary, textTransform: "uppercase" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.sm, marginBottom: spacing.xs },
  chip: { minHeight: 32, paddingHorizontal: spacing.md },
  empty: { ...type.subhead, color: colors.textTertiary, paddingVertical: spacing.sm },
  totals: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 2, borderTopColor: colors.line, paddingTop: spacing.sm, marginTop: spacing.xs },
  totalMacros: { ...type.footnote, fontFamily: fonts.bold, color: colors.textSecondary },
  kcal: { fontFamily: fonts.display, fontSize: 26, lineHeight: 34, color: colors.textPrimary, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  dismiss: { ...type.footnote, color: colors.textTertiary, textAlign: "center", marginTop: spacing.md, paddingVertical: 4 },
});
