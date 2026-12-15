import { Stack, useRouter } from "expo-router";
import { StyleSheet, View, Text } from "react-native";
import { colors, spacing, type, gutter } from "../constants/theme";
import { Button } from "../components/ui";

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.container}>
        <Text style={styles.code}>404</Text>
        <Text style={styles.title}>This page doesn't exist</Text>
        <Text style={styles.text}>The link may be old. Head back to today's dashboard.</Text>
        <Button title="Go to Today" onPress={() => router.replace("/")} style={{ marginTop: spacing.xl, alignSelf: "stretch" }} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: gutter, backgroundColor: colors.background },
  code: { ...type.hero, fontSize: 96, lineHeight: 100, color: colors.primaryText },
  title: { ...type.title2, color: colors.textPrimary, textAlign: "center" },
  text: { ...type.body, color: colors.textSecondary, textAlign: "center", marginTop: spacing.sm },
});
