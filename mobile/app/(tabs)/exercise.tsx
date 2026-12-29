/**
 * One exercise: 3D (if there is one), video, photos or drawings, the muscle map, steps, tips,
 * swaps for a busy machine, and the credits for every photo, video and text we show.
 *
 * With 3D, the media card gets tabs (3D / Video / Photos) and opens on 3D. The 3D player only runs
 * while its tab is open and on screen; anything that goes wrong with it falls back to the photos.
 * Without 3D the card is exactly as before: video, then photos.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { colors, fonts, isDark, palette } from '../../constants/theme';
import { Card, IconBtn, Overline } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { MuscleMap } from '../../components/coach/MuscleMap';
import { exerciseThumbs } from '../../constants/exerciseThumbs';
import { EmptyState } from '../../components/ui';
import {
  creditLines,
  equipmentLabel,
  Exercise,
  getExercise,
  groupLabel,
  mediaUrl,
  similarExercises,
  TYPES,
} from '../../utils/exercises';
import { haptics } from '../../utils/haptics';
import { ThreeDStage } from '../../components/three-d/ThreeDStage';
import { useExercise3D, useThreeD } from '../../utils/threeD';
import { useProfile } from '../../store/useProfile';

type MediaTab = '3d' | 'video' | 'photos';
// The tab someone picked stays picked on the next exercise page while the app is open.
let preferredTab: MediaTab = '3d';

const TAB_LABEL: Record<MediaTab, { label: string; icon: 'cube' | 'play' | 'gallery' }> = {
  '3d': { label: '3D', icon: 'cube' },
  video: { label: 'Video', icon: 'play' },
  photos: { label: 'Photos', icon: 'gallery' },
};

function MediaTabs({ tabs, tab, onPick }: { tabs: MediaTab[]; tab: MediaTab; onPick: (t: MediaTab) => void }) {
  return (
    <View style={s.tabs} accessibilityRole="tablist">
      {tabs.map((t) => {
        const on = t === tab;
        return (
          <Pressable
            key={t}
            testID={`media-tab-${t}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={TAB_LABEL[t].label}
            onPress={() => {
              if (!on) haptics.selection();
              onPick(t);
            }}
            style={[s.tab, on ? s.tabOn : null]}
          >
            <Ic name={TAB_LABEL[t].icon} color={on ? palette.ink : colors.text} size={15} sw={2.6} />
            <Text style={[s.tabText, on ? { color: palette.ink } : null]}>{TAB_LABEL[t].label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function VideoBlock({ e, width }: { e: Exercise; width: number }) {
  const v = e.video!;
  const [playing, setPlaying] = useState(false);
  // useCaching keeps the clip on the phone after the first play, so it works offline later.
  const player = useVideoPlayer(playing ? { uri: mediaUrl(v.url), useCaching: true } : null, (p) => {
    p.loop = true;
    p.muted = true;
  });
  useEffect(() => {
    if (playing) player.play();
  }, [playing, player]);
  const h = Math.round((width * 9) / 16);
  const vc = e.credits.find((c) => c.kind === 'Video');
  const author = vc?.author;
  return (
    <View style={{ height: h, backgroundColor: palette.ink }}>
      {playing ? (
        <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="contain" nativeControls allowsFullscreen />
      ) : (
        <Pressable
          testID="play-video"
          accessibilityRole="button"
          accessibilityLabel={`Play video, ${v.seconds} seconds`}
          onPress={() => {
            haptics.light();
            setPlaying(true);
          }}
          style={{ flex: 1 }}
        >
          <Image source={{ uri: mediaUrl(v.poster) }} placeholder={exerciseThumbs[e.id]} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="disk" transition={150} />
          <View style={s.shade} />
          <View style={s.play}>
            <Ic name="play" color={palette.ink} size={26} sw={2} />
          </View>
          <Text style={s.vidLabel}>REAL GYM VIDEO · 0:{String(v.seconds).padStart(2, '0')}</Text>
        </Pressable>
      )}
      {author && !playing ? (
        <View style={s.tag} pointerEvents="none">
          <Text style={s.tagText}>© {author} · {vc?.license}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Photos({ e, width }: { e: Exercise; width: number }) {
  if (!e.photos.length) return null;
  const many = e.photos.length > 1;
  const w = many ? Math.round(width * 0.62) : width;
  const credit = e.credits.find((c) => c.kind === 'Photo' || c.kind === 'Drawing');
  return (
    <View style={{ backgroundColor: palette.white }}>
      <ScrollView horizontal={many} scrollEnabled={many} showsHorizontalScrollIndicator={false} snapToInterval={w} decelerationRate="fast">
        {e.photos.map((p, i) => (
          <View key={p} style={[{ width: w, height: 200, padding: 8 }, i > 0 ? { borderLeftWidth: 2, borderLeftColor: '#E6DCCF' } : null]}>
            <Image
              source={{ uri: mediaUrl(p) }}
              placeholder={i === 0 ? exerciseThumbs[e.id] : undefined}
              style={{ flex: 1 }}
              contentFit="contain"
              cachePolicy="disk"
              transition={150}
              accessibilityLabel={`${e.name}, picture ${i + 1} of ${e.photos.length}`}
            />
            {many ? <Text style={s.step}>{i + 1}</Text> : null}
          </View>
        ))}
      </ScrollView>
      {credit ? (
        <View style={s.photoFoot}>
          <Text style={s.photoCredit} numberOfLines={1}>
            {credit.kind === 'Drawing' ? 'Drawings' : 'Photos'} © {credit.author} · {credit.license}
          </Text>
          {many ? <Text style={s.swipe}>SWIPE</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

export default function ExerciseScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = getExercise(id);
  const { width, height: screenH } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [id]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/coach'));

  const x3d = useExercise3D(e?.id);
  const initThreeD = useThreeD((st) => st.init);
  useEffect(() => {
    initThreeD();
  }, [initThreeD]);
  const gender = useProfile((st) => st.profile?.gender);
  const [tab, setTab] = useState<MediaTab>(preferredTab);

  // The player draws only while it can be seen: this screen focused, the app open, the stage on screen.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);
  const media = useRef({ top: 0, height: 0 });
  const [onScreen, setOnScreen] = useState(true);
  const checkOnScreen = (y: number) => {
    const { top, height } = media.current;
    const seen = top + height > y + 40 && top < y + screenH - 80;
    setOnScreen((cur) => (cur === seen ? cur : seen));
  };

  if (!e) {
    return (
      <SafeAreaView style={s.screen} edges={['top']}>
        <View style={{ padding: 16, gap: 16 }}>
          <IconBtn name="back" label="Back" onPress={back} />
          <EmptyState title="Exercise not found" message="It may have been removed in an update." />
        </View>
      </SafeAreaView>
    );
  }

  const mediaW = Math.min(width, 600) - 32 - 4;
  const tabs: MediaTab[] = x3d ? ['3d', ...(e.video ? (['video'] as const) : []), ...(e.photos.length ? (['photos'] as const) : [])] : [];
  const shownTab: MediaTab | null = tabs.length ? (tabs.includes(tab) ? tab : tabs[0]) : null;
  const pickTab = (t: MediaTab) => {
    preferredTab = t;
    setTab(t);
  };
  const swaps = similarExercises(e);
  const type = TYPES.find((t) => t.key === e.type)?.label ?? 'Strength';
  const credits = creditLines(e);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        ref={scroller}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}
        scrollEventThrottle={100}
        onScroll={(ev: NativeSyntheticEvent<NativeScrollEvent>) => checkOnScreen(ev.nativeEvent.contentOffset.y)}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <IconBtn name="back" label="Back" onPress={back} testID="exercise-back" />
        </View>
        <View>
          <Overline>
            {groupLabel(e.group)} · {type}
          </Overline>
          <Text accessibilityRole="header" style={s.h1}>
            {e.name}
          </Text>
          {e.aliases.length ? <Text style={s.also}>Also: {e.aliases.slice(0, 4).join(', ')}</Text> : null}
        </View>

        <View
          style={s.mediaCard}
          onLayout={(ev: LayoutChangeEvent) => {
            media.current = { top: ev.nativeEvent.layout.y, height: ev.nativeEvent.layout.height };
          }}
        >
          {shownTab ? <MediaTabs tabs={tabs} tab={shownTab} onPick={pickTab} /> : null}
          {shownTab === '3d' && x3d ? (
            <>
              <ThreeDStage
                e={e}
                x3d={x3d}
                width={mediaW}
                visible={focused && active && onScreen}
                defaultSex={gender === 'female' ? 'female' : 'male'}
              />
              <View style={s.photoFoot}>
                <Text style={s.photoCredit} numberOfLines={1}>
                  3D: TalktoFit 3D Exercises · MIT
                </Text>
                <Text style={s.swipe}>{x3d.mistakes.length ? 'TAP A MISTAKE' : 'DRAG TO TURN'}</Text>
              </View>
            </>
          ) : shownTab === 'video' ? (
            <VideoBlock e={e} width={mediaW} />
          ) : shownTab === 'photos' ? (
            <Photos e={e} width={mediaW} />
          ) : (
            <>
              {e.video ? <VideoBlock e={e} width={mediaW} /> : null}
              {e.video && e.photos.length ? <View style={{ height: 2, backgroundColor: palette.ink }} /> : null}
              <Photos e={e} width={mediaW} />
            </>
          )}
        </View>

        <View style={s.tags}>
          <View style={[s.tagPill, { backgroundColor: palette.orange, borderColor: palette.ink }]}>
            <Text style={[s.tagPillText, { color: palette.ink }]}>{groupLabel(e.group)}</Text>
          </View>
          {e.equipment.map((q) => (
            <View key={q} style={s.tagPill}>
              <Text style={s.tagPillText}>{equipmentLabel(q)}</Text>
            </View>
          ))}
          <View style={s.tagPill}>
            <Text style={s.tagPillText}>{type}</Text>
          </View>
        </View>

        {e.map.primary.length || e.map.secondary.length ? (
          <Card pad={14}>
            <Text style={s.h2}>Muscles</Text>
            <View style={s.musclesRow}>
              <View style={{ flex: 1, gap: 6, paddingTop: 6 }}>
                {e.muscles.map((m) => (
                  <View key={m} style={s.legend}>
                    <View style={[s.dot, { backgroundColor: palette.orange }]} />
                    <Text style={s.legendMain}>{m}</Text>
                  </View>
                ))}
                {e.secondary.map((m) => (
                  <View key={m} style={s.legend}>
                    <View style={[s.dot, { backgroundColor: palette.sun }]} />
                    <Text style={s.legendSub}>{m}</Text>
                  </View>
                ))}
                <Text style={s.key}>Orange works most{e.secondary.length ? ', yellow helps' : ''}.</Text>
              </View>
              <MuscleMap primary={e.map.primary} secondary={e.map.secondary} height={190} />
            </View>
          </Card>
        ) : null}

        {e.steps.length ? (
          <Card pad={14}>
            <Text style={s.h2}>How to do it</Text>
            {e.steps.map((t, i) => (
              <View key={i} style={s.stepRow}>
                <View style={s.num}>
                  <Text style={s.numText}>{i + 1}</Text>
                </View>
                <Text style={s.stepText}>{t}</Text>
              </View>
            ))}
            {e.tips.length ? (
              <View style={s.tips}>
                <Text style={s.tipsHead}>TIPS</Text>
                {e.tips.map((t, i) => (
                  <Text key={i} style={s.tipText}>
                    • {t}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}

        {swaps.length ? (
          <View style={{ gap: 10 }}>
            <Text style={s.h2}>Machine busy? Try</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
              {swaps.map((x) => (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Swap to ${x.name}`}
                  onPress={() => router.push({ pathname: '/(tabs)/exercise', params: { id: String(x.id) } })}
                  style={({ pressed }) => [s.swap, pressed ? { opacity: 0.7 } : null]}
                >
                  <View style={s.swapImg}>
                    <Image source={exerciseThumbs[x.id]} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  </View>
                  <Text style={s.swapName} numberOfLines={2}>
                    {x.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={s.credits} testID="exercise-credits">
          <Overline size={11}>Credits</Overline>
          {credits.map((c) => (
            <Text key={`${c.author}${c.license}`} style={s.credit}>
              <Text style={s.creditKind}>{c.kinds}: </Text>
              {c.author}, via{' '}
              <Text style={s.u} onPress={() => Linking.openURL(c.source)} accessibilityRole="link">
                wger.de
              </Text>
              , licensed{' '}
              <Text style={s.u} onPress={() => Linking.openURL(c.licenseUrl)} accessibilityRole="link">
                {c.license}
              </Text>
            </Text>
          ))}
          <Text style={s.credit}>
            {x3d ? (
              <>
                <Text style={s.creditKind}>3D: </Text>TalktoFit 3D Exercises by Mustafa Cihat Aykaş, gym machines by devteamdrew (gym3d), MIT licence.{' '}
              </>
            ) : null}
            {e.stepsFrom === 'free-exercise-db' && e.steps.length ? (
              <>
                <Text style={s.creditKind}>Steps: </Text>free-exercise-db, public domain.{' '}
              </>
            ) : null}
            Photos resized, videos shortened and muted.{' '}
            <Text style={s.u} onPress={() => router.push('/(tabs)/credits')} accessibilityRole="link" testID="all-credits">
              All credits & licences
            </Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  h1: { fontFamily: fonts.display, fontSize: 38, lineHeight: 44, textTransform: 'uppercase', color: colors.text, marginTop: 4 },
  h2: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, textTransform: 'uppercase', color: colors.text },
  also: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted, marginTop: 2 },
  tabs: {
    flexDirection: 'row',
    gap: 6,
    padding: 6,
    backgroundColor: isDark ? colors.surfaceRaised : palette.paper2,
    borderBottomWidth: 2,
    borderBottomColor: isDark ? colors.inkLine : palette.ink,
  },
  tab: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: isDark ? colors.inkLine : palette.ink,
    backgroundColor: colors.surface,
  },
  tabOn: { backgroundColor: palette.sun, borderColor: palette.ink },
  tabText: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text },
  mediaCard: {
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: isDark ? colors.inkLine : palette.ink,
    borderBottomColor: colors.shadowEdge,
    overflow: 'hidden',
    backgroundColor: palette.white,
  },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(13,11,9,0.25)' },
  play: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -38,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: palette.orange,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  vidLabel: { position: 'absolute', left: 12, bottom: 10, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.6, color: palette.white },
  tag: { position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(13,11,9,0.65)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  tagText: { fontFamily: fonts.semibold, fontSize: 10, color: '#EADFD3' },
  step: { position: 'absolute', left: 8, top: 8, fontFamily: fonts.display, fontSize: 16, color: palette.ink },
  photoFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 2, borderTopColor: palette.ink, backgroundColor: palette.paper2, paddingHorizontal: 12, paddingVertical: 7 },
  photoCredit: { flex: 1, fontFamily: fonts.semibold, fontSize: 11, color: '#5C5047' },
  swipe: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 0.8, color: palette.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagPill: { height: 30, paddingHorizontal: 10, borderRadius: 8, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, justifyContent: 'center' },
  tagPillText: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text },
  musclesRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 3, borderWidth: 1.5, borderColor: palette.ink },
  legendMain: { fontFamily: fonts.heavy, fontSize: 14, color: colors.text },
  legendSub: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  key: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 6 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 10 },
  num: { minWidth: 28, height: 28, borderRadius: 8, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.display, fontSize: 16, color: colors.background },
  stepText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.text },
  tips: { marginTop: 14, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: colors.line, backgroundColor: isDark ? '#2A1A12' : '#FFE9DF', gap: 4 },
  tipsHead: { fontFamily: fonts.heavy, fontSize: 12, letterSpacing: 1, color: colors.primaryText },
  tipText: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
  swap: {
    width: 128,
    padding: 6,
    paddingBottom: 8,
    borderRadius: 14,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: colors.surface,
  },
  swapImg: { height: 84, borderRadius: 8, overflow: 'hidden', backgroundColor: palette.white },
  swapName: { fontFamily: fonts.heavy, fontSize: 13, lineHeight: 17, color: colors.text, marginTop: 6, textAlign: 'center' },
  credits: { marginTop: 6, paddingTop: 14, borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.divider, gap: 6 },
  credit: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: colors.textMuted },
  creditKind: { fontFamily: fonts.heavy, color: colors.text },
  u: { textDecorationLine: 'underline', color: colors.text },
});
