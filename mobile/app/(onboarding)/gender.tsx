import { MarsIcon, VenusIcon } from "../../components/icons/icons";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useOnboarding } from "../../store/useOnboarding";
import { haptics } from "../../utils/haptics";
import { OnboardingShell } from "../../components/OnboardingShell";
import { SelectRow } from "../../components/ui";
import { colors, spacing } from "../../constants/theme";

export default function GenderScreen() {
  const router = useRouter();
  const { gender, setGender } = useOnboarding();

  const handleNext = () => {
    if (!gender) {
      return;
    }
    haptics.light();
    router.push("/(onboarding)/age");
  };

  const iconColor = (g: "male" | "female") => (gender === g ? colors.onPrimary : colors.textSecondary);

  return (
    <OnboardingShell
      step={1}
      title={"Let's set\nyour targets"}
      subtitle="Five quick questions. First: your sex, which changes how we calculate your calorie needs."
      onNext={handleNext}
      nextDisabled={!gender}
      showBack={false}
    >
      <View style={{ gap: spacing.md }} accessibilityRole="radiogroup">
        <SelectRow large title="Male" icon={<MarsIcon size={24} color={iconColor("male")} />} selected={gender === "male"} onPress={() => setGender("male")} />
        <SelectRow large title="Female" icon={<VenusIcon size={24} color={iconColor("female")} />} selected={gender === "female"} onPress={() => setGender("female")} />
      </View>
    </OnboardingShell>
  );
}
