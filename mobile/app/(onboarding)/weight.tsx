import { useRouter } from "expo-router";
import { useState } from "react";
import { useOnboarding } from "../../store/useOnboarding";
import { haptics } from "../../utils/haptics";
import { OnboardingShell, NumberStep } from "../../components/OnboardingShell";

export default function WeightScreen() {
  const router = useRouter();
  const { weight, setWeight } = useOnboarding();
  const [input, setInput] = useState(weight?.toString() || "");
  const [error, setError] = useState<string | null>(null);

  const handleNext = () => {
    const num = parseInt(input);
    if (!input || isNaN(num) || num < 30 || num > 300) {
      haptics.error();
      setError("Enter a number between 30 and 300.");
      return;
    }
    setWeight(num);
    haptics.light();
    router.push("/(onboarding)/goal");
  };

  return (
    <OnboardingShell step={4} title="What do you weigh?" subtitle="Your protein target is built around your body weight." onNext={handleNext} nextDisabled={!input}>
      <NumberStep
        label="weight"
        value={input}
        onChange={(v) => {
          setInput(v);
          if (error) setError(null);
        }}
        unit="kg"
        placeholder="70"
        min={30}
        max={300}
        error={error}
        onSubmit={handleNext}
      />
    </OnboardingShell>
  );
}
