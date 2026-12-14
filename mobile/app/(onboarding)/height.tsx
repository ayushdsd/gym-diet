import { useRouter } from "expo-router";
import { useState } from "react";
import { useOnboarding } from "../../store/useOnboarding";
import { haptics } from "../../utils/haptics";
import { OnboardingShell, NumberStep } from "../../components/OnboardingShell";

export default function HeightScreen() {
  const router = useRouter();
  const { height, setHeight } = useOnboarding();
  const [input, setInput] = useState(height?.toString() || "");
  const [error, setError] = useState<string | null>(null);

  const handleNext = () => {
    const num = parseInt(input);
    if (!input || isNaN(num) || num < 100 || num > 250) {
      haptics.error();
      setError("Enter a number between 100 and 250.");
      return;
    }
    setHeight(num);
    haptics.light();
    router.push("/(onboarding)/weight");
  };

  return (
    <OnboardingShell step={3} title="How tall are you?" subtitle="Height helps us estimate how much energy you burn." onNext={handleNext} nextDisabled={!input}>
      <NumberStep
        label="height"
        value={input}
        onChange={(v) => {
          setInput(v);
          if (error) setError(null);
        }}
        unit="cm"
        placeholder="170"
        min={100}
        max={250}
        error={error}
        onSubmit={handleNext}
      />
    </OnboardingShell>
  );
}
