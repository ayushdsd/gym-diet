import { useRouter } from "expo-router";
import { useState } from "react";
import { useOnboarding } from "../../store/useOnboarding";
import { haptics } from "../../utils/haptics";
import { OnboardingShell, NumberStep } from "../../components/OnboardingShell";

export default function AgeScreen() {
  const router = useRouter();
  const { age, setAge } = useOnboarding();
  const [input, setInput] = useState(age?.toString() || "");
  const [error, setError] = useState<string | null>(null);

  const handleNext = () => {
    const num = parseInt(input);
    if (!input || isNaN(num) || num < 13 || num > 120) {
      haptics.error();
      setError("Enter a number between 13 and 120.");
      return;
    }
    setAge(num);
    haptics.light();
    router.push("/(onboarding)/height");
  };

  return (
    <OnboardingShell step={2} title="How old are you?" subtitle="Age sets your resting metabolism, so your targets fit you." onNext={handleNext} nextDisabled={!input}>
      <NumberStep
        label="age"
        value={input}
        onChange={(v) => {
          setInput(v);
          if (error) setError(null);
        }}
        unit="years"
        placeholder="25"
        min={13}
        max={120}
        error={error}
        onSubmit={handleNext}
      />
    </OnboardingShell>
  );
}
