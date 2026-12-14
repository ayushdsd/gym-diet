import { FlameIcon, ScaleIcon, DumbbellIcon } from "../../components/icons/icons";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useOnboarding } from "../../store/useOnboarding";
import { haptics } from "../../utils/haptics";
import { OnboardingShell } from "../../components/OnboardingShell";
import { SelectRow } from "../../components/ui";
import { colors, spacing } from "../../constants/theme";

type GoalType = "fat_loss" | "maintenance" | "muscle_gain";

const goalIcons = { fat_loss: FlameIcon, maintenance: ScaleIcon, muscle_gain: DumbbellIcon };

const goals: { type: GoalType; title: string; description: string }[] = [
  { type: "fat_loss", title: "Lose fat", description: "A small calorie deficit with high protein to keep muscle." },
  { type: "maintenance", title: "Maintain", description: "Eat at maintenance and keep your current physique." },
  { type: "muscle_gain", title: "Build muscle", description: "A lean surplus to fuel strength and size." },
];

export default function GoalScreen() {
  const router = useRouter();
  const { goalType, setGoalType } = useOnboarding();

  const handleNext = () => {
    if (!goalType) {
      return;
    }
    haptics.light();
    router.push("/(onboarding)/complete");
  };

  return (
    <OnboardingShell
      step={5}
      title="What's the goal?"
      subtitle="We'll set calories and macros to match. You can change this later."
      onNext={handleNext}
      nextDisabled={!goalType}
      nextLabel="See my plan"
    >
      <View style={{ gap: spacing.md }} accessibilityRole="radiogroup">
        {goals.map((goal) => {
          const Icon = goalIcons[goal.type];
          const selected = goalType === goal.type;
          return (
            <SelectRow
              key={goal.type}
              large
              title={goal.title}
              subtitle={goal.description}
              icon={<Icon size={24} color={selected ? colors.onPrimary : colors.textSecondary} filled={false} />}
              selected={selected}
              onPress={() => setGoalType(goal.type)}
            />
          );
        })}
      </View>
    </OnboardingShell>
  );
}
