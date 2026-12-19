import { router } from "expo-router";
import { OnbShell } from "../../components/launch/OnbShell";
import { GoalTiles } from "../../components/launch/Choices";
import { useOnboarding } from "../../store/useOnboarding";
import { useProfile } from "../../store/useProfile";

export default function Goal() {
  const goal = useOnboarding((s) => s.goalType);
  return (
    <OnbShell
      step={1}
      back={false}
      title="What are you training for?"
      sub="We set your protein target from this. Change it anytime."
      ctaDisabled={!goal}
      onCta={async () => {
        // Solo members have no gym to pick: they're already in the Solo league
        const p = useProfile.getState().profile ?? (await useProfile.getState().load().catch(() => null));
        router.push(p?.gym?.is_solo ? "/(onboarding)/about" : "/(onboarding)/pick-gym");
      }}
    >
      <GoalTiles value={goal} onChange={(g) => useOnboarding.getState().set({ goalType: g, proteinTarget: null })} />
    </OnbShell>
  );
}
