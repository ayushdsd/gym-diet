import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useState, useRef } from "react";
import { useRouter } from "expo-router";
import { apiService } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useMeals } from "../../store/useMeals";
import { useGamification } from "../../store/useGamification";
import { useAnimationController } from "../../hooks/useAnimationController";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { Button, InlineBanner, ScreenHeader, StickyFooter, TextField } from "../../components/ui";
import { CheckIcon } from "../../components/icons/icons";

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

export default function LogMeal() {
  const router = useRouter();
  const token = useAuth((s) => s.token);
  const { addMeal } = useMeals();
  const { updateStreak, unlockBadge, saveStateSnapshot, rollback, persistData } = useGamification();
  const { triggerXPAnimation, triggerLevelUpAnimation, triggerBadgeAnimation } = useAnimationController();
  const [description, setDescription] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [missing, setMissing] = useState<Partial<Record<MacroKey, boolean>>>({});
  const successModal = useCustomModal();
  const carbsRef = useRef<TextInput>(null);
  const fatsRef = useRef<TextInput>(null);

  const proteinN = parseInt(protein || "0", 10) || 0;
  const carbsN = parseInt(carbs || "0", 10) || 0;
  const fatsN = parseInt(fats || "0", 10) || 0;
  const kcal = proteinN * 4 + carbsN * 4 + fatsN * 9;

  const handleSubmit = async () => {
    setFormError(null);
    // Validate inputs
    const miss = { protein: !protein, carbs: !carbs, fats: !fats };
    setMissing(miss);
    if (miss.protein || miss.carbs || miss.fats) {
      setFormError("Fill in protein, carbs and fats. Use 0 if a meal has none.");
      haptics.error();
      return;
    }

    const proteinNum = parseInt(protein);
    const carbsNum = parseInt(carbs);
    const fatsNum = parseInt(fats);

    if (isNaN(proteinNum) || isNaN(carbsNum) || isNaN(fatsNum) || proteinNum < 0 || carbsNum < 0 || fatsNum < 0) {
      setFormError("Enter whole numbers for each macro.");
      haptics.error();
      return;
    }

    if (proteinNum > 1000 || carbsNum > 1000 || fatsNum > 1000) {
      setFormError("Those numbers look too high (max 1000 g each). Check them and try again.");
      haptics.error();
      return;
    }

    setLoading(true);
    haptics.medium();

    // Save state snapshot before optimistic update
    saveStateSnapshot();

    try {
      if (!token) {
        throw new Error("No authentication token found");
      }

      
      const payload = {
        description: description.trim() || null,
        protein: proteinNum,
        carbs: carbsNum,
        fats: fatsNum,
      };

      apiService.setToken(token);
      const response = await fetch(`${API_BASE_URL}/meals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });


      if (!response.ok) {
        const errorText = await response.text();
        console.error("API Error Response:", errorText);
        
        // Try to parse error as JSON
        try {
          const errorJson = JSON.parse(errorText);
          throw new Error(errorJson.detail || `Server error: ${response.status}`);
        } catch {
          throw new Error(`Failed to log meal: ${response.status} - ${errorText}`);
        }
      }

      const responseData = await response.json();
      
      // CRITICAL FIX: Backend returns {meal: {...}, gamification: {...}}
      // Extract the meal data from the nested structure
      const mealData = responseData.meal || responseData;
      const gamificationData = responseData.gamification;
      
      if (!mealData || !mealData.id) {
        throw new Error("Invalid response from server - missing meal data");
      }
      
      // Add meal to store immediately
      addMeal({
        id: mealData.id,
        description: description.trim() || null,
        protein: proteinNum,
        carbs: carbsNum,
        fats: fatsNum,
        calories: mealData.calories,
        created_at: mealData.created_at || new Date().toISOString(),
      });
      
      // Wrap gamification processing in try-catch to ensure meal logging succeeds
      // even if gamification fails (Requirement 15.2)
      let gamificationSuccess = false;
      let xpMessage = "Meal logged!";
      
      try {
        // Parse and handle gamification response
        if (gamificationData) {
          const gamification = gamificationData;
          
          // Update useGamification store with server values
          if (gamification.new_total_xp !== undefined) {
            // Calculate new level from server XP
            const newLevel = Math.max(1, Math.floor(Math.sqrt(gamification.new_total_xp / 100)));
            const xpForNextLevel = Math.pow(newLevel + 1, 2) * 100;
            const xpToNext = xpForNextLevel - gamification.new_total_xp;
            
            // Update store with server values
            useGamification.setState({
              totalXp: gamification.new_total_xp,
              currentLevel: newLevel,
              xpToNextLevel: xpToNext,
              previousState: null, // Clear snapshot on success
            });
          }
          
          // Update streak if provided
          if (gamification.current_streak !== undefined) {
            updateStreak(gamification.current_streak);
          }
          
          // Update streak freeze count if earned
          if (gamification.streak_freeze_earned) {
            useGamification.setState((state) => ({
              streakFreezeCount: state.streakFreezeCount + 1,
            }));
          }
          
          // Unlock badges if any were unlocked
          if (gamification.badges_unlocked && gamification.badges_unlocked.length > 0) {
            gamification.badges_unlocked.forEach((badge: any) => {
              unlockBadge({
                id: badge.id,
                name: badge.name,
                description: badge.description,
                tier: badge.tier,
                icon: badge.icon,
                unlocked: true,
                unlocked_at: new Date().toISOString(),
              });
            });
          }
          
          // Persist updated data
          await persistData();
          
          // Trigger animations with error handling (Requirement 15.7)
          // Priority order: Level-up (1) -> Badge (2) -> XP (3)
          // Animations will play sequentially: level-up first, then badges, then XP
          
          try {
            // 1. Trigger level-up animation if level increased (highest priority)
            if (gamification.level_up) {
              triggerLevelUpAnimation(
                gamification.new_level,
                gamification.streak_freeze_earned || false
              );
            }
            
            // 2. Trigger badge animations if badges were unlocked (medium priority)
            if (gamification.badges_unlocked && gamification.badges_unlocked.length > 0) {
              gamification.badges_unlocked.forEach((badge: any) => {
                triggerBadgeAnimation(badge);
              });
            }
            
            // 3. Trigger XP animation if XP was awarded (lowest priority)
            if (gamification.xp_awarded > 0) {
              triggerXPAnimation(gamification.xp_awarded);
            }
          } catch (animationError) {
            // Log animation errors but don't fail the flow (Requirement 15.7)
            console.error("Animation error (non-critical):", animationError);
          }
          
          // Set success message with XP info
          xpMessage = gamification.xp_awarded > 0 
            ? `+${gamification.xp_awarded} XP earned!` 
            : "Meal logged!";
          
          gamificationSuccess = true;
        }
      } catch (gamificationError) {
        // Log gamification processing error but don't fail meal logging (Requirement 15.2)
        console.error("Gamification processing error:", gamificationError);
        
        // Rollback optimistic gamification updates (Requirement 16.8)
        rollback();
        
        // Show generic error toast for gamification failure
        setFormError("Your meal was saved, but XP didn't update. It will catch up next time you refresh.");
      }
      
      // Show success message (meal logging succeeded regardless of gamification)
      haptics.success();
      
      // Only show XP success if gamification processing succeeded
      if (gamificationSuccess) {
        successModal.showModal({
          title: 'Meal logged',
          message: xpMessage === 'Meal logged!' ? 'Nice. Your totals are updated.' : `${xpMessage} Your totals are updated.`,
          confirmText: 'Done',
          cancelText: '',
          type: 'default',
          onConfirm: () => router.back(),
        });
      } else {
        // Gamification failed, but meal was logged
        successModal.showModal({
          title: 'Meal logged',
          message: 'Nice. Your totals are updated.',
          confirmText: 'Done',
          cancelText: '',
          type: 'default',
          onConfirm: () => router.back(),
        });
      }
    } catch (error) {
      // Rollback optimistic update on failure
      rollback();
      
      haptics.error();
      console.error("Meal logging error:", error);
      console.error("Error stack:", error instanceof Error ? error.stack : "No stack trace");
      
      setFormError(
        error instanceof Error && /network|fetch/i.test(error.message)
          ? "Couldn't reach the server. Check your connection and try again."
          : "Couldn't save this meal. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScreenHeader title="Enter macros" subtitle="Every meal logged earns XP" />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(320)}>
            <TextField
              label="What did you eat? (optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Chicken rice bowl"
              maxLength={500}
              returnKeyType="next"
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).duration(320)} style={styles.macroGrid}>
            <MacroInput label="Protein" color={colors.protein} value={protein} onChange={(v) => { setProtein(v); setFormError(null); setMissing((m) => ({ ...m, protein: false })); }} error={missing.protein} onSubmit={() => carbsRef.current?.focus()} kcalPerGram={4} />
            <MacroInput label="Carbs" color={colors.carbs} value={carbs} onChange={(v) => { setCarbs(v); setFormError(null); setMissing((m) => ({ ...m, carbs: false })); }} error={missing.carbs} inputRef={carbsRef} onSubmit={() => fatsRef.current?.focus()} kcalPerGram={4} />
            <MacroInput label="Fats" color={colors.fats} value={fats} onChange={(v) => { setFats(v); setFormError(null); setMissing((m) => ({ ...m, fats: false })); }} error={missing.fats} inputRef={fatsRef} kcalPerGram={9} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(320)} style={styles.totalCard} accessible accessibilityLabel={`Total ${kcal} calories`}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>
              {kcal.toLocaleString("en-IN")}
              <Text style={styles.totalUnit}> kcal</Text>
            </Text>
          </Animated.View>
          <Text style={styles.note}>Calories are worked out from your macros (4 / 4 / 9 kcal per gram).</Text>

          {formError ? <InlineBanner message={formError} style={{ marginTop: spacing.lg }} /> : null}
        </ScrollView>

        <StickyFooter>
          <Button
            title="Log meal"
            loadingTitle="Saving"
            onPress={handleSubmit}
            loading={loading}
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
        onConfirm={successModal.handleConfirm}
        onCancel={successModal.handleConfirm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  macroGrid: { flexDirection: "row", gap: spacing.sm + 2, marginTop: spacing.xl },
  macroBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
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
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  macroUnit: { ...type.callout, color: colors.textTertiary },
  macroKcal: { ...type.caption, color: colors.textTertiary, marginTop: 2 },
  totalCard: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLine,
  },
  totalLabel: { ...type.overline, color: colors.primary, textTransform: "uppercase" },
  totalValue: { ...type.display, color: colors.textPrimary },
  totalUnit: { ...type.callout, color: colors.textSecondary },
  note: { ...type.footnote, color: colors.textTertiary, marginTop: spacing.sm },
});
