import { create } from "zustand";
import { Alert } from "react-native";
import { apiService } from "../services/api";
import storage from "../utils/storage";

const GAMIFICATION_DATA_KEY = "gamification-data";
const LAST_PROFILE_VIEW_KEY = "last-profile-view";

export type Badge = {
  id: number;
  name: string;
  description: string;
  tier: "bronze" | "silver" | "gold";
  icon: string;
  unlocked: boolean;
  unlocked_at: string | null;
};

export type XPTransaction = {
  id: number;
  delta: number;
  action_type: "meal_logged" | "macro_goal" | "daily_goal" | "workout_logged";
  reason: string;
  created_at: string;
};

export type XPHistoryDay = {
  date: string;
  total_xp: number;
  transactions: XPTransaction[];
};

type PersistedGamificationData = {
  totalXp: number;
  currentStreak: number;
  streakFreezeCount: number;
};

type StateSnapshot = {
  totalXp: number;
  currentLevel: number;
  xpToNextLevel: number;
  currentStreak: number;
  highestStreak: number;
  streakFreezeCount: number;
  unlockedBadges: Badge[];
};

type GamificationState = {
  // State
  totalXp: number;
  currentLevel: number;
  xpToNextLevel: number;
  currentStreak: number;
  highestStreak: number;
  streakFreezeCount: number;
  unlockedBadges: Badge[];
  allBadges: Badge[];
  xpHistory: XPHistoryDay[];
  isLoading: boolean;
  previousState: StateSnapshot | null;
  lastProfileViewTime: string | null;

  // Actions
  fetchGamificationData: () => Promise<void>;
  fetchBadges: () => Promise<void>;
  fetchXPHistory: (days: number) => Promise<void>;
  awardXp: (amount: number) => void;
  updateLevel: (newLevel: number) => void;
  updateStreak: (newStreak: number) => void;
  unlockBadge: (badge: Badge) => void;
  consumeStreakFreeze: () => void;
  reset: () => void;
  loadPersistedData: () => Promise<void>;
  persistData: () => Promise<void>;
  saveStateSnapshot: () => void;
  rollback: () => void;
  hasNewlyUnlockedBadges: () => boolean;
  markProfileViewed: () => Promise<void>;
  loadLastProfileViewTime: () => Promise<void>;
};

export const useGamification = create<GamificationState>((set, get) => ({
  // Initial state
  totalXp: 0,
  currentLevel: 1,
  xpToNextLevel: 100,
  currentStreak: 0,
  highestStreak: 0,
  streakFreezeCount: 0,
  unlockedBadges: [],
  allBadges: [],
  xpHistory: [],
  isLoading: false,
  previousState: null,
  lastProfileViewTime: null,

  // Save current state snapshot before optimistic update
  saveStateSnapshot: () => {
    const state = get();
    set({
      previousState: {
        totalXp: state.totalXp,
        currentLevel: state.currentLevel,
        xpToNextLevel: state.xpToNextLevel,
        currentStreak: state.currentStreak,
        highestStreak: state.highestStreak,
        streakFreezeCount: state.streakFreezeCount,
        unlockedBadges: [...state.unlockedBadges],
      },
    });
  },

  // Rollback to previous state on API failure
  rollback: () => {
    const { previousState } = get();
    if (previousState) {
      set({
        totalXp: previousState.totalXp,
        currentLevel: previousState.currentLevel,
        xpToNextLevel: previousState.xpToNextLevel,
        currentStreak: previousState.currentStreak,
        highestStreak: previousState.highestStreak,
        streakFreezeCount: previousState.streakFreezeCount,
        unlockedBadges: previousState.unlockedBadges,
        previousState: null,
      });
      
      // Show error toast to user
      if (typeof Alert !== 'undefined') {
        Alert.alert(
          "Update Failed",
          "Failed to sync with server. Your changes have been reverted."
        );
      }
      
      console.log("⚠️ Gamification state rolled back to previous snapshot");
    }
  },

  // Load persisted data from AsyncStorage
  loadPersistedData: async () => {
    try {
      const dataStr = await storage.getItem(GAMIFICATION_DATA_KEY);
      if (dataStr) {
        const data: PersistedGamificationData = JSON.parse(dataStr);
        
        // Calculate level from persisted XP
        const level = Math.max(1, Math.floor(Math.sqrt(data.totalXp / 100)));
        const xpForNextLevel = Math.pow(level + 1, 2) * 100;
        const xpToNext = xpForNextLevel - data.totalXp;
        
        set({
          totalXp: data.totalXp,
          currentLevel: level,
          xpToNextLevel: xpToNext,
          currentStreak: data.currentStreak,
          streakFreezeCount: data.streakFreezeCount,
        });
        
        console.log("✅ Gamification data loaded from storage:", data);
      }
    } catch (error) {
      console.error("Failed to load persisted gamification data:", error);
    }
  },

  // Persist data to AsyncStorage
  persistData: async () => {
    try {
      const { totalXp, currentStreak, streakFreezeCount } = get();
      const data: PersistedGamificationData = {
        totalXp,
        currentStreak,
        streakFreezeCount,
      };
      await storage.setItem(GAMIFICATION_DATA_KEY, JSON.stringify(data));
      console.log("✅ Gamification data persisted to storage");
    } catch (error) {
      console.error("Failed to persist gamification data:", error);
    }
  },

  // Fetch gamification profile data
  fetchGamificationData: async () => {
    set({ isLoading: true });
    try {
      const data = await apiService.getGamificationProfile();
      
      // API data takes precedence over persisted data
      set({
        totalXp: data.total_xp,
        currentLevel: data.current_level,
        xpToNextLevel: data.xp_to_next_level,
        currentStreak: data.current_streak,
        highestStreak: data.highest_streak,
        streakFreezeCount: data.streak_freeze_count,
        isLoading: false,
      });
      
      // Persist the fresh API data
      await get().persistData();
    } catch (error) {
      console.error("Failed to fetch gamification data:", error);
      set({ isLoading: false });
      // Keep persisted data if API fails
    }
  },

  // Fetch all badges with unlock status
  fetchBadges: async () => {
    try {
      const data = await apiService.getBadges();
      const unlocked = data.badges.filter((b: Badge) => b.unlocked);
      set({
        allBadges: data.badges,
        unlockedBadges: unlocked,
      });
    } catch (error) {
      console.error("Failed to fetch badges:", error);
    }
  },

  // Fetch XP history for specified number of days
  fetchXPHistory: async (days: number) => {
    try {
      const data = await apiService.getXPHistory(days);
      set({ xpHistory: data.history });
    } catch (error) {
      console.error("Failed to fetch XP history:", error);
    }
  },

  // Optimistic XP award update
  awardXp: (amount: number) => {
    // Save state snapshot before optimistic update
    get().saveStateSnapshot();
    
    const { totalXp } = get();
    const newTotalXp = totalXp + amount;
    
    // Calculate new level: level = floor(sqrt(total_xp / 100))
    const newLevel = Math.max(1, Math.floor(Math.sqrt(newTotalXp / 100)));
    
    // Calculate XP to next level: (level + 1)² × 100 - total_xp
    const xpForNextLevel = Math.pow(newLevel + 1, 2) * 100;
    const xpToNext = xpForNextLevel - newTotalXp;

    set({
      totalXp: newTotalXp,
      currentLevel: newLevel,
      xpToNextLevel: xpToNext,
    });
    
    // Persist the updated data
    get().persistData();
  },

  // Update current level
  updateLevel: (newLevel: number) => {
    const { totalXp } = get();
    const xpForNextLevel = Math.pow(newLevel + 1, 2) * 100;
    const xpToNext = xpForNextLevel - totalXp;

    set({
      currentLevel: newLevel,
      xpToNextLevel: xpToNext,
    });
  },

  // Update current streak
  updateStreak: (newStreak: number) => {
    // Save state snapshot before optimistic update
    get().saveStateSnapshot();
    
    const { highestStreak } = get();
    set({
      currentStreak: newStreak,
      highestStreak: Math.max(highestStreak, newStreak),
    });
    
    // Persist the updated data
    get().persistData();
  },

  // Unlock a new badge
  unlockBadge: (badge: Badge) => {
    const { unlockedBadges } = get();
    
    // Prevent duplicate unlocks
    if (unlockedBadges.some((b) => b.id === badge.id)) {
      return;
    }

    set({
      unlockedBadges: [...unlockedBadges, badge],
    });
  },

  // Consume a streak freeze
  consumeStreakFreeze: () => {
    const { streakFreezeCount } = get();
    if (streakFreezeCount > 0) {
      // Save state snapshot before optimistic update
      get().saveStateSnapshot();
      
      set({ streakFreezeCount: streakFreezeCount - 1 });
      
      // Persist the updated data
      get().persistData();
    }
  },

  // Reset all state
  reset: async () => {
    set({
      totalXp: 0,
      currentLevel: 1,
      xpToNextLevel: 100,
      currentStreak: 0,
      highestStreak: 0,
      streakFreezeCount: 0,
      unlockedBadges: [],
      allBadges: [],
      xpHistory: [],
      isLoading: false,
      lastProfileViewTime: null,
    });
    
    // Clear persisted data
    try {
      await storage.removeItem(GAMIFICATION_DATA_KEY);
      await storage.removeItem(LAST_PROFILE_VIEW_KEY);
      console.log("✅ Gamification data cleared from storage");
    } catch (error) {
      console.error("Failed to clear persisted gamification data:", error);
    }
  },

  // Check if user has newly unlocked badges (within last 24 hours)
  hasNewlyUnlockedBadges: () => {
    const { unlockedBadges, lastProfileViewTime } = get();
    
    if (unlockedBadges.length === 0) {
      return false;
    }

    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    // Check if any badges were unlocked within the last 24 hours
    // and after the last profile view time
    return unlockedBadges.some((badge) => {
      if (!badge.unlocked_at) return false;
      
      const unlockedAt = new Date(badge.unlocked_at);
      const isWithin24Hours = unlockedAt > twentyFourHoursAgo;
      
      // If user has never viewed profile, show notification for all badges within 24 hours
      if (!lastProfileViewTime) {
        return isWithin24Hours;
      }
      
      // Otherwise, only show notification for badges unlocked after last view
      const lastViewTime = new Date(lastProfileViewTime);
      return isWithin24Hours && unlockedAt > lastViewTime;
    });
  },

  // Mark profile as viewed (clear notification)
  markProfileViewed: async () => {
    const now = new Date().toISOString();
    set({ lastProfileViewTime: now });
    
    try {
      await storage.setItem(LAST_PROFILE_VIEW_KEY, now);
      console.log("✅ Profile view time updated:", now);
    } catch (error) {
      console.error("Failed to persist profile view time:", error);
    }
  },

  // Load last profile view time from storage
  loadLastProfileViewTime: async () => {
    try {
      const lastViewTime = await storage.getItem(LAST_PROFILE_VIEW_KEY);
      if (lastViewTime) {
        set({ lastProfileViewTime: lastViewTime });
        console.log("✅ Last profile view time loaded:", lastViewTime);
      }
    } catch (error) {
      console.error("Failed to load last profile view time:", error);
    }
  },
}));
