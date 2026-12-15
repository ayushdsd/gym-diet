import { router } from "expo-router";
import { OnbShell } from "../../components/launch/OnbShell";
import { FoodStyleRows } from "../../components/launch/Choices";
import { useOnboarding } from "../../store/useOnboarding";

export default function Food() {
  const style = useOnboarding((s) => s.foodStyle);
  return (
    <OnbShell step={4} title="How do you eat?" sub="Your protein ideas will only use foods you eat." ctaDisabled={!style} onCta={() => router.push("/(onboarding)/times")}>
      <FoodStyleRows value={style} onChange={(f) => useOnboarding.getState().set({ foodStyle: f })} />
    </OnbShell>
  );
}
