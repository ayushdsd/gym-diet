import { create } from "zustand";
import { useWorkout } from "./useWorkout";
import { apiService } from "../services/api";
import { secureStorage } from "../utils/secureStorage";
import { useChat } from "./useChat";
import { useMeals } from "./useMeals";
import { useGamification } from "./useGamification";
import { useGym } from "./useGym";

const TOKEN_KEY = "auth_token";
const GYM_ID_KEY = "gym_id";
const LOCATION_KEY = "location";
const USER_ID_KEY = "user_id";
const ONBOARDING_KEY = "onboarding_completed";

type AuthState = {
  token: string | null;
  gymId: number | null;
  location: string | null;
  userId: number | null;
  onboardingCompleted: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionExpired: boolean;
  setToken: (t: string | null) => void;
  setGymId: (g: number | null) => void;
  setLocation: (l: string | null) => void;
  setUserId: (id: number | null) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  loadSession: () => Promise<void>;
  logout: () => Promise<void>;
  expireSession: () => Promise<void>;
  saveAuthData: (token: string, gymId: number, userId: number, onboardingCompleted: boolean) => Promise<void>;
};

let sessionLoad: Promise<void> | null = null;

function clearUserStores() {
  try {
    useChat.getState().clearMessages();
    useMeals.getState().setTodayMeals([]);
    useMeals.getState().setMacroTotals({ protein: 0, carbs: 0, fats: 0, calories: 0 });
    useGamification.getState().reset();
    useWorkout.getState().reset(true);
  } catch {}
}

export const useAuth = create<AuthState>((set, get) => ({
  token: null,
  gymId: null,
  location: null,
  userId: null,
  onboardingCompleted: false,
  isLoading: true,
  isAuthenticated: false,
  sessionExpired: false,
  
  setToken: (t) => {
    apiService.setToken(t);
    set({ token: t, isAuthenticated: !!t });
  },
  
  setGymId: (g) => set({ gymId: g }),
  
  setLocation: (l) => set({ location: l }),
  
  setUserId: (id) => set({ userId: id }),
  
  setOnboardingCompleted: (completed) => {
    set({ onboardingCompleted: completed });
    // Persist so the user isn't sent through onboarding again on the next launch
    secureStorage.setItem(ONBOARDING_KEY, completed.toString()).catch(() => {});
  },
  
  loadSession: async () => {
    if (sessionLoad) return sessionLoad;
    sessionLoad = (async () => {
    try {
      console.log("=== LOADING SESSION ===");
      set({ isLoading: true });
      
      // Load all auth data from secure storage
      const [token, gymIdStr, locationStr, userIdStr, onboardingStr] = await Promise.all([
        secureStorage.getItem(TOKEN_KEY),
        secureStorage.getItem(GYM_ID_KEY),
        secureStorage.getItem(LOCATION_KEY),
        secureStorage.getItem(USER_ID_KEY),
        secureStorage.getItem(ONBOARDING_KEY),
      ]);
      
      console.log("Token found:", !!token);
      console.log("Gym ID found:", gymIdStr);
      console.log("User ID found:", userIdStr);
      console.log("Onboarding completed:", onboardingStr);
      
      if (token && gymIdStr && userIdStr) {
        const gymId = parseInt(gymIdStr, 10);
        const userId = parseInt(userIdStr, 10);
        const onboardingCompleted = onboardingStr === "true";
        
        // Restore auth state
        apiService.setToken(token);
        set({
          token,
          gymId,
          location: locationStr,
          userId,
          onboardingCompleted,
          isAuthenticated: true,
          isLoading: false,
        });
        
        console.log("✅ Session restored successfully");
      } else {
        // Keep the previously chosen gym (e.g. after an expired login)
        const gymId = gymIdStr ? parseInt(gymIdStr, 10) : null;
        set({ isLoading: false, isAuthenticated: false, gymId, location: locationStr });
      }
    } catch (error) {
      console.error("Error loading session:", error);
      set({ isLoading: false, isAuthenticated: false });
    }
    })();
    return sessionLoad;
  },

  saveAuthData: async (token: string, gymId: number, userId: number, onboardingCompleted: boolean) => {
    try {
      console.log("=== SAVING AUTH DATA ===");
      console.log("Token:", token ? "Yes" : "No");
      console.log("Gym ID:", gymId);
      console.log("User ID:", userId);
      console.log("Onboarding completed:", onboardingCompleted);
      
      // Save to secure storage
      await Promise.all([
        secureStorage.setItem(TOKEN_KEY, token),
        secureStorage.setItem(GYM_ID_KEY, gymId.toString()),
        secureStorage.setItem(USER_ID_KEY, userId.toString()),
        secureStorage.setItem(ONBOARDING_KEY, onboardingCompleted.toString()),
      ]);
      
      // Update state
      apiService.setToken(token);
      set({
        token,
        gymId,
        userId,
        onboardingCompleted,
        isAuthenticated: true,
        sessionExpired: false,
      });
      
      console.log("✅ Auth data saved successfully");
    } catch (error) {
      console.error("Error saving auth data:", error);
    }
  },
  
  logout: async () => {
    try {
      console.log("=== LOGGING OUT ===");
      
      // Clear secure storage
      await Promise.all([
        secureStorage.deleteItem(TOKEN_KEY),
        secureStorage.deleteItem(GYM_ID_KEY),
        secureStorage.deleteItem(LOCATION_KEY),
        secureStorage.deleteItem(USER_ID_KEY),
        secureStorage.deleteItem(ONBOARDING_KEY),
      ]);
      
      // Clear all stores
      useChat.getState().clearMessages();
      useMeals.getState().setTodayMeals([]);
      useMeals.getState().setMacroTotals({ protein: 0, carbs: 0, fats: 0, calories: 0 });
      await useGamification.getState().reset();
      useGym.getState().clearGymData();
      useWorkout.getState().reset();
      
      // Clear API token
      apiService.setToken(null);
      
      // Reset auth state
      set({
        token: null,
        gymId: null,
        location: null,
        userId: null,
        onboardingCompleted: false,
        isAuthenticated: false,
        isLoading: false,
      });
      
      console.log("✅ Logged out successfully");
    } catch (error) {
      console.error("Error during logout:", error);
      
      // Force reset state even if storage clear fails
      apiService.setToken(null);
      set({
        token: null,
        gymId: null,
        location: null,
        userId: null,
        onboardingCompleted: false,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  // Called when the API answers 401 (token expired or revoked). Keeps the
  // selected gym so the user lands straight on the login screen.
  expireSession: async () => {
    apiService.setToken(null);
    set({ token: null, userId: null, isAuthenticated: false, isLoading: false, sessionExpired: true });
    clearUserStores();
    try {
      await Promise.all([
        secureStorage.deleteItem(TOKEN_KEY),
        secureStorage.deleteItem(USER_ID_KEY),
        secureStorage.deleteItem(ONBOARDING_KEY),
      ]);
    } catch {}
  },
}));
