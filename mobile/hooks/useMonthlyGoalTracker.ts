import { useState, useEffect } from "react";
import { apiService, MonthlyGoalData } from "../services/api";

/**
 * Custom hook to fetch and manage monthly goal tracker data.
 * Reusable across dashboard preview and dedicated monthly progress page.
 */
export function useMonthlyGoalTracker(token: string | null) {
  const [monthlyGoals, setMonthlyGoals] = useState<MonthlyGoalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMonthlyGoals = async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      apiService.setToken(token);
      const data = await apiService.getMonthlyGoals();
      setMonthlyGoals(data);
    } catch (err) {
      console.error("Failed to load monthly goals:", err);
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonthlyGoals();
  }, [token]);

  return {
    monthlyGoals,
    loading,
    error,
    refresh: loadMonthlyGoals,
  };
}
