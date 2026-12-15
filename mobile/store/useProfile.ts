import { create } from "zustand";
import { apiService, UserProfile } from "../services/api";

type ProfileState = {
  profile: UserProfile | null;
  loading: boolean;
  error: boolean;
  load: () => Promise<UserProfile | null>;
  setProfile: (p: UserProfile) => void;
  reset: () => void;
};

/** The signed-in member's profile (name, targets, meal times, settings). */
export const useProfile = create<ProfileState>((set) => ({
  profile: null,
  loading: false,
  error: false,
  load: async () => {
    set({ loading: true });
    try {
      const profile = await apiService.getUserProfile();
      set({ profile, loading: false, error: false });
      return profile;
    } catch {
      set({ loading: false, error: true });
      return null;
    }
  },
  setProfile: (profile) => set({ profile }),
  reset: () => set({ profile: null, loading: false, error: false }),
}));

/** "Ayush Sharma" -> "Ayush" */
export function firstName(p: UserProfile | null): string {
  return (p?.display_name || "").split(" ")[0] || "there";
}
