import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fonts, palette } from '../../constants/theme';
import { Btn, IconBtn, LinkBtn } from './Kit';

export const ONB_TOTAL = 6;

/** Onboarding frame: segmented progress, big Anton title, body pinned above the button. */
export function OnbShell({
  step,
  title,
  sub,
  children,
  cta = 'Continue',
  onCta,
  ctaDisabled,
  loading,
  cta2,
  onCta2,
  back = true,
  error,
}: {
  step: number;
  title: string;
  sub: string;
  children: React.ReactNode;
  cta?: string;
  onCta: () => void;
  ctaDisabled?: boolean;
  loading?: boolean;
  cta2?: string;
  onCta2?: () => void;
  back?: boolean;
  error?: string | null;
}) {
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        {step ? (
          <View style={s.top}>
            {back ? <IconBtn name="back" label="Back" onPress={() => router.back()} /> : <View style={{ width: 48 }} />}
            <View style={s.segs} accessible accessibilityLabel={`Step ${step} of ${ONB_TOTAL}`}>
              {Array.from({ length: ONB_TOTAL }, (_, i) => (
                <View key={i} style={[s.seg, { backgroundColor: i < step ? palette.orange : colors.track }]} />
              ))}
            </View>
            <Text style={s.count}>
              {step}/{ONB_TOTAL}
            </Text>
          </View>
        ) : null}
        <Text accessibilityRole="header" style={s.title}>
          {title}
        </Text>
        <Text style={s.sub}>{sub}</Text>
        <View style={{ flex: 1, minHeight: 12 }} />
        {children}
        <View style={{ gap: 6, marginTop: 20 }}>
          {error ? <Text style={s.err}>{error}</Text> : null}
          <Btn title={cta} onPress={onCta} disabled={ctaDisabled} loading={loading} testID="onb-cta" />
          {cta2 ? <LinkBtn title={cta2} onPress={onCta2} testID="onb-cta2" /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wrap: { flexGrow: 1, paddingTop: 16, paddingHorizontal: 20, paddingBottom: 20 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  segs: { flex: 1, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 6, borderRadius: 3 },
  count: { fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted, minWidth: 34, textAlign: 'right' },
  title: { marginTop: 28, fontFamily: fonts.display, fontSize: 44, lineHeight: 50, textTransform: 'uppercase', color: colors.text },
  sub: { marginTop: 12, fontFamily: fonts.medium, fontSize: 16, lineHeight: 24, color: colors.textMuted },
  err: { fontFamily: fonts.semibold, fontSize: 14, color: colors.error, textAlign: 'center' },
});
