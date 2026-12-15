/**
 * The log sheet (LOG button): Chat / Camera / Voice, then "Check your lunch".
 * Also opens in edit mode for a meal already logged.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../../constants/theme';
import { AIDraft, apiErrorCode, apiService, Meal, MealItem, MealSource, MealType } from '../../services/api';
import { useFoods } from '../../store/useFoods';
import { useProfile } from '../../store/useProfile';
import { LogDay, LogTab, useUI } from '../../store/useUI';
import { haptics } from '../../utils/haptics';
import { MEAL_TYPES } from '../../utils/meals';
import { clockLabel, mealLabel, mealTypeNow, yesterdayAt } from '../../utils/mealTimes';
import { fileToBase64, photoForUpload } from '../../utils/media';
import { Ic, IcName } from '../launch/Ic';
import { Btn, Chip, IconBtn, LinkBtn } from '../launch/Kit';
import { CameraTab } from './CameraTab';
import { ChatTab } from './ChatTab';
import { applyFix, ConfirmCard } from './ConfirmCard';
import { aiError, useSaveMeal } from './useSaveMeal';
import { VoiceLang, VoiceTab } from './VoiceTab';

const TABS: { key: LogTab; icon: IcName; name: string }[] = [
  { key: 'chat', icon: 'chat', name: 'Chat' },
  { key: 'camera', icon: 'cam', name: 'Camera' },
  { key: 'voice', icon: 'mic', name: 'Voice' },
];

function itemsFromMeal(m: Meal): MealItem[] {
  if (m.items && m.items.length) return m.items.map((i) => ({ ...i }));
  return [{ food_id: null, name: m.description || 'Meal', quantity: 1, unit: 'serving', protein: m.protein, carbs: m.carbs, fats: m.fats, calories: m.calories }];
}

export function LogSheet() {
  const visible = useUI((s) => s.mealSheetOpen);
  const opts = useUI((s) => s.sheet);
  const close = () => useUI.getState().setMealSheetOpen(false);
  const profile = useProfile((s) => s.profile);
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();

  const [tab, setTab] = useState<LogTab>('chat');
  const [stage, setStage] = useState<'input' | 'confirm'>('input');
  const [text, setText] = useState('');
  const [items, setItems] = useState<MealItem[]>([]);
  const [source, setSource] = useState<MealSource>('ai');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [day, setDay] = useState<LogDay>('today');
  const [whenOpen, setWhenOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [found, setFound] = useState<MealItem[] | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [lang, setLang] = useState<VoiceLang>('hinglish');
  const [fixOpen, setFixOpen] = useState(false);
  const [fixText, setFixText] = useState('');
  const [fixMsg, setFixMsg] = useState<string | null>(null);
  const [yesterday, setYesterday] = useState<Partial<Record<MealType, Meal>>>({});
  const { save, saving, error: saveErr, setError: setSaveErr } = useSaveMeal();
  const foods = useFoods((s) => s.foods);
  const editMeal = opts.editMeal;

  // Reset every time the sheet opens
  useEffect(() => {
    if (!visible) return;
    useFoods.getState().load();
    setTab(opts.tab || 'chat');
    setText(opts.text || '');
    setErr(null);
    setSaveErr(null);
    setFound(null);
    setTranscript(null);
    setFixOpen(false);
    setFixText('');
    setFixMsg(null);
    setWhenOpen(false);
    setDay(opts.day || 'today');
    if (editMeal) {
      setItems(itemsFromMeal(editMeal));
      setMealType((editMeal.meal_type as MealType) || mealTypeNow(profile?.meal_times));
      setSource((editMeal.source as MealSource) || 'manual');
      setStage('confirm');
    } else {
      setItems([]);
      setMealType(opts.mealType || mealTypeNow(profile?.meal_times));
      setSource('ai');
      setStage('input');
      apiService
        .getRecentMeals()
        .then((r) => setYesterday(r.yesterday || {}))
        .catch(() => setYesterday({}));
      if (opts.text) setTimeout(() => sendText(opts.text), 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const eatenAt = useMemo(() => (day === 'yesterday' ? yesterdayAt(mealType, profile?.meal_times).toISOString() : null), [day, mealType, profile]);
  const when = day === 'yesterday' ? `Yesterday · ${clockLabel(new Date(eatenAt as string))}` : `Today · ${clockLabel(new Date())}`;

  const toConfirm = (d: AIDraft, src: MealSource) => {
    setItems(d.items.map((i) => ({ ...i })));
    setSource(src);
    if (d.meal_type && !opts.mealType) setMealType(d.meal_type);
    setStage('confirm');
    haptics.success();
  };

  const sendText = async (t?: string) => {
    const msg = (t ?? text).trim();
    if (!msg || busy) return;
    if (t) setText(t);
    setBusy(true);
    setErr(null);
    try {
      const d = await apiService.parseMeal(msg);
      toConfirm(d, 'ai');
    } catch (e) {
      setErr(aiError(e, 'text'));
      haptics.error();
    } finally {
      setBusy(false);
    }
  };

  const onPhoto = async (uri: string) => {
    setBusy(true);
    setErr(null);
    setFound(null);
    try {
      const { base64 } = await photoForUpload(uri);
      const d = await apiService.parsePhoto(base64);
      setFound(d.items);
      setTimeout(() => toConfirm(d, 'photo'), 1200);
    } catch (e) {
      setErr(aiError(e, 'photo'));
      haptics.error();
    } finally {
      setBusy(false);
    }
  };

  const onAudio = async (uri: string, format: string) => {
    setBusy(true);
    setErr(null);
    try {
      const b64 = await fileToBase64(uri);
      const d = await apiService.parseVoice(b64, format, lang);
      setTranscript(d.text || null);
      setTimeout(() => toConfirm(d, 'voice'), 900);
    } catch (e) {
      const raw = e instanceof Error ? e.message : '';
      const said = raw.match(/"text"\s*:\s*"([^"]+)"/);
      if (said) setTranscript(said[1]);
      setErr(aiError(e, 'voice'));
      haptics.error();
    } finally {
      setBusy(false);
    }
  };

  const sameAsYesterday = () => {
    const m = yesterday[mealType];
    if (!m) return;
    setItems(itemsFromMeal(m));
    setSource('repeat');
    setStage('confirm');
  };

  const applyTypedFix = () => {
    const r = applyFix(items, fixText, foods);
    if (r.changed) {
      setItems(r.items);
      setFixText('');
      setFixMsg(r.added ? `Added ${r.added}.` : 'Updated.');
      haptics.light();
    } else {
      setFixMsg('Didn’t catch that. Try “change 2 roti to 3” or “remove rice”.');
    }
  };

  const doSave = async () => {
    if (!items.length) {
      setSaveErr('Add at least one item.');
      return;
    }
    await save({ items, source, mealType, eatenAt, editMeal });
  };

  const removeMeal = async () => {
    if (!editMeal) return;
    try {
      await apiService.deleteMeal(editMeal.id);
      haptics.warning();
      const { useMeals } = require('../../store/useMeals');
      await useMeals.getState().refreshToday();
      useUI.getState().bump();
      close();
    } catch {
      setSaveErr("Couldn't remove this meal. Try again.");
    }
  };

  const title = editMeal ? `Edit ${mealLabel(mealType)}` : stage === 'confirm' ? `Check your ${mealLabel(mealType)}` : `Log ${mealLabel(mealType)}`;
  const sub = stage === 'confirm' && !editMeal ? `Found ${items.length} item${items.length === 1 ? '' : 's'} · ${when}` : when;
  const top = stage === 'confirm' ? (H < 860 ? 40 : 96) : 64;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.sheet, { top: top + insets.top * 0.5 }]}>
          <View style={s.handleWrap}>
            <View style={s.handle} />
          </View>
          <View style={s.head}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text accessibilityRole="header" style={s.title} numberOfLines={1}>
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${mealLabel(mealType)}, ${when}. Change meal or day`}
                accessibilityState={{ expanded: whenOpen }}
                onPress={() => setWhenOpen((o) => !o)}
                style={s.subBtn}
                testID="when-toggle"
              >
                <Text style={s.sub} numberOfLines={1}>
                  {sub}
                </Text>
                <Ic name="chevd" color={colors.textMuted} size={16} sw={2.4} />
              </Pressable>
            </View>
            <IconBtn name="close" label="Close" onPress={close} testID="sheet-close" />
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 14, paddingBottom: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {whenOpen ? (
              <View style={s.when}>
                <View style={s.row}>
                  {MEAL_TYPES.map((m) => (
                    <Chip key={m} label={mealLabel(m)} selected={mealType === m} onPress={() => setMealType(m)} height={44} style={{ paddingHorizontal: 12 }} />
                  ))}
                </View>
                {!editMeal ? (
                  <View style={s.row}>
                    <Chip label="Today" selected={day === 'today'} onPress={() => setDay('today')} height={44} />
                    <Chip label="Yesterday" selected={day === 'yesterday'} onPress={() => setDay('yesterday')} height={44} />
                  </View>
                ) : null}
              </View>
            ) : null}

            {stage === 'input' ? (
              <>
                <View style={s.tabs} accessibilityRole="tablist">
                  {TABS.map((t) => {
                    const on = t.key === tab;
                    return (
                      <Pressable
                        key={t.key}
                        testID={`tab-${t.key}`}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                        onPress={() => {
                          setTab(t.key);
                          setErr(null);
                        }}
                        style={[s.tab, on ? { backgroundColor: colors.text } : null]}
                      >
                        <Ic name={t.icon} color={on ? colors.background : colors.text} size={20} sw={2.4} />
                        <Text style={[s.tabText, { color: on ? colors.background : colors.text }]}>{t.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {tab === 'chat' ? (
                  <>
                    <ChatTab
                      text={text}
                      setText={setText}
                      onSend={sendText}
                      busy={busy}
                      foodStyle={profile?.food_style}
                      hasYesterday={!!yesterday[mealType]}
                      onSameAsYesterday={sameAsYesterday}
                      onSearchList={() => {
                        close();
                        router.push('/(tabs)/log-meal');
                      }}
                    />
                    {err ? <Text style={s.err}>{err}</Text> : null}
                  </>
                ) : tab === 'camera' ? (
                  <CameraTab height={H < 860 ? 300 : 380} busy={busy} found={found} error={err} onPhoto={onPhoto} />
                ) : (
                  <VoiceTab lang={lang} setLang={setLang} busy={busy} transcript={transcript} error={err} onAudio={onAudio} />
                )}
              </>
            ) : (
              <>
                <ConfirmCard items={items} onChange={setItems} />
                {fixOpen ? (
                  <View style={s.fixBox}>
                    <TextInput
                      autoFocus
                      value={fixText}
                      onChangeText={setFixText}
                      onSubmitEditing={applyTypedFix}
                      returnKeyType="done"
                      placeholder="change 2 roti to 3"
                      placeholderTextColor={colors.textMuted}
                      style={s.fixInput}
                      accessibilityLabel="Type a fix"
                    />
                    <IconBtn name="check" label="Apply fix" onPress={applyTypedFix} bg={colors.primary} fg="#0D0B09" />
                  </View>
                ) : (
                  <Pressable accessibilityRole="button" onPress={() => setFixOpen(true)} style={s.note} testID="fix-note">
                    <Ic name="edit" color={colors.text} size={18} sw={2.4} />
                    <Text style={s.noteText}>Wrong guess? Tap a number, or type “change 2 roti to 3”.</Text>
                  </Pressable>
                )}
                {fixMsg ? <Text style={s.fixMsg}>{fixMsg}</Text> : null}
                {!editMeal && source !== 'repeat' ? (
                  <LinkBtn
                    title="Start over"
                    color={colors.textMuted}
                    onPress={() => {
                      setStage('input');
                      setFound(null);
                    }}
                  />
                ) : null}
              </>
            )}
          </ScrollView>

          {stage === 'confirm' ? (
            <View style={{ gap: 6, paddingBottom: Math.max(insets.bottom, 4) }}>
              {saveErr ? <Text style={s.err}>{saveErr}</Text> : null}
              <Btn
                testID="check-and-log"
                title={editMeal ? 'Save changes' : day === 'yesterday' ? 'Check and log for yesterday' : 'Check and log · +10 XP'}
                icon="check"
                loading={saving}
                disabled={!items.length}
                onPress={doSave}
                textSize={editMeal || day === 'yesterday' ? 18 : 20}
              />
              {editMeal ? <LinkBtn title="Remove this meal" color={colors.error} onPress={removeMeal} /> : null}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 14,
  },
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 0 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.textMuted, opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, textTransform: 'uppercase', color: colors.text },
  subBtn: { marginTop: 2, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  sub: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  when: { gap: 8, padding: 10, borderRadius: 16, backgroundColor: colors.surface2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface },
  tab: { flex: 1, height: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  tabText: { fontFamily: fonts.bold, fontSize: 16 },
  err: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.error },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.surface2, minHeight: 48 },
  noteText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.text },
  fixBox: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fixInput: { flex: 1, height: 52, borderRadius: 14, borderWidth: 2, borderColor: colors.text, paddingHorizontal: 12, fontFamily: fonts.medium, fontSize: 16, color: colors.text, backgroundColor: colors.field },
  fixMsg: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
});
