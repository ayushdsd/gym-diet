import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';
import type { MealTimes, MealType } from '../../services/api';
import { MEAL_TYPES } from '../../utils/meals';
import { hhmm, minutesOf, to12h } from '../../utils/mealTimes';
import { Dialog } from './Dialog';
import { IconBtn, Switch } from './Kit';

const NAMES: Record<MealType, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Evening snack', dinner: 'Dinner' };

/** Meal rows: time button + reminder switch (onboarding step 5 and settings). */
export function MealTimesEditor({ value, onChange }: { value: MealTimes; onChange: (v: MealTimes) => void }) {
  const [editing, setEditing] = useState<MealType | null>(null);
  const [draft, setDraft] = useState(0);
  const open = (k: MealType) => {
    setDraft(minutesOf(value[k].time));
    setEditing(k);
  };
  return (
    <View style={{ gap: 10 }}>
      {MEAL_TYPES.map((k) => (
        <View key={k} style={s.row}>
          <Text style={s.name}>{NAMES[k]}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${NAMES[k]} at ${to12h(value[k].time)}. Change time`} onPress={() => open(k)} style={s.time} testID={`time-${k}`}>
            <Text style={s.timeText}>{to12h(value[k].time)}</Text>
          </Pressable>
          <Switch value={value[k].on} onChange={(on) => onChange({ ...value, [k]: { ...value[k], on } })} label={`Remind me at ${NAMES[k].toLowerCase()}`} testID={`switch-${k}`} />
        </View>
      ))}
      <Dialog
        visible={!!editing}
        title={editing ? `${NAMES[editing]} time` : ''}
        onClose={() => setEditing(null)}
        primary="Set time"
        onPrimary={() => {
          if (editing) onChange({ ...value, [editing]: { ...value[editing], time: hhmm(draft) } });
          setEditing(null);
        }}
      >
        <View style={s.picker}>
          <IconBtn name="minus" label="15 minutes earlier" onPress={() => setDraft((d) => (d - 15 + 1440) % 1440)} size={56} />
          <Text style={s.big} accessibilityLiveRegion="polite">
            {to12h(hhmm(draft))}
          </Text>
          <IconBtn name="plus" label="15 minutes later" onPress={() => setDraft((d) => (d + 15) % 1440)} size={56} />
        </View>
        <View style={s.picker}>
          <IconBtn name="back" label="One hour earlier" onPress={() => setDraft((d) => (d - 60 + 1440) % 1440)} />
          <Text style={s.hint}>Hour</Text>
          <IconBtn name="chev" label="One hour later" onPress={() => setDraft((d) => (d + 60) % 1440)} />
        </View>
      </Dialog>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  time: { height: 44, minWidth: 48, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.background, justifyContent: 'center' },
  timeText: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  big: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, color: colors.text },
  hint: { fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted },
});
