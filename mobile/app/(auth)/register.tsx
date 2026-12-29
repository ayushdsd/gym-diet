import { DumbbellIcon, MailIcon, LockIcon } from "../../components/icons/icons";
import { useRouter } from "expo-router";
import { useState, useEffect, useRef } from "react";
import { Text, TextInput, View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useAuth } from "../../store/useAuth";
import { isSoloLocation } from "../../utils/solo";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { haptics } from "../../utils/haptics";
import { API_BASE_URL } from "../../config/api";
import { useSlowHint, WAKING_SERVER_TEXT } from "../../hooks/useSlowHint";
import { colors, spacing, type, gutter } from "../../constants/theme";
import { Button, InlineBanner, ScreenHeader, TextField } from "../../components/ui";

type FieldErrors = { email?: string; password?: string; confirm?: string };

export default function Register() {
  const router = useRouter();
  const authLoading = useAuth((s) => s.isLoading);
  const { saveAuthData } = useAuth();
  const gymId = useAuth((s) => s.gymId);
  // Signed up (or signing up) without a gym: the Solo league
  const solo = isSoloLocation(useAuth((s) => s.location));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [gymName, setGymName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const successModal = useCustomModal();
  const slow = useSlowHint(loading);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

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

  const validateForm = () => {
    const e: FieldErrors = {};
    if (!email.trim()) e.email = "Enter your email.";
    else if (!email.includes("@")) e.email = "That doesn't look like an email address.";
    if (!password) e.password = "Choose a password.";
    else if (password.length < 8) e.password = "Use at least 8 characters.";
    if (!confirmPassword) e.confirm = "Type your password again.";
    else if (password && password !== confirmPassword) e.confirm = "The passwords don't match.";
    setErrors(e);
    return !e.email && !e.password && !e.confirm;
  };

  const onRegister = async () => {
    setFormError(null);
    if (!validateForm()) {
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
      // Call backend register API
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password: password,
          gym_id: gymId,
          display_name: name.trim() || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 429) {
          throw new Error("Too many attempts. Wait a minute, then try again.");
        } else if (response.status === 422) {
          throw new Error("Enter a valid email and a password of at least 8 characters.");
        } else if (errorData.detail === "email_exists") {
          setErrors({ email: "An account with this email already exists. Log in instead." });
          throw new Error("");
        } else if (errorData.detail === "gym_not_found") {
          throw new Error("We couldn't find that gym. Go back and pick it again.");
        } else {
          throw new Error("Couldn't create your account. Please try again.");
        }
      }

      await response.json();
      haptics.success();

      // Now login automatically
      const formData = new URLSearchParams();
      formData.append("username", email.trim());
      formData.append("password", password);

      const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      if (loginResponse.ok) {
        const loginData = await loginResponse.json();

        // Save auth data to SecureStore and state
        await saveAuthData(loginData.access_token, gymId, loginData.user_id, loginData.onboarding_completed);

        // Navigate based on onboarding status
        if (loginData.onboarding_completed) {
          router.replace("/(tabs)");
        } else {
          router.replace("/(onboarding)/goal");
        }
      } else {
        // Registration succeeded but auto-login failed
        successModal.showModal({
          title: "You're in",
          message: "Your account is ready. Log in to continue.",
          confirmText: "Log in",
          cancelText: "",
          type: "default",
          onConfirm: () => router.replace("/(auth)/login"),
        });
      }
    } catch (error: any) {
      console.error("Registration error:", error);
      haptics.error();
      if (error?.message) setFormError(error.message);
      else if (!(error instanceof Error)) setFormError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const goToLogin = () => {
    haptics.light();
    // Back to the login page this came from, if there is one, instead of stacking another
    router.dismissTo("/(auth)/login");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScreenHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace(solo ? "/(auth)/select-location" : "/(auth)/select-gym"))}
        />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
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
              Join the{"\n"}floor
            </Text>
            <Text style={styles.subtitle}>
              {solo
                ? "No gym needed. Log meals, earn XP and climb the Solo league with everyone training on their own."
                : "Create your account to start logging meals and earning XP."}
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(320)} style={styles.form}>
            <TextField
              label="Your name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              placeholder="First name is fine"
              editable={!loading}
              maxLength={40}
              hint={solo ? "The Solo league board shows your first name and last initial." : "Your gym board shows your first name and last initial."}
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
            <TextField
              ref={emailRef}
              label="Email"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              placeholder="you@example.com"
              icon={<MailIcon size={20} color={colors.textTertiary} />}
              editable={!loading}
              error={errors.email}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
              }}
              secureToggle
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="At least 8 characters"
              icon={<LockIcon size={20} color={colors.textTertiary} />}
              editable={!loading}
              error={errors.password}
              hint="At least 8 characters."
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <TextField
              ref={confirmRef}
              label="Confirm password"
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                if (errors.confirm) setErrors((e) => ({ ...e, confirm: undefined }));
              }}
              secureToggle
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Type it again"
              icon={<LockIcon size={20} color={colors.textTertiary} />}
              editable={!loading}
              error={errors.confirm}
              returnKeyType="go"
              onSubmitEditing={onRegister}
            />

            {formError ? <InlineBanner message={formError} /> : null}

            <Button
              title="Create account"
              loadingTitle="Creating account"
              onPress={onRegister}
              loading={loading}
              style={styles.cta}
            />
            {slow && <Text style={styles.wakingText}>{WAKING_SERVER_TEXT}</Text>}
          </Animated.View>

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Already a member?</Text>
            <Button title="Log in" variant="ghost" size="md" onPress={goToLogin} disabled={loading} style={styles.switchBtn} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <CustomModal
        visible={successModal.visible}
        title={successModal.config.title}
        message={successModal.config.message}
        confirmText={successModal.config.confirmText}
        cancelText={successModal.config.cancelText}
        type={successModal.config.type}
        onConfirm={successModal.handleConfirm}
        onCancel={successModal.handleConfirm}
      />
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
  form: { gap: spacing.lg + 2 },
  cta: { marginTop: spacing.xs },
  wakingText: { ...type.footnote, color: colors.textTertiary, textAlign: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: spacing.xl },
  switchText: { ...type.callout, color: colors.textSecondary },
  switchBtn: { paddingHorizontal: spacing.sm },
});
