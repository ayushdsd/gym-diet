import React, { useCallback, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { colors, fonts } from "../../constants/theme";
import { apiErrorCode, apiService } from "../../services/api";
import { signOut } from "../../services/signOut";
import { goBack } from "../../navigation/goBack";
import { haptics } from "../../utils/haptics";
import { Btn, Card, IconBtn, ScreenHead } from "../../components/launch/Kit";
import { Ic } from "../../components/launch/Ic";
import { InlineBanner, TextField } from "../../components/ui";

const GONE = ["Your profile, photo and login", "Every meal, streak, badge and XP", "Workouts, plans and weight entries", "Your place on the board"];

export default function DeleteAccount() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(
      () => () => {
        setPassword("");
        setError(undefined);
        setBanner(null);
      },
      []
    )
  );

  const remove = async () => {
    setBanner(null);
    if (!password) {
      setError("Enter your password to confirm");
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await apiService.deleteAccount(password);
    } catch (e) {
      haptics.error();
      const code = apiErrorCode(e);
      if (code === "wrong_password") setError("That’s not your password");
      else setBanner(code === "too_many_attempts" ? "Too many tries. Wait a minute and try again." : "Couldn’t delete your account. Check your internet and try again.");
      setBusy(false);
      return;
    }
    await signOut();
  };

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={s.head}>
            <IconBtn name="back" label="Back" onPress={() => goBack("/(tabs)/settings")} testID="delete-back" />
            <View style={{ flex: 1 }}>
              <ScreenHead over="Account" title="Delete account" size={34} />
            </View>
          </View>
          {banner ? <InlineBanner tone="error" message={banner} /> : null}
          <Card>
            <Text style={s.title}>This can’t be undone. It removes:</Text>
            <View style={{ gap: 10, marginTop: 12 }}>
              {GONE.map((g) => (
                <View key={g} style={s.line}>
                  <Ic name="close" color={colors.error} size={18} sw={2.8} />
                  <Text style={s.text}>{g}</Text>
                </View>
              ))}
            </View>
          </Card>
          <TextField label="Your password" value={password} onChangeText={setPassword} secureToggle autoCapitalize="none" autoCorrect={false} autoComplete="current-password" error={error} testID="delete-password" />
          <Btn title="Delete my account" kind="outline" icon="trash" onPress={remove} loading={busy} testID="delete-confirm" />
          <Btn title="Keep my account" onPress={() => goBack("/(tabs)/settings")} disabled={busy} testID="delete-cancel" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.text },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  text: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.text },
});
