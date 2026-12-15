/**
 * "Check your lunch": the confirm card. Every AI, photo or voice draft lands here first;
 * nothing is saved until the member taps Check and log.
 *
 * - Steppers change portions (halves under 2, whole numbers above).
 * - Tapping "unit · N g protein" swaps the food for another from the food list.
 * - "+ Add item" searches the food list.
 * - The note box takes quick fixes in words: "change 2 roti to 3", "remove rice", "add 1 katori curd".
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { colors, fonts, isDark } from '../../constants/theme';
import type { Food, MealItem } from '../../services/api';
import { useFoods } from '../../store/useFoods';
import { formatQuantity, itemFromFood, quantityStep, sumItems, withQuantity } from '../../utils/meals';
import { Ic } from '../launch/Ic';
import { Overline, Stamp, Stepper } from '../launch/Kit';

export function searchFoods(foods: Food[], query: string, limit = 6): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts: Food[] = [];
  const contains: Food[] = [];
  for (const f of foods) {
    const keys = [f.name.toLowerCase(), ...f.aliases.map((a) => a.toLowerCase())];
    if (keys.some((k) => k.startsWith(q) || k.split(' ').some((w) => w.startsWith(q)))) starts.push(f);
    else if (keys.some((k) => k.includes(q))) contains.push(f);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}

export function shortName(name: string): string {
  return name.split(' (')[0].split(' / ')[0].split(' with ')[0].trim();
}

const NUM_WORDS: Record<string, number> = { half: 0.5, aadha: 0.5, thoda: 0.5, ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, four: 4 };

function num(v: string | undefined): number | null {
  if (!v) return null;
  if (v in NUM_WORDS) return NUM_WORDS[v];
  if (v === '½') return 0.5;
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
}

/**
 * Apply a typed fix to the items. Returns the new items and whether anything changed.
 * Understands: "change 2 roti to 3", "roti 3", "remove rice", "no rice", "add 1 katori curd".
 */
export function applyFix(items: MealItem[], text: string, foods: Food[]): { items: MealItem[]; changed: boolean; added?: string } {
  const q = text.trim().toLowerCase().replace(/[.!]/g, '');
  const findIdx = (name: string) => {
    const n = name.trim();
    return items.findIndex((it) => {
      const nm = it.name.toLowerCase();
      return nm.includes(n) || n.includes(shortName(nm)) || (foods.find((f) => f.id === it.food_id)?.aliases || []).some((a) => a.toLowerCase() === n);
    });
  };
  let m = q.match(/^(?:change|make|set)\s+(?:(\S+)\s+)?(.+?)\s+(?:to|=)\s+(\S+)/);
  if (!m) m = q.match(/^()(.+?)\s+(\d+(?:\.\d+)?|½|half|ek|do|teen|char)$/);
  if (m) {
    const idx = findIdx(m[2]);
    const to = num(m[3]);
    if (idx >= 0 && to !== null) {
      const it = items[idx];
      const next = items.slice();
      if (to <= 0) next.splice(idx, 1);
      else next[idx] = withQuantity(it, to, foods.find((f) => f.id === it.food_id));
      return { items: next, changed: true };
    }
  }
  m = q.match(/^(?:remove|delete|no|hatao|without)\s+(.+)$/);
  if (m) {
    const idx = findIdx(m[1]);
    if (idx >= 0) return { items: items.filter((_, i) => i !== idx), changed: true };
  }
  m = q.match(/^(?:add|plus|aur)\s+(?:(\S+)\s+)?(?:(katori|bowl|glass|piece|pieces|plate|scoop|cup)\s+)?(.+)$/);
  if (m) {
    const qty = num(m[1]) ?? 1;
    const name = num(m[1]) === null && m[1] ? `${m[1]} ${m[3]}` : m[3];
    const food = searchFoods(foods, name, 1)[0];
    if (food) return { items: [...items, { ...itemFromFood(food, qty), matched: true }], changed: true, added: food.name };
  }
  return { items, changed: false };
}

export function ConfirmCard({
  items,
  onChange,
  stamp,
  compact,
}: {
  items: MealItem[];
  onChange: (items: MealItem[]) => void;
  stamp?: boolean;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const foods = useFoods((s) => s.foods);
  const byId = useFoods((s) => s.byId);
  const [adding, setAdding] = useState(false);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const totals = useMemo(() => sumItems(items), [items]);
  const results = useMemo(() => searchFoods(foods, query), [foods, query]);

  const step = (i: number, dir: 1 | -1) => {
    const it = items[i];
    const q = quantityStep(it, dir);
    const next = items.slice();
    if (q <= 0) next.splice(i, 1);
    else next[i] = withQuantity(it, q, it.food_id ? byId[it.food_id] : undefined);
    onChange(next);
  };

  const pick = (food: Food) => {
    if (swapIdx !== null) {
      const next = items.slice();
      next[swapIdx] = { ...itemFromFood(food, items[swapIdx].quantity || 1), matched: true };
      onChange(next);
    } else {
      onChange([...items, { ...itemFromFood(food, 1), matched: true }]);
    }
    setQuery('');
    setAdding(false);
    setSwapIdx(null);
  };

  const searching = adding || swapIdx !== null;

  return (
    <View style={s.card} testID="confirm-card">
      {stamp ? <Stamp size={30} style={s.stamp} /> : null}
      {items.map((it, i) => (
        <Animated.View
          key={`${it.food_id || it.name}-${i}`}
          // F4: foods pop in one after another as the meal is understood
          entering={reduce ? undefined : FadeInDown.delay(Math.min(i, 6) * 110).duration(260)}
          style={[s.row, i ? s.rowLine : null]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.name} numberOfLines={1}>
              {shortName(it.name)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${shortName(it.name)}: ${it.unit || 'serving'}, ${it.protein} grams protein. Change food`}
              onPress={() => {
                setSwapIdx(swapIdx === i ? null : i);
                setAdding(false);
                setQuery(shortName(it.name).toLowerCase());
              }}
              style={s.unitBtn}
            >
              <Text style={s.unit} numberOfLines={1}>
                {it.unit || 'serving'} · {it.protein} g protein
              </Text>
              <Ic name="chevd" color={colors.textMuted} size={14} sw={2.4} />
            </Pressable>
          </View>
          <Stepper value={formatQuantity(it.quantity)} onMinus={() => step(i, -1)} onPlus={() => step(i, 1)} what={shortName(it.name)} />
        </Animated.View>
      ))}
      {!items.length ? <Text style={[s.unit, { paddingVertical: 14 }]}>No items left. Add one below.</Text> : null}

      {searching ? (
        <View style={s.search}>
          <View style={s.searchField}>
            <Ic name="search" color={colors.text} size={20} sw={2.4} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder={swapIdx !== null ? 'Swap for…' : 'Search foods: paneer, dal, egg'}
              placeholderTextColor={colors.textMuted}
              style={s.searchInput}
              accessibilityLabel="Search foods"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close search"
              onPress={() => {
                setAdding(false);
                setSwapIdx(null);
                setQuery('');
              }}
              style={s.close}
            >
              <Ic name="close" color={colors.text} size={18} sw={2.4} />
            </Pressable>
          </View>
          {results.map((f) => (
            <Pressable key={f.id} accessibilityRole="button" onPress={() => pick(f)} style={s.result}>
              <Text style={s.resultName} numberOfLines={1}>
                {f.name}
              </Text>
              <Text style={s.resultMeta}>
                1 {f.unit} · {f.protein} g
              </Text>
            </Pressable>
          ))}
          {query.trim() && !results.length ? <Text style={[s.unit, { padding: 8 }]}>Nothing matches. Try another name.</Text> : null}
        </View>
      ) : !compact ? (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={s.add} testID="add-item">
          <Ic name="plus" color={colors.text} size={18} sw={2.6} />
          <Text style={s.addText}>Add item</Text>
        </Pressable>
      ) : null}

      <View style={s.totals} accessible accessibilityLabel={`Total ${totals.protein} grams protein, ${totals.calories} calories`}>
        <View style={{ flex: 1.3, padding: 12, paddingHorizontal: 14 }}>
          <Overline color={colors.sun} size={12}>
            Protein
          </Overline>
          <Text style={s.totalBig}>{totals.protein} G</Text>
        </View>
        <View style={s.totalRight}>
          <Overline color={colors.onHeroMuted} size={12}>
            Calories
          </Overline>
          <Text style={s.totalSmall}>{totals.calories.toLocaleString('en-IN')}</Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    borderRadius: 18,
    paddingTop: 6,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  stamp: { position: 'absolute', right: 14, top: -22, zIndex: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.divider },
  name: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 21, color: colors.text },
  unitBtn: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  unit: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  add: {
    height: 48,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  addText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  totals: { flexDirection: 'row', marginTop: 12, borderRadius: 14, overflow: 'hidden', backgroundColor: isDark ? colors.surface3 : colors.hero },
  totalBig: { fontFamily: fonts.display, fontSize: 44, lineHeight: 52, color: colors.onHero, marginTop: 4 },
  totalRight: { flex: 1, padding: 12, paddingHorizontal: 14, borderLeftWidth: 2, borderLeftColor: isDark ? colors.line : '#2C2520' },
  totalSmall: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.onHero, marginTop: 10 },
  search: { marginTop: 8, gap: 4 },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, borderRadius: 14, borderWidth: 2, borderColor: colors.text, paddingLeft: 12, backgroundColor: colors.field },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, height: 48 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  result: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, borderRadius: 10, backgroundColor: colors.surface2 },
  resultName: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  resultMeta: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted, marginLeft: 8 },
});
