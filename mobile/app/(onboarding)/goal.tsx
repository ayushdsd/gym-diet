import { router } from "expo-router";
import { OnbShell } from "../../components/launch/OnbShell";
import { GoalTiles } from "../../components/launch/Choices";
import { useOnboarding } from "../../store/useOnboarding";

export default function Goal() {
  const goal = useOnboarding((s) => s.goalType);
  return (
    <OnbShell
      step={1}
      back={false}
      title="What are you training for?"
      sub="We set your protein target from this. Change it anytime."
      ctaDisabled={!goal}
      onCta={() => router.push("/(onboarding)/pick-gym")}
    >
      <GoalTiles value={goal} onChange={(g) => useOnboarding.getState().set({ goalType: g, proteinTarget: null })} />
    </OnbShell>
  );
}
