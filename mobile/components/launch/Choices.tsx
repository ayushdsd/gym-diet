import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, palette } from '../../constants/theme';
import type { FoodStyle, GoalType } from '../../services/api';
import { Ic, IcName } from './Ic';

export const GOALS: { key: GoalType; icon: IcName; name: string; sub: string }[] = [
  { key: 'muscle_gain', icon: 'dumbbell', name: 'Build muscle', sub: 'More protein, steady gains' },
  { key: 'recomp', icon: 'repeat', name: 'Recomp', sub: 'Lose fat, keep muscle' },
  { key: 'maintenance', icon: 'bolt', name: 'Stay fit', sub: 'Eat well, train well' },
  { key: 'fat_loss', icon: 'flame', name: 'Lose fat', sub: 'Gentle, safe pace' },
];

export const FOOD_STYLES: { key: FoodStyle; icon: IcName; name: string; sub: string }[] = [
  { key: 'veg', icon: 'leaf', name: 'Veg', sub: 'Dal, paneer, curd, soya' },
  { key: 'egg', icon: 'egg', name: 'Egg + veg', sub: 'Eggetarian' },
  { key: 'nonveg', icon: 'flame', name: 'Non-veg', sub: 'Chicken, fish, mutton' },
  { key: 'jain', icon: 'sun', name: 'Jain', sub: 'No root vegetables' },
];

function Check() {
  return <Ic name="check" color={palette.ink} size={24} sw={3} />;
}

export function GoalTiles({ value, onChange }: { value: GoalType | null; onChange: (g: GoalType) => void }) {
  return (
    <View style={s.grid} accessibilityRole="radiogroup">
      {GOALS.map((g) => {
        const sel = value === g.key;
        const fg = sel ? palette.ink : colors.text;
        return (
          <View key={g.key} style={s.cell}>
            <Pressable
              testID={`goal-${g.key}`}
              accessibilityRole="radio"
              accessibilityLabel={`${g.name}. ${g.sub}`}
              accessibilityState={{ checked: sel }}
              onPress={() => onChange(g.key)}
              style={[s.tile, { backgroundColor: sel ? palette.orange : colors.surface }]}
            >
              {sel ? (
                <View style={s.tick}>
                  <Ic name="check" color={palette.sun} size={16} sw={3} />
                </View>
              ) : null}
              <Ic name={g.icon} color={fg} size={28} sw={2.4} />
              <View>
                <Text style={[s.tileName, { color: fg }]}>{g.name}</Text>
                <Text style={[s.tileSub, { color: sel ? palette.ink : colors.textMuted }]}>{g.sub}</Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

export function FoodStyleRows({ value, onChange }: { value: FoodStyle | null; onChange: (f: FoodStyle) => void }) {
  return (
    <View style={{ gap: 10 }} accessibilityRole="radiogroup">
      {FOOD_STYLES.map((f) => {
        const sel = value === f.key;
        const fg = sel ? palette.ink : colors.text;
        return (
          <Pressable
            key={f.key}
            testID={`food-${f.key}`}
            accessibilityRole="radio"
            accessibilityLabel={`${f.name}. ${f.sub}`}
            accessibilityState={{ checked: sel }}
            onPress={() => onChange(f.key)}
            style={[s.rowBtn, { backgroundColor: sel ? palette.orange : colors.surface }]}
          >
            <Ic name={f.icon} color={fg} size={24} sw={2.4} />
            <View style={{ flex: 1 }}>
              <Text style={[s.rowName, { color: fg }]}>{f.name}</Text>
              <Text style={[s.tileSub, { color: sel ? palette.ink : colors.textMuted, marginTop: 3 }]}>{f.sub}</Text>
            </View>
            {sel ? <Check /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: '50%', padding: 6 },
  tile: {
    minHeight: 118,
    padding: 14,
    borderRadius: 18,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    justifyContent: 'space-between',
    gap: 10,
  },
  tick: { position: 'absolute', right: 10, top: 10, width: 26, height: 26, borderRadius: 13, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  tileName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, textTransform: 'uppercase' },
  tileSub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18, marginTop: 4 },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
  },
  rowName: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, textTransform: 'uppercase' },
});
