import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TextInput, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeIn, LinearTransition } from "react-native-reanimated";
import { useState, useRef, useEffect, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useGamification } from "../../store/useGamification";
import { apiService, apiErrorCode, FavoriteMeal, Meal, MealDraft, MealItem, MealType, RecentMealsResponse } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useMeals } from "../../store/useMeals";
import { useFoods } from "../../store/useFoods";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { haptics } from "../../utils/haptics";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Button, InlineBanner, ScreenHeader, StickyFooter, TextField } from "../../components/ui";
import { CheckIcon, SearchIcon, PlusIcon, StarIcon, ClockIcon, EditIcon } from "../../components/icons/icons";
import { Chip } from "../../components/Chip";
import { MealItemRow } from "../../components/MealItemRow";
import { applyMealSaved } from "../../utils/mealSaved";
import {
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  When,
  eatenAtFor,
  guessMealType,
  itemFromFood,
  itemsPayload,
  quantityStep,
  searchFoods,
  sumItems,
  withQuantity,
} from "../../utils/meals";

type MacroKey = "protein" | "carbs" | "fats";

/** One macro input: coloured label, big number, "g" unit. */
function MacroInput({
  label,
  color,
  value,
  onChange,
  error,
  inputRef,
  onSubmit,
  kcalPerGram,
}: {
  label: string;
  color: string;
  value: string;
  onChange: (v: string) => void;
  error?: boolean;
  inputRef?: React.RefObject<TextInput | null>;
  onSubmit?: () => void;
  kcalPerGram: number;
}) {
  const [focused, setFocused] = useState(false);
  const n = parseInt(value || "0", 10) || 0;
  return (
    <View style={[styles.macroBox, focused && { borderColor: color }, error && { borderColor: colors.error }]}>
      <View style={styles.macroLabelRow}>
        <View style={[styles.macroDot, { backgroundColor: color }]} />
        <Text style={styles.macroLabel}>{label}</Text>
      </View>
      <View style={styles.macroInputRow}>
        <TextInput
          ref={inputRef as any}
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={colors.borderStrong}
          style={styles.macroInput}
          maxLength={4}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={color}
          accessibilityLabel={`${label} in grams`}
          returnKeyType={onSubmit ? "next" : "done"}
          onSubmitEditing={onSubmit}
        />
        <Text style={styles.macroUnit}>g</Text>
      </View>
      <Text style={styles.macroKcal}>{n * kcalPerGram} kcal</Text>
    </View>
  );
}

/** A tappable saved meal (recent or favourite). */
function QuickMeal({
  title,
  subtitle,
  onPress,
  onLongPress,
  icon,
  testID,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
  onLongPress?: () => void;
  icon?: React.ReactNode;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        haptics.light();
        onPress();
      }}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityHint={onLongPress ? "Long press to remove" : undefined}
      style={({ pressed }) => [styles.quick, pressed && { opacity: 0.85 }]}
    >
      {icon ? <View style={styles.quickIcon}>{icon}</View> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.quickTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.quickSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <PlusIcon size={18} color={colors.primaryText} strokeWidth={2.5} />
    </Pressable>
  );
}

function mealSubtitle(m: { calories: number; protein: number }) {
  return `${m.calories} kcal · P ${m.protein}g`;
}

type LogMealParams = { mealId?: string; draft?: string; manual?: string };

/** Link to this screen. Always pass every param so old ones don't stick (it's a tab screen). */
export function logMealHref(params: LogMealParams = {}) {
  return { pathname: "/(tabs)/log-meal" as const, params: { mealId: "", draft: "", manual: "", ...params } };
}

/**
 * Tab screens stay mounted, so the form is only rendered while the screen is
 * focused, and re-created when it's opened for a different meal or draft.
 */
export default function LogMealScreen() {
  const focused = useIsFocused();
  const params = useLocalSearchParams<LogMealParams>();
  if (!focused) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  return <LogMeal key={`${params.mealId || ""}|${params.draft || ""}|${params.manual || ""}`} />;
}

function LogMeal() {
  const router = useRouter();
  const params = useLocalSearchParams<LogMealParams>();
  const token = useAuth((s) => s.token);
  const todayMeals = useMeals((s) => s.todayMeals);
  const { foods, byId, load: loadFoods } = useFoods();

  const editingMeal: Meal | undefined = useMemo(
    () => (params.mealId ? todayMeals.find((m) => String(m.id) === String(params.mealId)) : undefined),
    // only on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.mealId]
  );
  const isEdit = !!editingMeal;

  const [mealType, setMealType] = useState<MealType>(editingMeal?.meal_type || guessMealType());
  const [when, setWhen] = useState<When>("now");
  const [items, setItems] = useState<MealItem[]>([]);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState(params.manual === "1");
  const [description, setDescription] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [saveFavorite, setSaveFavorite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [missing, setMissing] = useState<Partial<Record<MacroKey, boolean>>>({});
  const [recent, setRecent] = useState<RecentMealsResponse | null>(null);
  const [favorites, setFavorites] = useState<FavoriteMeal[]>([]);
  const successModal = useCustomModal();
  const confirmModal = useCustomModal();
  const carbsRef = useRef<TextInput>(null);
  const fatsRef = useRef<TextInput>(null);

  // Load the food list, recent meals and favourites
  useEffect(() => {
    if (!token) return;
    apiService.setToken(token);
    loadFoods();
    if (!isEdit) {
      apiService.getRecentMeals().then(setRecent).catch(() => {});
      apiService.getFavorites().then((r) => setFavorites(r.favorites)).catch(() => {});
    }
  }, [token]);

  // Prefill: editing a meal, or an AI draft opened for changes
  useEffect(() => {
    if (editingMeal) {
      loadInto(editingMeal);
      return;
    }
    if (params.draft) {
      try {
        const draft = JSON.parse(String(params.draft)) as MealDraft;
        setItems(draft.items || []);
        if (draft.meal_type) setMealType(draft.meal_type);
      } catch {
        // ignore a bad draft
      }
    }
  }, []);

  function loadInto(m: { items?: MealItem[] | null; description?: string | null; name?: string; protein: number; carbs: number; fats: number; meal_type?: MealType | null }) {
    if (m.items && m.items.length) {
      setItems(m.items.map((i) => ({ ...i })));
      setManual(false);
    } else {
      setItems([]);
      setManual(true);
      setDescription(m.description || m.name || "");
      setProtein(String(m.protein));
      setCarbs(String(m.carbs));
      setFats(String(m.fats));
    }
    setFormError(null);
  }

  const results = useMemo(() => searchFoods(foods, query), [foods, query]);

  const totals = manual
    ? (() => {
        const p = parseInt(protein || "0", 10) || 0;
        const c = parseInt(carbs || "0", 10) || 0;
        const f = parseInt(fats || "0", 10) || 0;
        return { protein: p, carbs: c, fats: f, calories: p * 4 + c * 4 + f * 9 };
      })()
    : sumItems(items);

  const addFood = (foodId: string) => {
    const food = byId[foodId];
    if (!food) return;
    haptics.light();
    setItems((prev) => {
      const existing = prev.find((i) => i.food_id === foodId);
      if (existing) return prev.map((i) => (i.food_id === foodId ? withQuantity(i, i.quantity + 1, food) : i));
      return [...prev, itemFromFood(food, 1)];
    });
    setQuery("");
    setFormError(null);
  };

  const changeQty = (index: number, direction: 1 | -1) => {
    haptics.selection();
    setItems((prev) => {
      const item = prev[index];
      const q = quantityStep(item, direction);
      if (q <= 0) return prev.filter((_, i) => i !== index);
      return prev.map((it, i) => (i === index ? withQuantity(it, q, it.food_id ? byId[it.food_id] : undefined) : it));
    });
  };

  // One tap on a recent meal or favourite logs it straight away
  const quickLog = async (kind: "recent" | "favorite", id: number, label: string) => {
    if (loading) return;
    setLoading(true);
    setFormError(null);
    haptics.medium();
    try {
      const body = { meal_type: mealType, eaten_at: eatenAtFor(when, mealType) };
      const res = kind === "recent" ? await apiService.repeatMeal(id, body) : await apiService.logFavorite(id, body);
      const msg = await applyMealSaved(res);
      haptics.success();
      showDone(`${label} logged`, msg, { xp: res.gamification?.xp_awarded });
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const removeFavorite = (fav: FavoriteMeal) => {
    confirmModal.showModal({
      title: "Remove favourite?",
      message: `"${fav.name}" will be removed from your favourites. Meals you already logged stay.`,
      confirmText: "Remove",
      type: "destructive",
      onConfirm: async () => {
        try {
          await apiService.deleteFavorite(fav.id);
          setFavorites((f) => f.filter((x) => x.id !== fav.id));
        } catch {
          setFormError("Couldn't remove that favourite. Try again.");
        }
      },
    });
  };

  const showDone = (title: string, message: string, celebrate?: { xp?: number }) => {
    successModal.showModal({
      title,
      message,
      celebrate,
      confirmText: "Done",
      cancelText: "",
      type: "default",
      onConfirm: () => (router.canGoBack() ? router.back() : router.replace("/(tabs)")),
    });
  };

  const showError = (error: unknown) => {
    haptics.error();
    const code = apiErrorCode(error);
    const msg = error instanceof Error ? error.message : "";
    setFormError(
      code === "empty_meal"
        ? "This meal has no calories. Add a food or enter some macros."
        : code === "eaten_at_too_old"
          ? "You can only log meals for today or yesterday."
          : /network|fetch/i.test(msg)
            ? "Couldn't reach the server. Check your connection and try again."
            : "Couldn't save this meal. Please try again."
    );
  };

  const handleSubmit = async () => {
    setFormError(null);
    let payload: Parameters<typeof apiService.logMeal>[0];

    if (manual) {
      const miss = { protein: !protein, carbs: !carbs, fats: !fats };
      setMissing(miss);
      if (miss.protein || miss.carbs || miss.fats) {
        setFormError("Fill in protein, carbs and fats. Use 0 if a meal has none.");
        haptics.error();
        return;
      }
      const p = parseInt(protein, 10);
      const c = parseInt(carbs, 10);
      const f = parseInt(fats, 10);
      if ([p, c, f].some((n) => isNaN(n) || n < 0 || n > 1000)) {
        setFormError("Those numbers look off (0 to 1000 g each). Check them and try again.");
        haptics.error();
        return;
      }
      payload = { protein: p, carbs: c, fats: f, description: description.trim() || null, source: "manual" };
      if (isEdit) payload.items = [];
    } else {
      if (!items.length) {
        setFormError("Search and add what you ate, or tap a recent meal.");
        haptics.error();
        return;
      }
      payload = { items: itemsPayload(items), source: params.draft ? "ai" : "food" };
    }
    if (totals.calories <= 0) {
      setFormError("This meal has no calories. Add a food or enter some macros.");
      haptics.error();
      return;
    }

    setLoading(true);
    haptics.medium();
    try {
      if (!token) throw new Error("No authentication token found");
      apiService.setToken(token);

      if (isEdit && editingMeal) {
        const { source, ...changes } = payload;
        const res = await apiService.editMeal(editingMeal.id, {
          ...changes,
          meal_type: mealType,
          ...(when === "yesterday" ? { eaten_at: eatenAtFor(when, mealType) } : {}),
        });
        useMeals.getState().updateMeal(res.meal);
        await useMeals.getState().refreshToday();
        if (res.xp_change !== 0) useGamification.getState().fetchGamificationData().catch(() => {});
        haptics.success();
        showDone(
          "Meal updated",
          res.xp_change > 0 ? `+${res.xp_change} XP for hitting a goal.` : res.xp_change < 0 ? `${res.xp_change} XP, since the day's goal no longer counts.` : "Your totals are updated."
        );
        return;
      }

      const res = await apiService.logMeal({ ...payload, meal_type: mealType, eaten_at: eatenAtFor(when, mealType) });
      if (saveFavorite) {
        apiService.addFavorite({ meal_id: res.meal.id }).catch(() => {});
      }
      const msg = await applyMealSaved(res);
      haptics.success();
      showDone("Meal logged", msg, { xp: res.gamification?.xp_awarded });
    } catch (error) {
      console.error("Meal logging error:", error);
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const yesterdaySame = recent?.yesterday?.[mealType];
  const showQuick = !isEdit && !query && items.length === 0 && !manual;
  const recentList = (recent?.recent || []).filter((m) => m.id !== yesterdaySame?.id).slice(0, 5);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScreenHeader title={isEdit ? "Edit meal" : "Log a meal"} subtitle={isEdit ? "Changes keep the XP you earned" : "Search, tap, done"} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Meal type and day */}
          <Animated.View entering={FadeInDown.duration(280)}>
            <View style={styles.chipRow}>
              {MEAL_TYPES.map((t) => (
                <Chip key={t} label={MEAL_TYPE_LABELS[t]} selected={mealType === t} onPress={() => setMealType(t)} testID={`meal-type-${t}`} />
              ))}
            </View>
            <View style={[styles.chipRow, { marginTop: spacing.sm }]}>
              <Chip label="Today" selected={when === "now"} onPress={() => setWhen("now")} testID="when-today" />
              <Chip label="Yesterday" selected={when === "yesterday"} onPress={() => setWhen("yesterday")} testID="when-yesterday" />
            </View>
            {when === "yesterday" ? (
              <Text style={styles.whenNote}>Logged for yesterday's {MEAL_TYPE_LABELS[mealType].toLowerCase()}. It counts towards yesterday's streak.</Text>
            ) : null}
          </Animated.View>

          {!manual ? (
            <>
              {/* Search */}
              <Animated.View entering={FadeInDown.delay(40).duration(280)} style={{ marginTop: spacing.lg }}>
                <TextField
                  label="What did you eat?"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="roti, dal, paneer, eggs, whey…"
                  icon={<SearchIcon size={18} color={colors.textTertiary} />}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  maxLength={60}
                  testID="food-search"
                />
              </Animated.View>

              {query ? (
                <Animated.View entering={FadeIn.duration(150)} style={styles.results}>
                  {results.length === 0 ? (
                    <Text style={styles.emptyResults}>
                      {foods.length ? `No match for "${query}". Try another name, or enter macros below.` : "Loading the food list…"}
                    </Text>
                  ) : (
                    results.map((f) => (
                      <Pressable
                        key={f.id}
                        onPress={() => addFood(f.id)}
                        style={({ pressed }) => [styles.resultRow, pressed && { backgroundColor: colors.surfaceRaised }]}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${f.name}, 1 ${f.unit}, ${f.calories} calories`}
                        testID={`food-${f.id}`}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.resultName} numberOfLines={1}>
                            {f.name}
                          </Text>
                          <Text style={styles.resultMeta} numberOfLines={1}>
                            1 {f.unit} · {f.calories} kcal · <Text style={{ color: colors.protein }}>P {f.protein}g</Text>
                          </Text>
                        </View>
                        <View style={styles.addBtn}>
                          <PlusIcon size={18} color={colors.onPrimary} strokeWidth={2.75} />
                        </View>
                      </Pressable>
                    ))
                  )}
                </Animated.View>
              ) : null}

              {/* Basket */}
              {items.length > 0 ? (
                <Animated.View entering={FadeInDown.duration(220)} layout={LinearTransition.duration(200)} style={styles.basket}>
                  <Text style={styles.sectionLabel}>In this meal</Text>
                  {items.map((it, i) => (
                    <MealItemRow key={`${it.food_id || it.name}-${i}`} item={it} onMinus={() => changeQty(i, -1)} onPlus={() => changeQty(i, 1)} testID={`item-${i}`} />
                  ))}
                </Animated.View>
              ) : null}

              {/* One-tap: yesterday's same meal, recent, favourites */}
              {showQuick ? (
                <Animated.View entering={FadeInDown.delay(80).duration(280)} style={{ marginTop: spacing.xl, gap: spacing.sm }}>
                  {yesterdaySame ? (
                    <>
                      <Text style={styles.sectionLabel}>Same as yesterday</Text>
                      <QuickMeal
                        title={yesterdaySame.description || MEAL_TYPE_LABELS[mealType]}
                        subtitle={`Yesterday's ${MEAL_TYPE_LABELS[mealType].toLowerCase()} · ${mealSubtitle(yesterdaySame)}`}
                        icon={<ClockIcon size={18} color={colors.primaryText} />}
                        onPress={() => quickLog("recent", yesterdaySame.id, MEAL_TYPE_LABELS[mealType])}
                        testID="quick-yesterday"
                      />
                    </>
                  ) : null}
                  {favorites.length ? (
                    <>
                      <Text style={[styles.sectionLabel, { marginTop: spacing.sm }]}>Favourites</Text>
                      {favorites.slice(0, 6).map((f) => (
                        <QuickMeal
                          key={`fav-${f.id}`}
                          title={f.name}
                          subtitle={mealSubtitle(f)}
                          icon={<StarIcon size={18} color={colors.level} filled />}
                          onPress={() => quickLog("favorite", f.id, f.name)}
                          onLongPress={() => removeFavorite(f)}
                          testID={`quick-fav-${f.id}`}
                        />
                      ))}
                    </>
                  ) : null}
                  {recentList.length ? (
                    <>
                      <Text style={[styles.sectionLabel, { marginTop: spacing.sm }]}>Recent</Text>
                      {recentList.map((m) => (
                        <QuickMeal
                          key={`recent-${m.id}`}
                          title={m.description || "Meal"}
                          subtitle={`${mealSubtitle(m)}${m.times_logged > 1 ? ` · logged ${m.times_logged}×` : ""}`}
                          onPress={() => quickLog("recent", m.id, m.description || "Meal")}
                          testID={`quick-recent-${m.id}`}
                        />
                      ))}
                      <Text style={styles.hint}>Tap a meal to log it again{favorites.length ? ". Long press a favourite to remove it." : "."}</Text>
                    </>
                  ) : null}
                </Animated.View>
              ) : null}
            </>
          ) : (
            <>
              <Animated.View entering={FadeInDown.duration(280)} style={{ marginTop: spacing.lg }}>
                <TextField
                  label="What did you eat? (optional)"
                  value={description}
                  onChangeText={setDescription}
                  placeholder="e.g. Chicken rice bowl"
                  maxLength={500}
                  returnKeyType="next"
                />
              </Animated.View>
              <Animated.View entering={FadeInDown.delay(60).duration(280)} style={styles.macroGrid}>
                <MacroInput label="Protein" color={colors.protein} value={protein} onChange={(v) => { setProtein(v); setFormError(null); setMissing((m) => ({ ...m, protein: false })); }} error={missing.protein} onSubmit={() => carbsRef.current?.focus()} kcalPerGram={4} />
                <MacroInput label="Carbs" color={colors.carbs} value={carbs} onChange={(v) => { setCarbs(v); setFormError(null); setMissing((m) => ({ ...m, carbs: false })); }} error={missing.carbs} inputRef={carbsRef} onSubmit={() => fatsRef.current?.focus()} kcalPerGram={4} />
                <MacroInput label="Fats" color={colors.fats} value={fats} onChange={(v) => { setFats(v); setFormError(null); setMissing((m) => ({ ...m, fats: false })); }} error={missing.fats} inputRef={fatsRef} kcalPerGram={9} />
              </Animated.View>
            </>
          )}

          {/* Switch between food search and typed macros */}
          <Pressable
            onPress={() => {
              haptics.selection();
              if (!manual && items.length) {
                const t = sumItems(items);
                setProtein(String(t.protein));
                setCarbs(String(t.carbs));
                setFats(String(t.fats));
              }
              setManual((m) => !m);
              setFormError(null);
            }}
            accessibilityRole="button"
            style={styles.switchLink}
            hitSlop={8}
            testID="toggle-manual"
          >
            {manual ? <SearchIcon size={16} color={colors.primaryText} /> : <EditIcon size={16} color={colors.primaryText} />}
            <Text style={styles.switchText}>{manual ? "Search foods instead" : "Know the numbers? Enter macros"}</Text>
          </Pressable>

          {(manual || items.length > 0) ? (
            <Animated.View entering={FadeInDown.duration(220)} style={styles.totalCard} accessible accessibilityLabel={`Total ${totals.calories} calories, ${totals.protein} grams protein`}>
              <View>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalMacros}>
                  <Text style={{ color: "#A89BFF" }}>P {totals.protein}</Text>
                  {"  "}
                  <Text style={{ color: colors.sun }}>C {totals.carbs}</Text>
                  {"  "}
                  <Text style={{ color: colors.pink }}>F {totals.fats}</Text>
                </Text>
              </View>
              <Text style={styles.totalValue}>
                {totals.calories.toLocaleString("en-IN")}
                <Text style={styles.totalUnit}> KCAL</Text>
              </Text>
            </Animated.View>
          ) : null}

          {!isEdit && (manual || items.length > 0) ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setSaveFavorite((v) => !v);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saveFavorite }}
              style={styles.favRow}
              testID="save-favorite"
            >
              <StarIcon size={20} color={saveFavorite ? colors.level : colors.textTertiary} filled={saveFavorite} />
              <Text style={styles.favText}>Save to favourites for one-tap logging</Text>
            </Pressable>
          ) : null}

          {formError ? <InlineBanner message={formError} style={{ marginTop: spacing.lg }} /> : null}
        </ScrollView>

        <StickyFooter>
          <Button
            title={isEdit ? "Save changes" : when === "yesterday" ? "Log for yesterday" : "Log meal"}
            loadingTitle="Saving"
            onPress={handleSubmit}
            loading={loading}
            disabled={!manual && items.length === 0}
            icon={<CheckIcon size={18} color={colors.onPrimary} strokeWidth={2.75} />}
            testID="log-meal-submit"
          />
        </StickyFooter>
      </KeyboardAvoidingView>

      <CustomModal
        visible={successModal.visible}
        title={successModal.config.title}
        message={successModal.config.message}
        confirmText={successModal.config.confirmText}
        cancelText={successModal.config.cancelText}
        type={successModal.config.type}
        celebrate={successModal.config.celebrate}
        onConfirm={successModal.handleConfirm}
        onCancel={successModal.handleConfirm}
      />
      <CustomModal
        visible={confirmModal.visible}
        title={confirmModal.config.title}
        message={confirmModal.config.message}
        confirmText={confirmModal.config.confirmText}
        cancelText={confirmModal.config.cancelText}
        type={confirmModal.config.type}
        onConfirm={confirmModal.handleConfirm}
        onCancel={confirmModal.handleCancel}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  whenNote: { ...type.footnote, color: colors.warning, marginTop: spacing.sm },
  results: {
    marginTop: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  resultRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 60, borderBottomWidth: 1, borderBottomColor: colors.divider },
  resultName: { ...type.headline, color: colors.textPrimary },
  resultMeta: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
  addBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  emptyResults: { ...type.subhead, color: colors.textSecondary, padding: spacing.lg },
  basket: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
  },
  sectionLabel: { ...type.overline, color: colors.textPrimary, textTransform: "uppercase", marginTop: spacing.xs },
  quick: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
  },
  quickIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceHigh, alignItems: "center", justifyContent: "center" },
  quickTitle: { ...type.headline, color: colors.textPrimary },
  quickSub: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
  hint: { ...type.caption, color: colors.textTertiary, marginTop: spacing.xs },
  switchLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: spacing.lg, minHeight: 32 },
  switchText: { ...type.subhead, fontFamily: fonts.semibold, color: colors.primaryText },
  favRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md, minHeight: 40 },
  favText: { ...type.subhead, color: colors.textSecondary },
  macroGrid: { flexDirection: "row", gap: spacing.sm + 2, marginTop: spacing.xl },
  macroBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    padding: spacing.md,
    paddingBottom: spacing.md,
  },
  macroLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroLabel: { ...type.footnote, color: colors.textSecondary },
  macroInputRow: { flexDirection: "row", alignItems: "baseline", marginTop: spacing.xs },
  macroInput: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 46,
    color: colors.textPrimary,
    padding: 0,
    minWidth: 0,
    fontVariant: ["tabular-nums"],
    // @ts-ignore web only
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
  },
  macroUnit: { ...type.callout, color: colors.textTertiary },
  macroKcal: { ...type.caption, color: colors.textTertiary, marginTop: 2 },
  totalCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.hero,
  },
  totalLabel: { ...type.overline, color: colors.sun, textTransform: "uppercase" },
  totalMacros: { ...type.footnote, fontFamily: fonts.bold, color: colors.onHeroMuted, marginTop: 4 },
  totalValue: { fontFamily: fonts.display, fontSize: 44, lineHeight: 54, color: colors.onHero, fontVariant: ["tabular-nums"] },
  totalUnit: { fontFamily: fonts.display, fontSize: 18, color: colors.onHeroMuted },
});
