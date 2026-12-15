import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, palette } from '../../constants/theme';
import type { FoodStyle } from '../../services/api';
import { Ic } from '../launch/Ic';
import { Chip, LinkBtn, Overline } from '../launch/Kit';

const IDEAS: Record<FoodStyle | 'default', string[]> = {
  veg: ['Rajma chawal', '1 katori curd', 'Paneer bhurji', 'Whey shake'],
  jain: ['Moong dal, 2 roti', '1 katori curd', 'Paneer bhurji', 'Whey shake'],
  egg: ['Rajma chawal', '2 boiled eggs', 'Paneer bhurji', 'Whey shake'],
  nonveg: ['Chicken curry, 2 roti', '2 boiled eggs', 'Paneer bhurji', 'Whey shake'],
  default: ['Rajma chawal', '1 katori curd', 'Paneer bhurji', 'Whey shake'],
};

export function ChatTab({
  text,
  setText,
  onSend,
  busy,
  foodStyle,
  hasYesterday,
  onSameAsYesterday,
  onSearchList,
}: {
  text: string;
  setText: (t: string) => void;
  onSend: (t?: string) => void;
  busy: boolean;
  foodStyle: FoodStyle | null | undefined;
  hasYesterday: boolean;
  onSameAsYesterday: () => void;
  onSearchList: () => void;
}) {
  const ideas = IDEAS[foodStyle || 'default'];
  return (
    <View style={{ gap: 14 }}>
      <View style={s.field}>
        <Text nativeID="what-label" style={s.label}>
          WHAT DID YOU EAT?
        </Text>
        <TextInput
          testID="log-text"
          accessibilityLabel="What did you eat?"
          aria-labelledby="what-label"
          value={text}
          onChangeText={setText}
          multiline
          placeholder="2 roti, dal tadka aur thoda chawal"
          placeholderTextColor={colors.textMuted}
          style={s.input}
          maxLength={500}
          returnKeyType="send"
          blurOnSubmit
          onSubmitEditing={() => onSend()}
        />
        <View style={s.fieldFoot}>
          <Text style={s.hint}>Hinglish, English or हिंदी</Text>
          <Pressable
            testID="log-send"
            accessibilityRole="button"
            accessibilityLabel="Find foods"
            accessibilityState={{ disabled: busy || !text.trim(), busy }}
            disabled={busy || !text.trim()}
            onPress={() => onSend()}
            style={[s.send, !text.trim() && !busy ? { opacity: 0.5 } : null]}
          >
            {busy ? <ActivityIndicator color={palette.ink} /> : <Ic name="send" color={palette.ink} size={22} sw={2.4} />}
          </Pressable>
        </View>
      </View>
      <View>
        <Overline size={12}>Or tap one</Overline>
        <View style={s.chips}>
          {hasYesterday ? <Chip label="Same as yesterday" icon="repeat" onPress={onSameAsYesterday} testID="same-yesterday" /> : null}
          {ideas.map((t) => (
            <Chip key={t} label={t} onPress={() => onSend(t)} />
          ))}
        </View>
      </View>
      <View style={s.tip}>
        <Ic name="sparkle" color={colors.primaryText} size={20} sw={2.2} />
        <Text style={s.tipText}>Say portions your way: katori, piece, glass, plate. You can fix anything on the next step.</Text>
      </View>
      <LinkBtn title="Search the food list instead" onPress={onSearchList} color={colors.textMuted} />
    </View>
  );
}

const s = StyleSheet.create({
  field: { backgroundColor: colors.field, borderWidth: 2, borderColor: colors.text, borderRadius: 16, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 10 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.56, color: colors.textMuted },
  input: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 28, color: colors.text, marginTop: 10, minHeight: 84, textAlignVertical: 'top', padding: 0 },
  fieldFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hint: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  send: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: palette.ink,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.surface2 },
  tipText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.text },
});
