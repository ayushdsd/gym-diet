/**
 * Every author and licence for the exercise photos, drawings, videos, text and 3D, plus the
 * open-source body map. Required by the CC BY-SA and MIT licences the media is shared under.
 */
import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts } from '../../constants/theme';
import { Card, IconBtn, ScreenHead } from '../../components/launch/Kit';
import { Ic } from '../../components/launch/Ic';
import { creditLines, EXERCISES } from '../../utils/exercises';
import { MIT_NOTICES, MIT_TEXT } from '../../components/three-d/licences';
import { useThreeDCount } from '../../utils/threeD';

export default function Credits() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const w = q.trim().toLowerCase();
    return w ? EXERCISES.filter((e) => e.name.toLowerCase().includes(w) || e.credits.some((c) => c.author.toLowerCase().includes(w))) : EXERCISES;
  }, [q]);
  const authors = useMemo(() => new Set(EXERCISES.flatMap((e) => e.credits.map((c) => c.author))).size, []);
  const count3d = useThreeDCount();
  const [licence, setLicence] = useState(false);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <FlatList
        data={list}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <IconBtn name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/coach'))} />
            <ScreenHead over={`${authors} contributors`} title="Credits" />
            <Card pad={14}>
              <Text style={s.p}>
                Exercise photos, drawings, videos and descriptions come from the{' '}
                <Text style={s.u} onPress={() => Linking.openURL('https://wger.de')}>
                  wger.de
                </Text>{' '}
                community and are used under Creative Commons licences (CC BY-SA, CC BY or CC0). We resized the pictures,
                shortened and muted the videos, and split descriptions into steps. Changed versions are shared under the same licence.
              </Text>
              <Text style={[s.p, { marginTop: 8 }]}>
                Body map shapes:{' '}
                <Text style={s.u} onPress={() => Linking.openURL('https://github.com/HichamELBSI/react-native-body-highlighter')}>
                  react-native-body-highlighter
                </Text>{' '}
                by ELABBASSI Hicham, MIT licence.
              </Text>
              <Text style={[s.p, { marginTop: 8 }]}>
                Many step-by-step instructions:{' '}
                <Text style={s.u} onPress={() => Linking.openURL('https://github.com/yuhonas/free-exercise-db')}>
                  free-exercise-db
                </Text>
                , public domain (text only).
              </Text>
            </Card>
            {count3d ? (
              <Card pad={14}>
                <Text style={s.name}>3D exercises</Text>
                {MIT_NOTICES.map((n) => (
                  <Text key={n.who} style={[s.p, { marginTop: 6 }]}>
                    {n.what}:{' '}
                    <Text style={s.u} onPress={() => Linking.openURL(n.url)}>
                      {n.who}
                    </Text>
                    , {n.copyright}. MIT licence.
                  </Text>
                ))}
                <Pressable accessibilityRole="button" onPress={() => setLicence(!licence)} hitSlop={8} testID="mit-licence">
                  <Text style={[s.p, s.u, { marginTop: 8 }]}>{licence ? 'Hide' : 'Show'} the MIT licence</Text>
                </Pressable>
                {licence
                  ? MIT_TEXT.map((t) => (
                      <Text key={t.slice(0, 20)} style={[s.line, { marginTop: 6 }]}>
                        {t}
                      </Text>
                    ))
                  : null}
              </Card>
            ) : null}
            <View style={s.search}>
              <Ic name="search" color={colors.textMuted} size={20} sw={2.4} />
              <TextInput value={q} onChangeText={setQ} placeholder="Search exercise or author" placeholderTextColor={colors.textMuted} style={s.input} accessibilityLabel="Search credits" />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.item}>
            <Text style={s.name}>{item.name}</Text>
            {creditLines(item).map((c) => (
              <Text key={c.author + c.license} style={s.line}>
                {c.kinds}: {c.author} ·{' '}
                <Text style={s.u} onPress={() => Linking.openURL(c.licenseUrl)}>
                  {c.license}
                </Text>{' '}
                ·{' '}
                <Text style={s.u} onPress={() => Linking.openURL(c.source)}>
                  source
                </Text>
              </Text>
            ))}
          </View>
        )}
        initialNumToRender={15}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  p: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
  u: { textDecorationLine: 'underline' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.field },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, paddingVertical: 10 },
  item: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: colors.divider, gap: 2 },
  name: { fontFamily: fonts.heavy, fontSize: 15, color: colors.text },
  line: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.textMuted },
});
