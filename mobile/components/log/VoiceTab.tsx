/**
 * Voice logging: tap the big mic, say the meal, tap again. The recording goes to /ai/voice
 * (speech to text, then the same parser as typing). Stops by itself after 30 seconds.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, palette } from '../../constants/theme';
import { haptics } from '../../utils/haptics';
import { audioFormat } from '../../utils/media';
import { Ic } from '../launch/Ic';
import { Card, Chip, Overline } from '../launch/Kit';
import { VoiceBlobs } from '../fun/VoiceBlobs';

export type VoiceLang = 'hinglish' | 'en' | 'hi';
const MAX_MS = 30_000;
const IDLE_BARS = [14, 26, 40, 22, 48, 30, 18, 36, 24, 12];

let audio: any = null;
try {
  audio = require('expo-audio');
} catch {
  audio = null;
}

function useRecorder() {
  // expo-audio hooks; a stub when the module isn't there (tests)
  if (!audio) {
    return { recorder: null as any, state: { isRecording: false, durationMillis: 0, metering: undefined as number | undefined } };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const recorder = audio.useAudioRecorder({ ...audio.RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const state = audio.useAudioRecorderState(recorder, 100);
  return { recorder, state };
}

export function VoiceTab({
  lang,
  setLang,
  busy,
  transcript,
  error,
  onAudio,
}: {
  lang: VoiceLang;
  setLang: (l: VoiceLang) => void;
  busy: boolean;
  transcript: string | null;
  error: string | null;
  onAudio: (uri: string, format: string) => void;
}) {
  const { recorder, state } = useRecorder();
  const [denied, setDenied] = useState(false);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);
  const recording = !!state?.isRecording;
  const timer = useRef<any>(null);

  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!recording) {
      setLevel(0);
      return;
    }
    // metering is in dBFS (about -60 quiet .. 0 loud)
    const db = typeof state.metering === 'number' ? state.metering : -40;
    const v = Math.max(0, Math.min(1, (db + 55) / 50));
    setLevel(v);
    const h = Math.max(8, Math.min(48, Math.round(8 + v * 40)));
    setBars((b) => [...b.slice(1), h]);
  }, [state?.metering, recording]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = async () => {
    if (!recorder || busy) return;
    try {
      const perm = await audio.AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setDenied(true);
        return;
      }
      setDenied(false);
      await audio.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptics.medium();
      timer.current = setTimeout(() => stop(), MAX_MS);
    } catch {
      setDenied(true);
    }
  };

  const stop = async () => {
    clearTimeout(timer.current);
    if (!recorder) return;
    try {
      await recorder.stop();
      haptics.light();
      await audio.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      const uri = recorder.uri;
      if (uri) onAudio(uri, audioFormat(uri));
    } catch {
      // the parent shows an error if nothing comes back
    }
  };

  const label = busy ? 'WORKING IT OUT…' : recording ? 'LISTENING · TAP TO STOP' : 'TAP AND SAY IT';
  return (
    <View style={{ gap: 14 }}>
      <View style={s.micWrap}>
        <View style={s.micStage}>
        <VoiceBlobs level={level} active={recording} />
        <Pressable
          testID="mic"
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop listening' : 'Start talking'}
          accessibilityState={{ busy, disabled: busy }}
          disabled={busy}
          onPress={recording ? stop : start}
          style={s.mic}
        >
          {busy ? (
            <ActivityIndicator color={palette.ink} size="large" />
          ) : (
            <>
              <Ic name="mic" color={palette.ink} size={40} sw={2.4} />
              <View style={s.bars}>
                {(recording ? bars : IDLE_BARS).map((h, i) => (
                  <View key={i} style={[s.bar, { height: h, opacity: recording ? 1 : 0.35 }]} />
                ))}
              </View>
            </>
          )}
        </Pressable>
        </View>
        <Text style={s.state} accessibilityLiveRegion="polite">
          {label}
        </Text>
      </View>
      {denied ? <Text style={s.err}>Microphone access is off. Turn it on in your phone's settings, or type the meal in Chat.</Text> : null}
      {error ? <Text style={s.err}>{error}</Text> : null}
      <Card pad={14}>
        <Overline size={12}>You said</Overline>
        <Text style={s.said}>{transcript ? `“${transcript}”` : '“Do roti, ek katori dal, thoda sa chawal aur ek glass lassi…”'}</Text>
        {!transcript ? <Text style={s.example}>Example. Speak naturally, any mix of Hindi and English.</Text> : null}
      </Card>
      <View style={s.langs} accessibilityRole="radiogroup" accessibilityLabel="Language">
        <Chip label="Hinglish" selected={lang === 'hinglish'} onPress={() => setLang('hinglish')} />
        <Chip label="English" selected={lang === 'en'} onPress={() => setLang('en')} />
        <Chip label="हिंदी" accessibilityLabel="Hindi" selected={lang === 'hi'} onPress={() => setLang('hi')} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  micWrap: { alignItems: 'center', gap: 16, paddingVertical: 8 },
  micStage: { width: 232, height: 196, alignItems: 'center', justifyContent: 'center' },
  mic: {
    width: 148,
    height: 148,
    borderRadius: 52,
    borderWidth: 3,
    borderBottomWidth: 9,
    borderColor: palette.ink,
    borderBottomColor: colors.shadowEdge,
    backgroundColor: palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 48 },
  bar: { width: 6, borderRadius: 3, backgroundColor: palette.ink },
  state: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: 1.7, color: colors.primaryText },
  said: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 29, color: colors.text, marginTop: 8 },
  example: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 6 },
  langs: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  err: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.error, textAlign: 'center' },
});
