import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library";
import { captureRef } from "react-native-view-shot";
import { colors, fonts, palette } from "../constants/theme";
import { apiService, Badge, Board, Consistency, GamificationProfile, StreakSummary } from "../services/api";
import { useProfile } from "../store/useProfile";
import { Btn, IconBtn, Switch } from "../components/launch/Kit";
import { Ic } from "../components/launch/Ic";
import { bestBadge, CARD_H, CARD_W, ShareCard, ShareData, ShareKind } from "../components/share/ShareCards";
import { haptics } from "../utils/haptics";

const STYLES: { kind: ShareKind; label: string; swatch: string[] }[] = [
  { kind: "photo", label: "Week recap on photo", swatch: ["#B5602B", palette.ink] },
  { kind: "recap", label: "Week recap", swatch: [palette.ink] },
  { kind: "badge", label: "Badge", swatch: [palette.paper] },
  { kind: "level", label: "Level", swatch: [palette.orange] },
  { kind: "streak", label: "Streak", swatch: [palette.sun] },
];

export default function Share() {
  const profile = useProfile((s) => s.profile);
  const [kind, setKind] = useState<ShareKind>("recap");
  const [photo, setPhoto] = useState<string | null>(null);
  const [week, setWeek] = useState<Consistency["last_week"] | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [streak, setStreak] = useState<StreakSummary | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [gam, setGam] = useState<GamificationProfile | null>(null);
  const [busy, setBusy] = useState<"share" | "save" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cardRef = useRef<View>(null);

  useEffect(() => {
    if (!profile) useProfile.getState().load();
    apiService.getConsistency().then((c) => setWeek(c.last_week)).catch(() => {});
    apiService.getBoard().then(setBoard).catch(() => {});
    apiService.getStreak().then(setStreak).catch(() => {});
    apiService.getBadges().then((r) => setBadges(r.badges)).catch(() => {});
    apiService.getGamificationProfile().then(setGam).catch(() => {});
  }, []);

  const data: ShareData = useMemo(
    () => ({
      name: (profile?.display_name || "").split(" ")[0] || "Me",
      gym: profile?.gym?.name || board?.gym?.name || null,
      week: week
        ? { start: week.start, end: week.end, days: week.days.map((d) => d.protein_hit), proteinDays: week.protein_days, loggedDays: week.logged_days }
        : null,
      rank: board && !board.opted_out ? board.me?.rank ?? null : null,
      streak: streak?.current_streak ?? gam?.current_streak ?? 0,
      bands: streak ? Math.floor(streak.current_streak / 7) : 0,
      badge: bestBadge(badges),
      level: gam?.current_level ?? profile?.level ?? 1,
      xp: gam?.total_xp ?? 0,
    }),
    [profile, board, week, streak, badges, gam]
  );

  const available = (k: ShareKind) => (k === "badge" ? !!data.badge : k === "streak" ? data.streak > 0 : true);

  const pickPhoto = async (): Promise<boolean> => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [9, 16], quality: 0.85 });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setPhoto(res.assets[0].uri);
      return true;
    }
    return false;
  };

  const togglePhoto = async (on: boolean) => {
    if (!on) return setKind("recap");
    if (photo || (await pickPhoto())) setKind("photo");
  };

  const capture = async () => {
    // 1080 x 1920 on Android (px); on web the library returns a data URI
    return captureRef(cardRef, { format: "png", quality: 1, width: 1080, height: 1920, result: "tmpfile" });
  };

  const share = async (where: string) => {
    setBusy("share");
    setMsg(null);
    try {
      const uri = await capture();
      if (Platform.OS === "web" || !(await Sharing.isAvailableAsync())) {
        setMsg("Sharing isn't available here. Save the image instead.");
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: `Share to ${where}`, UTI: "public.png" });
    } catch {
      setMsg("Couldn't make the image. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    setMsg(null);
    try {
      const uri = await capture();
      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = uri;
        a.download = "my-week.png";
        a.click();
        setMsg("Saved.");
        return;
      }
      const perm = await MediaLibrary.requestPermissionsAsync(true, ["photo"]);
      if (!perm.granted) {
        setMsg("Allow photo access in Settings to save images.");
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      haptics.success();
      setMsg("Saved to your photos.");
    } catch {
      setMsg("Couldn't save the image. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const sc = 0.5;
  return (
    <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={s.wrap}>
        <View style={s.head}>
          <IconBtn name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/you"))} />
          <Text accessibilityRole="header" style={s.title}>
            Share your week
          </Text>
        </View>

        <View style={{ alignItems: "center" }}>
          <View style={[s.preview, { width: CARD_W * sc, height: CARD_H * sc }]} accessible accessibilityLabel="Card preview">
            <View style={{ width: CARD_W, height: CARD_H, transform: [{ scale: sc }], transformOrigin: "top left" } as any}>
              <ShareCard ref={cardRef} kind={kind} data={data} photoUri={photo} />
            </View>
          </View>
        </View>

        <View style={s.pick} accessibilityRole="radiogroup" accessibilityLabel="Card style">
          {STYLES.map((st) => {
            const sel = st.kind === kind;
            const ok = available(st.kind);
            return (
              <Pressable
                key={st.kind}
                testID={`style-${st.kind}`}
                accessibilityRole="radio"
                accessibilityLabel={ok ? st.label : `${st.label}, not unlocked yet`}
                accessibilityState={{ selected: sel, disabled: !ok }}
                disabled={!ok}
                onPress={() => {
                  haptics.selection?.();
                  if (st.kind === "photo" && !photo) togglePhoto(true);
                  else setKind(st.kind);
                }}
                style={[s.sw, sel ? s.swSel : null, { opacity: ok ? 1 : 0.35 }]}
              >
                <View style={[StyleSheet.absoluteFill, { borderRadius: 7, overflow: "hidden" }]}>
                  {st.swatch.map((c, i) => (
                    <View key={i} style={{ flex: 1, backgroundColor: c }} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>

        {kind === "photo" || kind === "recap" ? (
          <View style={s.photoRow}>
            <Ic name="image" color={colors.text} size={22} sw={2.2} />
            <Pressable style={{ flex: 1 }} onPress={kind === "photo" ? pickPhoto : undefined} disabled={kind !== "photo"} accessibilityRole={kind === "photo" ? "button" : undefined}>
              <Text style={s.photoText}>Use my gym photo</Text>
              {kind === "photo" ? <Text style={s.photoSub}>{photo ? "Tap to change it" : "Pick a photo"}</Text> : null}
            </Pressable>
            <Switch value={kind === "photo"} onChange={togglePhoto} label="Use my gym photo" testID="photo-switch" />
          </View>
        ) : null}

        <View style={{ flex: 1, minHeight: 8 }} />
        {msg ? <Text style={s.msg}>{msg}</Text> : null}
        <Btn title="Instagram story" icon="share" textSize={17} onPress={() => share("Instagram")} loading={busy === "share"} disabled={!!busy} testID="share-insta" />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn title="WhatsApp status" kind="outline" icon="share" textSize={17} onPress={() => share("WhatsApp")} disabled={!!busy} style={{ flex: 1 }} testID="share-wa" />
          <IconBtn name="download" label="Save image" size={56} onPress={save} testID="share-save" />
        </View>
        <Text style={s.note}>Cards never show weight or calories eaten.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  wrap: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, textTransform: "uppercase", color: colors.text },
  preview: { borderRadius: 16, overflow: "hidden", borderWidth: 2, borderColor: colors.line, borderBottomWidth: 6, borderBottomColor: colors.shadowEdge },
  pick: { flexDirection: "row", gap: 8, justifyContent: "center" },
  sw: { width: 48, height: 64, borderRadius: 10, borderWidth: 2, borderColor: colors.line },
  swSel: { borderWidth: 3, borderColor: colors.text, outlineWidth: 3, outlineColor: palette.orange, outlineOffset: 2, outlineStyle: "solid" } as any,
  photoRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  photoText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  photoSub: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  msg: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },
  note: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, textAlign: "center" },
});
