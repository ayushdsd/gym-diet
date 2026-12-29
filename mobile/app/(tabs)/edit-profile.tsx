/**
 * Edit profile: photo, name, login email and the body numbers behind the targets.
 * The photo saves as soon as it's picked; everything else waits for Save.
 */
import React, { useCallback, useState } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { colors, fonts, palette, type } from "../../constants/theme";
import { apiErrorCode, apiService, UserProfile } from "../../services/api";
import { useProfile } from "../../store/useProfile";
import { goBack } from "../../navigation/goBack";
import { avatarForUpload, canUseCamera, pickAvatar } from "../../utils/avatar";
import { haptics } from "../../utils/haptics";
import { Btn, Card, Chip, IconBtn, LinkBtn, Overline, ScreenHead } from "../../components/launch/Kit";
import { Dialog } from "../../components/launch/Dialog";
import { Ic } from "../../components/launch/Ic";
import { MemberAvatar } from "../../components/launch/MemberAvatar";
import { InlineBanner, Skeleton, TextField } from "../../components/ui";

type Form = { name: string; gender: "male" | "female" | null; age: string; height: string; weight: string };
type NumKey = "age" | "height" | "weight";

const LIMITS: Record<NumKey, { min: number; max: number; label: string; unit: string }> = {
  age: { min: 13, max: 120, label: "Age", unit: "yrs" },
  height: { min: 100, max: 250, label: "Height", unit: "cm" },
  weight: { min: 30, max: 300, label: "Weight", unit: "kg" },
};
const NUMS: NumKey[] = ["age", "height", "weight"];

const formOf = (p: UserProfile): Form => ({
  name: p.display_name,
  gender: p.gender,
  age: p.age ? String(p.age) : "",
  height: p.height ? String(p.height) : "",
  weight: p.weight ? String(p.weight) : "",
});

function joined(iso?: string | null): string | null {
  if (!iso) return null;
  const [y, m] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return months[m - 1] ? `${months[m - 1]} ${y}` : null;
}

export default function EditProfile() {
  const profile = useProfile((p) => p.profile);
  const [form, setForm] = useState<Form | null>(profile ? formOf(profile) : null);
  const [recalc, setRecalc] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [msg, setMsg] = useState<{ about: "photo" | "form"; tone: "success" | "error"; text: string; settings?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  // Tab pages stay mounted: start from the saved profile each time this one opens
  useFocusEffect(
    useCallback(() => {
      const p = useProfile.getState().profile;
      if (p) setForm(formOf(p));
      setErrors({});
      setMsg(null);
      setRecalc(true);
    }, [profile?.id])
  );

  const saved = profile ? formOf(profile) : null;
  const bodyChanged = !!form && !!saved && (form.gender !== saved.gender || NUMS.some((k) => form[k] !== saved[k]));
  const dirty = !!form && !!saved && (bodyChanged || form.name.trim() !== saved.name);

  const leave = useCallback(() => {
    if (dirty) setLeaving(true);
    else goBack("/(tabs)/you");
  }, [dirty]);

  useFocusEffect(
    useCallback(() => {
      if (!dirty) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setLeaving(true);
        return true;
      });
      return () => sub.remove();
    }, [dirty])
  );

  if (!profile || !form || !saved) {
    return (
      <SafeAreaView style={s.screen} edges={["top"]}>
        <View style={{ padding: 16, gap: 16 }}>
          <IconBtn name="back" label="Back" onPress={() => goBack("/(tabs)/you")} />
          <Skeleton height={300} />
        </View>
      </SafeAreaView>
    );
  }

  const set = (patch: Partial<Form>) => {
    setForm((f) => (f ? { ...f, ...patch } : f));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
    setMsg(null);
  };

  const photo = async (from: "camera" | "library") => {
    setSheet(false);
    setMsg(null);
    // Let the sheet close first: phones can't open the camera over a closing window
    await new Promise((r) => setTimeout(r, 350));
    const picked = await pickAvatar(from);
    if (picked === "cancelled") return;
    if (picked === "denied") {
      setMsg({ about: "photo", tone: "error", text: "Camera access is off for Spotter. Turn it on in your phone's settings, or choose a photo instead.", settings: true });
      return;
    }
    if (picked === "failed") {
      setMsg({ about: "photo", tone: "error", text: "Couldn't open that photo. Try another one." });
      return;
    }
    setUploading(picked.uri);
    try {
      const p = await apiService.uploadAvatar(await avatarForUpload(picked.uri));
      useProfile.getState().setProfile(p);
      haptics.success();
      setMsg({ about: "photo", tone: "success", text: "Looking good. Your photo is updated." });
    } catch (e) {
      const code = apiErrorCode(e);
      setMsg({
        about: "photo",
        tone: "error",
        text:
          code === "bad_image" || code === "file_too_large"
            ? "That file can't be used. Try a different photo."
            : code === "too_many_requests"
              ? "That's a lot of photo changes. Try again in an hour."
              : "Couldn't upload your photo. Check your internet and try again.",
      });
    } finally {
      setUploading(null);
    }
  };

  const removePhoto = async () => {
    setSheet(false);
    setMsg(null);
    try {
      useProfile.getState().setProfile(await apiService.removeAvatar());
      setMsg({ about: "photo", tone: "success", text: "Photo removed." });
    } catch {
      setMsg({ about: "photo", tone: "error", text: "Couldn't remove your photo. Try again." });
    }
  };

  const save = async () => {
    const bad: Partial<Record<keyof Form, string>> = {};
    if (!form.name.trim()) bad.name = "Add your name";
    for (const k of NUMS) {
      if (form[k] === saved[k]) continue;
      const n = Number(form[k]);
      if (!/^\d+$/.test(form[k]) || n < LIMITS[k].min || n > LIMITS[k].max) bad[k] = `${LIMITS[k].min} to ${LIMITS[k].max}`;
    }
    setErrors(bad);
    if (Object.values(bad).some(Boolean)) {
      haptics.error();
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      let p = profile;
      if (form.name.trim() !== saved.name) p = await apiService.updateSettings({ display_name: form.name.trim() });
      if (bodyChanged) {
        const body: Parameters<typeof apiService.updateBody>[0] = { recalculate_targets: recalc };
        if (form.gender && form.gender !== saved.gender) body.gender = form.gender;
        for (const k of NUMS) if (form[k] !== saved[k]) body[k] = Number(form[k]);
        p = await apiService.updateBody(body);
      }
      useProfile.getState().setProfile(p);
      setForm(formOf(p));
      haptics.success();
      setMsg({
        about: "form",
        tone: "success",
        text: bodyChanged && recalc ? `Saved. Your targets are now ${p.targets.protein} g protein and ${p.targets.calories.toLocaleString("en-IN")} calories.` : "Profile saved.",
      });
    } catch {
      haptics.error();
      setMsg({ about: "form", tone: "error", text: "Couldn't save your profile. Check your internet and try again." });
    } finally {
      setSaving(false);
    }
  };

  const since = joined(profile.member_since);
  // Shown next to what it's about: under the photo, or right above Save
  const banner = msg ? (
    <View accessibilityLiveRegion="polite">
      <InlineBanner tone={msg.tone} message={msg.text} />
      {msg.settings ? <LinkBtn title="Open phone settings" onPress={() => Linking.openSettings()} /> : null}
    </View>
  ) : null;
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={s.head}>
            <IconBtn name="back" label="Back" onPress={leave} testID="edit-profile-back" />
            <View style={{ flex: 1 }}>
              <ScreenHead over="You" title="Edit profile" size={34} />
            </View>
          </View>

          <View style={s.photoWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={profile.avatar_url ? "Change your profile photo" : "Add a profile photo"}
              accessibilityState={{ busy: !!uploading }}
              disabled={!!uploading}
              onPress={() => setSheet(true)}
              testID="edit-photo"
            >
              <MemberAvatar url={uploading ?? profile.avatar_url} initials={profile.initials} bg={colors.violet} fg={colors.onViolet} size={116} border={colors.line} testID="edit-avatar" />
              {uploading ? (
                <View style={s.busy}>
                  <ActivityIndicator color={palette.sun} size="large" />
                </View>
              ) : (
                <View style={s.camBadge}>
                  <Ic name="cam" color={palette.ink} size={20} sw={2.4} />
                </View>
              )}
            </Pressable>
            <Text style={s.hint}>{profile.gym?.is_solo ? "Shown next to your name in the Solo league." : "Members see it next to your name on the gym board."}</Text>
          </View>

          {msg?.about === "photo" ? banner : null}

          <Card>
            <View style={{ gap: 14 }}>
              <TextField label="Name" value={form.name} onChangeText={(name) => set({ name })} maxLength={40} autoCapitalize="words" autoComplete="name" error={errors.name} testID="edit-name" />
              <View accessible accessibilityLabel={`Email ${profile.email}. You log in with this`}>
                <Text style={s.label}>Email</Text>
                <View style={s.locked}>
                  <Text style={s.lockedText} selectable testID="profile-email">
                    {profile.email}
                  </Text>
                  <Ic name="lock" color={colors.textMuted} size={18} sw={2.4} />
                </View>
                <Text style={s.small}>You log in with this. Only you can see it.</Text>
              </View>
            </View>
          </Card>

          <Card>
            <Overline size={12}>Body details</Overline>
            <Text style={s.small}>Private. Used to work out your targets.</Text>
            <View style={s.chips} accessibilityRole="radiogroup" accessibilityLabel="Body type for the calorie maths">
              <Chip label="Male" selected={form.gender === "male"} onPress={() => set({ gender: "male" })} testID="gender-male" />
              <Chip label="Female" selected={form.gender === "female"} onPress={() => set({ gender: "female" })} testID="gender-female" />
            </View>
            <View style={s.nums}>
              {NUMS.map((k) => (
                <TextField
                  key={k}
                  label={LIMITS[k].label}
                  suffix={LIMITS[k].unit}
                  value={form[k]}
                  onChangeText={(v) => set({ [k]: v.replace(/\D/g, "") })}
                  keyboardType="number-pad"
                  maxLength={3}
                  error={errors[k]}
                  containerStyle={{ flex: 1, minWidth: 0 }}
                  testID={`edit-${k}`}
                />
              ))}
            </View>
            {bodyChanged ? (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: recalc }} onPress={() => setRecalc((v) => !v)} style={s.recalc} testID="recalc">
                <View style={[s.box, recalc ? { backgroundColor: palette.orange, borderColor: palette.ink } : null]}>{recalc ? <Ic name="check" color={palette.ink} size={18} sw={3} /> : null}</View>
                <Text style={s.recalcText}>Update my protein and calorie targets to match</Text>
              </Pressable>
            ) : null}
          </Card>

          {msg?.about === "form" ? banner : null}
          <Btn title="Save" onPress={save} loading={saving} disabled={!dirty} testID="save-profile" />

          <Text style={s.foot}>{[profile.gym ? (profile.gym.is_solo ? "Training solo" : profile.gym.name) : null, since ? `Member since ${since}` : null].filter(Boolean).join(" · ")}</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Dialog visible={sheet} title="Profile photo" onClose={() => setSheet(false)} testID="photo-dialog">
        {canUseCamera ? <Btn title="Take a photo" icon="cam" onPress={() => photo("camera")} testID="photo-camera" /> : null}
        <Btn title="Choose a photo" icon="gallery" kind="outline" onPress={() => photo("library")} testID="photo-library" />
        {profile.avatar_url ? <LinkBtn title="Remove photo" color={colors.error} onPress={removePhoto} testID="photo-remove" /> : null}
      </Dialog>
      <Dialog
        visible={leaving}
        title="Discard changes?"
        onClose={() => setLeaving(false)}
        primary="Discard"
        secondary="Keep editing"
        onPrimary={() => {
          setLeaving(false);
          setForm(saved);
          goBack("/(tabs)/you");
        }}
        testID="discard-dialog"
      >
        <Text style={s.small}>Your edits haven’t been saved yet.</Text>
      </Dialog>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  photoWrap: { alignItems: "center", gap: 10, paddingVertical: 6 },
  busy: { ...StyleSheet.absoluteFillObject, borderRadius: 58, backgroundColor: "rgba(13,11,9,0.55)", alignItems: "center", justifyContent: "center" },
  camBadge: { position: "absolute", right: -2, bottom: -2, width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: palette.ink, backgroundColor: palette.sun, alignItems: "center", justifyContent: "center" },
  hint: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted, textAlign: "center" },
  label: { ...type.overline, color: colors.text, textTransform: "uppercase", marginBottom: 8 },
  locked: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.surface2 },
  lockedText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.text },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.textMuted, marginTop: 6 },
  chips: { flexDirection: "row", gap: 8, marginTop: 12 },
  nums: { flexDirection: "row", gap: 10, marginTop: 14 },
  recalc: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, marginTop: 10 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: colors.text, alignItems: "center", justifyContent: "center" },
  recalcText: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.text },
  foot: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, textAlign: "center" },
});
