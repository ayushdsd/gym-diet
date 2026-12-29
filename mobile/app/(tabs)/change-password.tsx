import React, { useCallback, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { colors } from "../../constants/theme";
import { apiErrorCode, apiService } from "../../services/api";
import { goBack } from "../../navigation/goBack";
import { haptics } from "../../utils/haptics";
import { Btn, Card, IconBtn, ScreenHead } from "../../components/launch/Kit";
import { InlineBanner, TextField } from "../../components/ui";

export default function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});
  const [banner, setBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Never leave a typed password behind when the page is closed
  useFocusEffect(
    useCallback(
      () => () => {
        setCurrent("");
        setNext("");
        setErrors({});
        setBanner(null);
      },
      []
    )
  );

  const save = async () => {
    const bad: typeof errors = {};
    if (!current) bad.current = "Enter your current password";
    if (next.length < 8) bad.next = "Use at least 8 characters";
    else if (next === current) bad.next = "Pick a password you’re not using now";
    setErrors(bad);
    setBanner(null);
    if (bad.current || bad.next) return;
    setBusy(true);
    try {
      await apiService.changePassword(current, next);
      haptics.success();
      setCurrent("");
      setNext("");
      setBanner({ tone: "success", text: "Password changed. Use the new one next time you log in." });
    } catch (e) {
      haptics.error();
      const code = apiErrorCode(e);
      if (code === "wrong_password") setErrors({ current: "That’s not your current password" });
      else setBanner({ tone: "error", text: code === "too_many_attempts" ? "Too many tries. Wait a minute and try again." : "Couldn’t change your password. Check your internet and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={s.head}>
            <IconBtn name="back" label="Back" onPress={() => goBack("/(tabs)/settings")} testID="password-back" />
            <View style={{ flex: 1 }}>
              <ScreenHead over="Account" title="Change password" size={34} />
            </View>
          </View>
          {banner ? <InlineBanner tone={banner.tone} message={banner.text} /> : null}
          <Card>
            <View style={{ gap: 14 }}>
              <TextField label="Current password" value={current} onChangeText={setCurrent} secureToggle autoCapitalize="none" autoCorrect={false} autoComplete="current-password" error={errors.current} testID="current-password" />
              <TextField label="New password" value={next} onChangeText={setNext} secureToggle autoCapitalize="none" autoCorrect={false} autoComplete="new-password" hint="At least 8 characters" error={errors.next} testID="new-password" />
            </View>
          </Card>
          <Btn title="Change password" onPress={save} loading={busy} testID="save-password" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
});
