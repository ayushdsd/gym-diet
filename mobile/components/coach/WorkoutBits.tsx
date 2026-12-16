/**
 * Small pieces shared by the plan and workout screens: exercise thumbnail, a plan
 * exercise row, and the bottom sheet used to swap or add an exercise.
 */
import React, { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { colors, fonts, palette } from '../../constants/theme';
import { Ic } from '../launch/Ic';
import { exerciseThumbs } from '../../constants/exerciseThumbs';
import { EMPTY_FILTERS, equipmentLabel, Exercise, filterExercises, getExercise, GROUPS } from '../../utils/exercises';

export function Thumb({ id, size = 52 }: { id: number; size?: number }) {
  const e = getExercise(id);
  return (
    <View style={[s.thumb, { width: size + 8, height: size }]}>
      {exerciseThumbs[id] ? (
        <Image source={exerciseThumbs[id]} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={0} />
      ) : null}
      {e?.video ? (
        <View style={s.vidBadge}>
          <Ic name="play" color={palette.ink} size={9} sw={3} />
        </View>
      ) : null}
    </View>
  );
}

export function exerciseMeta(e: Exercise): string {
  return [e.muscles[0] ?? GROUPS.find((g) => g.key === e.group)?.label, e.equipment.map(equipmentLabel).join(' · ')].filter(Boolean).join(' · ');
}

/** One row in a plan day: thumb, name, "3 × 8-12", optional swap button. */
export function PlanRow({
  id,
  sets,
  reps,
  onPress,
  onSwap,
  testID,
}: {
  id: number;
  sets: number;
  reps: string;
  onPress?: () => void;
  onSwap?: () => void;
  testID?: string;
}) {
  const e = getExercise(id);
  if (!e) return null;
  return (
    <View style={s.row}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${e.name}, ${sets} sets of ${reps}. Open exercise`}
        onPress={onPress}
        style={({ pressed }) => [s.rowMain, pressed ? { opacity: 0.7 } : null]}
      >
        <Thumb id={id} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={s.name} numberOfLines={2}>
            {e.name}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {sets} × {reps} · {e.muscles[0] ?? GROUPS.find((g) => g.key === e.group)?.label}
          </Text>
        </View>
      </Pressable>
      {onSwap ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Swap ${e.name}`} onPress={onSwap} style={s.swapBtn} hitSlop={4} testID={testID ? `${testID}-swap` : undefined}>
          <Ic name="swap" color={colors.text} size={20} sw={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Bottom sheet listing exercises. With `suggestions` it opens on those (swap);
 * the search box always searches the whole library (add).
 */
export function ExerciseSheet({
  visible,
  title,
  subtitle,
  suggestions,
  exclude = [],
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  suggestions?: Exercise[];
  exclude?: number[];
  onPick: (e: Exercise) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const base = q.trim() || !suggestions ? filterExercises({ ...EMPTY_FILTERS, query: q }) : suggestions;
    return base.filter((e) => !exclude.includes(e.id)).slice(0, 60);
  }, [q, suggestions, exclude]);
  const close = () => {
    setQ('');
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <View style={[s.sheet, { paddingBottom: 12 + insets.bottom }]} accessibilityViewIsModal testID="exercise-sheet">
          <View style={s.grab} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={s.title}>
                {title}
              </Text>
              {subtitle ? <Text style={s.meta}>{subtitle}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={s.close}>
              <Ic name="close" color={colors.text} size={20} sw={2.6} />
            </Pressable>
          </View>
          <View style={s.search}>
            <Ic name="search" color={colors.textMuted} size={20} sw={2.4} />
            <TextInput
              testID="sheet-search"
              value={q}
              onChangeText={setQ}
              placeholder="Search all exercises"
              placeholderTextColor={colors.textMuted}
              style={s.input}
              accessibilityLabel="Search all exercises"
              autoCorrect={false}
            />
          </View>
          <FlatList
            data={list}
            keyExtractor={(e) => String(e.id)}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 420 }}
            ItemSeparatorComponent={() => <View style={s.divider} />}
            ListEmptyComponent={<Text style={[s.meta, { padding: 12 }]}>Nothing matches. Try “row”, “press” or a muscle.</Text>}
            renderItem={({ item }) => (
              <Pressable
                testID={`pick-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}. ${exerciseMeta(item)}`}
                onPress={() => {
                  setQ('');
                  onPick(item);
                }}
                style={({ pressed }) => [s.pickRow, pressed ? { opacity: 0.7 } : null]}
              >
                <Thumb id={item.id} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {exerciseMeta(item)}
                  </Text>
                </View>
                <Ic name="plus" color={colors.text} size={20} sw={2.4} />
              </Pressable>
            )}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  thumb: { borderRadius: 10, borderWidth: 2, borderColor: colors.line, backgroundColor: palette.white, overflow: 'hidden' },
  vidBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: palette.sun,
    borderWidth: 1.5,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  swapBtn: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  name: { fontFamily: fonts.heavy, fontSize: 15, lineHeight: 19, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
  sheet: {
    backgroundColor: colors.sheet,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
    maxHeight: '88%',
  },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.divider },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, textTransform: 'uppercase', color: colors.text },
  close: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.field },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, paddingVertical: 10 },
  divider: { height: 2, backgroundColor: colors.divider },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 60 },
});
