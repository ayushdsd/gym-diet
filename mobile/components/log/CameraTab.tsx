/**
 * Photo logging: live camera with sun corner brackets, gallery and flash.
 * The photo is shrunk to ~1024 px and sent to /ai/photo; the foods found show as
 * sun tags on the photo, then the confirm card opens.
 */
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, palette } from '../../constants/theme';
import type { MealItem } from '../../services/api';
import { formatQuantity } from '../../utils/meals';
import { haptics } from '../../utils/haptics';
import { Ic } from '../launch/Ic';
import { Btn } from '../launch/Kit';
import { shortName } from './ConfirmCard';

const TAG_SPOTS = [
  { left: '22%', top: '18%' },
  { left: '47%', top: '12%' },
  { right: '14%', top: '22%' },
  { left: '16%', bottom: '18%' },
  { right: '18%', bottom: '16%' },
  { left: '40%', top: '44%' },
] as const;

export function tagLabel(it: MealItem): string {
  const n = shortName(it.name);
  return it.quantity && it.quantity !== 1 ? `${n} ×${formatQuantity(it.quantity)}` : n;
}

/** The thali drawing from the mockup, shown when there's no camera preview yet. */
export function Thali({ w = 250, h = 172 }: { w?: number; h?: number }) {
  const katori = (x: number, y: number, fill: string) => (
    <View style={{ position: 'absolute', left: x, top: y, width: 58, height: 58, borderRadius: 29, backgroundColor: '#8E8880', borderWidth: 5, borderColor: '#C8C2B9', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: fill }} />
    </View>
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: '#C9C3BA', borderWidth: 8, borderColor: '#BDB7AE' }}>
      {katori(16, 14, '#E2A93B')}
      {katori(88, 4, '#7A2E14')}
      {katori(160, 14, '#F4EBD6')}
      <View style={{ position: 'absolute', left: 36, bottom: 10, width: 80, height: 56, borderRadius: 40, backgroundColor: '#D9A25E' }} />
      <View style={{ position: 'absolute', right: 42, bottom: 12, width: 68, height: 46, borderRadius: 34, backgroundColor: '#F7F3EA' }} />
    </View>
  );
}

function Brackets() {
  const b = { position: 'absolute' as const, width: 30, height: 30, borderColor: palette.sun };
  return (
    <>
      <View style={[b, { left: 16, top: 16, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 8 }]} />
      <View style={[b, { right: 16, top: 16, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 8 }]} />
      <View style={[b, { left: 16, bottom: 16, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 8 }]} />
      <View style={[b, { right: 16, bottom: 16, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 8 }]} />
    </>
  );
}

export function CameraTab({
  height,
  busy,
  found,
  error,
  onPhoto,
}: {
  height: number;
  busy: boolean;
  found: MealItem[] | null;
  error: string | null;
  onPhoto: (uri: string) => void;
}) {
  const cam = useRef<any>(null);
  const [flash, setFlash] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  let CameraView: any = null;
  let useCameraPermissions: any = () => [null, async () => ({ granted: false })];
  try {
    const mod = require('expo-camera');
    CameraView = mod.CameraView;
    useCameraPermissions = mod.useCameraPermissions;
  } catch {
    // no camera module (tests)
  }
  const [perm, requestPerm] = useCameraPermissions();
  const granted = !!perm?.granted;

  const take = async () => {
    if (!cam.current || busy) return;
    haptics.medium();
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.7, skipProcessing: Platform.OS === 'android' ? false : undefined });
      if (pic?.uri) {
        setShot(pic.uri);
        onPhoto(pic.uri);
      }
    } catch {
      // handled by the parent's error text
    }
  };

  const gallery = async () => {
    try {
      const ImagePicker = require('expo-image-picker');
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setShot(res.assets[0].uri);
        onPhoto(res.assets[0].uri);
      }
    } catch {
      // ignore
    }
  };

  const hint = busy
    ? 'Finding the foods on your plate…'
    : found
      ? null
      : error || 'Shoot from above with the whole plate in frame.';

  return (
    <View style={{ gap: 14 }}>
      <View style={[s.view, { height }]} testID="camera-view">
        {shot ? (
          <Image source={{ uri: shot }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Your meal photo" />
        ) : granted && CameraView ? (
          <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" flash={flash ? 'on' : 'off'} onCameraReady={() => setReady(true)} />
        ) : (
          <Thali />
        )}
        <Brackets />
        {found
          ? found.slice(0, TAG_SPOTS.length).map((it, i) => (
              <View key={i} style={[s.tag, TAG_SPOTS[i] as any]}>
                <Text style={s.tagText}>{tagLabel(it)}</Text>
              </View>
            ))
          : null}
        {busy ? (
          <View style={s.busy}>
            <ActivityIndicator color={palette.sun} size="large" />
          </View>
        ) : null}
        {!granted && !shot ? (
          <View style={s.permWrap}>
            <Btn title="Allow camera" icon="cam" onPress={() => requestPerm()} height={52} textSize={18} />
          </View>
        ) : null}
      </View>
      <Text style={s.hint} accessibilityLiveRegion="polite">
        {found ? (
          <>
            <Text style={{ color: colors.text, fontFamily: fonts.heavy }}>
              {found.length} item{found.length === 1 ? '' : 's'} found.
            </Text>{' '}
            Check them on the next step.
          </>
        ) : (
          hint
        )}
      </Text>
      <View style={s.ctrls}>
        <Pressable accessibilityRole="button" accessibilityLabel="Pick from gallery" onPress={gallery} style={s.side}>
          <Ic name="gallery" color={colors.text} size={24} sw={2.2} />
        </Pressable>
        <Pressable
          testID="shutter"
          accessibilityRole="button"
          accessibilityLabel={shot ? 'Retake photo' : 'Take photo'}
          accessibilityState={{ disabled: busy || (!shot && !(granted && ready)) }}
          onPress={() => {
            if (shot) {
              setShot(null);
              return;
            }
            take();
          }}
          disabled={busy}
          style={s.shutter}
        >
          <Ic name={shot ? 'repeat' : 'cam'} color={palette.ink} size={34} sw={2.4} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={flash ? 'Flash on' : 'Flash off'} accessibilityState={{ checked: flash }} onPress={() => setFlash((f) => !f)} style={[s.side, flash ? { backgroundColor: palette.sun } : null]}>
          <Ic name="flash" color={flash ? palette.ink : colors.text} size={24} sw={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  view: { borderRadius: 20, backgroundColor: palette.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tag: { position: 'absolute', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: palette.sun },
  tagText: { fontFamily: fonts.bold, fontSize: 13, color: palette.ink },
  busy: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(13,11,9,0.45)', alignItems: 'center', justifyContent: 'center' },
  permWrap: { position: 'absolute', bottom: 24, left: 40, right: 40 },
  hint: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center' },
  ctrls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  side: { width: 56, height: 56, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  shutter: {
    width: 84,
    height: 84,
    borderRadius: 30,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: palette.ink,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
