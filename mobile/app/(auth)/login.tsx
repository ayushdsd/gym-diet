import { DumbbellIcon, MailIcon, LockIcon } from "../../components/icons/icons";
import { useRouter } from "expo-router";
import { useState, useEffect, useRef } from "react";
import { Text, TextInput, View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useAuth } from "../../store/useAuth";
import { isSoloLocation } from "../../utils/solo";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { useSlowHint, WAKING_SERVER_TEXT } from "../../hooks/useSlowHint";
import { colors, spacing, type, gutter } from "../../constants/theme";
import { Button, InlineBanner, ScreenHeader, TextField } from "../../components/ui";

export default function Login() {
  const router = useRouter();
  const authLoading = useAuth((s) => s.isLoading);
  const { saveAuthData } = useAuth();
  const gymId = useAuth((s) => s.gymId);
  // Signed up (or signing up) without a gym: the Solo league
  const solo = isSoloLocation(useAuth((s) => s.location));
  const sessionExpired = useAuth((s) => s.sessionExpired);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [gymName, setGymName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const slow = useSlowHint(loading);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    if (authLoading) return; // wait until the saved session is restored
    // Redirect if no gym selected
    if (!gymId) {
      router.replace("/(auth)/select-gym");
      return;
    }

    if (solo) {
      setGymName("Training solo");
      return;
    }
    // Load gym name
    loadGymName();
  }, [gymId, authLoading, solo]);

  const loadGymName = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/gyms`);
      if (response.ok) {
        const gyms = await response.json();
        const gym = gyms.find((g: any) => g.id === gymId);
        if (gym) {
          setGymName(gym.name);
        }
      }
    } catch (error) {
      console.error("Error loading gym name:", error);
    }
  };

  const onLogin = async () => {
    const errs: { email?: string; password?: string } = {};
    if (!email.trim()) errs.email = "Enter your email.";
    if (!password) errs.password = "Enter your password.";
    setFieldErrors(errs);
    setFormError(null);
    if (errs.email || errs.password) {
      haptics.error();
      return;
    }

    if (!gymId) {
      router.replace("/(auth)/select-gym");
      return;
    }

    setLoading(true);
    haptics.light();

    try {
      // Call backend login API
      const formData = new URLSearchParams();
      formData.append("username", email.trim());
      formData.append("password", password);

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      if (!response.ok) {
        throw new Error(response.status === 429 ? "rate_limited" : "invalid_credentials");
      }

      const data = await response.json();

      // Save auth data to SecureStore and state
      // The account's own gym wins over the gym picked on this device
      await saveAuthData(data.access_token, data.gym_id ?? gymId, data.user_id, data.onboarding_completed);

      haptics.success();

      // Navigate based on onboarding status
      if (data.onboarding_completed) {
        router.replace("/(tabs)");
      } else {
        router.replace("/(onboarding)/goal");
      }
    } catch (error: any) {
      haptics.error();
      const msg =
        error?.message === "rate_limited"
          ? "Too many attempts. Wait a minute, then try again."
          : error?.message === "invalid_credentials"
            ? "That email and password don't match. Check them, or create an account."
            : "Couldn't reach the server. Check your internet connection and try again.";
      setFormError(msg);
    } finally {
      setLoading(false);
    }
  };

  const goToRegister = () => {
    haptics.light();
    router.push("/(auth)/register");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScreenHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace(solo ? "/(auth)/select-location" : "/(auth)/select-gym"))}
        />
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
            {gymName ? (
              <View style={styles.gymChip}>
                <DumbbellIcon size={14} color={colors.primaryText} />
                <Text style={styles.gymChipText} numberOfLines={1}>
                  {gymName}
                </Text>
              </View>
            ) : null}
            <Text style={styles.title} accessibilityRole="header">
              Welcome{"\n"}back
            </Text>
            <Text style={styles.subtitle}>Log in to pick up your streak.</Text>
          </Animated.View>

          {sessionExpired && (
            <Animated.View entering={FadeInDown.duration(300)}>
              <InlineBanner tone="info" message="Your session expired. Log in again to continue." style={styles.banner} />
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(80).duration(320)} style={styles.form}>
            <TextField
              label="Email"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              placeholder="you@example.com"
              icon={<MailIcon size={20} color={colors.textTertiary} />}
              editable={!loading}
              error={fieldErrors.email}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              testID="login-email"
            />

            <TextField
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined }));
              }}
              secureToggle
              autoComplete="password"
              textContentType="password"
              placeholder="Your password"
              icon={<LockIcon size={20} color={colors.textTertiary} />}
              editable={!loading}
              error={fieldErrors.password}
              onSubmitEditing={onLogin}
              returnKeyType="go"
              testID="login-password"
            />

            {formError ? <InlineBanner message={formError} /> : null}

            <Button title="Log in" loadingTitle="Logging in" onPress={onLogin} loading={loading} style={styles.cta} testID="login-submit" />
            {slow && <Text style={styles.wakingText}>{WAKING_SERVER_TEXT}</Text>}
          </Animated.View>

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>New here?</Text>
            <Button title="Create an account" variant="ghost" size="md" onPress={goToRegister} disabled={loading} style={styles.switchBtn} />
          </View>

          {__DEV__ && <Text style={styles.devNote}>API: {API_BASE_URL}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: gutter, paddingTop: spacing.sm, paddingBottom: spacing.xxl, flexGrow: 1 },
  header: { marginBottom: spacing.xl },
  gymChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.lg,
    maxWidth: "100%",
  },
  gymChipText: { ...type.footnote, color: colors.primaryText },
  title: { ...type.hero, color: colors.textPrimary, textTransform: "uppercase" },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: spacing.sm },
  banner: { marginBottom: spacing.lg },
  form: { gap: spacing.lg + 2 },
  cta: { marginTop: spacing.xs },
  wakingText: { ...type.footnote, color: colors.textTertiary, textAlign: "center" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xl,
  },
  switchText: { ...type.callout, color: colors.textSecondary },
  switchBtn: { paddingHorizontal: spacing.sm },
  devNote: { ...type.caption, color: colors.textTertiary, textAlign: "center", marginTop: spacing.lg },
});
