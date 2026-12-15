import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { colors, fonts, palette } from '../../constants/theme';
import { apiService } from '../../services/api';
import { useMeals } from '../../store/useMeals';
import { useUI } from '../../store/useUI';
import { haptics } from '../../utils/haptics';
import { Pill, Stamp } from '../launch/Kit';
import { XPBar } from '../fun/XPBar';
import { xpSeen } from '../../utils/level';

const SHOW_MS = 7000;

/** The card that rises above the nav after a log: LOGGED stamp, what was logged, +protein, +XP, Undo. */
export function LoggedToast() {
  const toast = useUI((s) => s.toast);
  const reduce = useReducedMotion();
  const [undoing, setUndoing] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const g = toast.gamification;
    if (g && typeof g.new_total_xp === 'number') xpSeen.set(g.new_total_xp);
    // A level up needs a little longer on screen to play out
    const t = setTimeout(() => useUI.getState().showToast(null), g?.level_up ? SHOW_MS + 1500 : SHOW_MS);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  const badge = toast.gamification?.badges_unlocked?.[0];
  const g = toast.gamification;
  const hasXp = !!g && typeof g.new_total_xp === 'number' && toast.xp > 0;

  const undo = async () => {
    setUndoing(true);
    try {
      await apiService.deleteMeal(toast.meal.id);
      haptics.warning();
      await useMeals.getState().refreshToday();
      useUI.getState().bump();
    } catch {
      // keep the meal; nothing else to do
    } finally {
      setUndoing(false);
      useUI.getState().showToast(null);
    }
  };

  return (
    <Animated.View
      entering={reduce ? undefined : FadeInDown.duration(260)}
      exiting={reduce ? undefined : FadeOutDown.duration(200)}
      style={s.wrap}
      accessibilityLiveRegion="polite"
      testID="logged-toast"
    >
      <View style={s.card}>
        <Stamp size={26} style={s.stamp} />
        <Text style={s.title} numberOfLines={2}>
          {toast.title}
        </Text>
        <View style={s.row}>
          <Pill label={`+${toast.protein} g protein`} bg={palette.sun} fg={palette.ink} />
          {toast.xp > 0 ? <Pill label={`+${toast.xp} XP`} bg={colors.violet} fg={colors.onViolet} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Undo this log" onPress={undo} disabled={undoing} style={s.undo}>
            <Text style={s.undoText}>{undoing ? 'Undoing…' : 'Undo'}</Text>
          </Pressable>
        </View>
        {hasXp && g ? (
          <View style={{ marginTop: 10 }}>
            <XPBar from={g.new_total_xp - toast.xp} to={g.new_total_xp} compact delay={350} testID="toast-xp" />
          </View>
        ) : null}
        {badge ? <Text style={s.extra}>New badge: {badge.name}.</Text> : null}
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 16 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 18,
    paddingTop: 30,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  stamp: { position: 'absolute', right: 12, top: -24 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, textTransform: 'uppercase', color: colors.text },
  row: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' },
  undo: { marginLeft: 'auto', minHeight: 48, minWidth: 48, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, textDecorationLine: 'underline' },
  extra: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted, marginTop: 4 },
});
