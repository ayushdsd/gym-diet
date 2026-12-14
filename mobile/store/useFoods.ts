import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiService, Food } from "../services/api";

const CACHE_KEY = "foods:v1";

type FoodsState = {
  foods: Food[];
  byId: Record<string, Food>;
  loaded: boolean;
  /** Loads the food list: from the phone first (instant, works offline), then refreshes from the server. */
  load: () => Promise<void>;
};

function index(foods: Food[]) {
  return Object.fromEntries(foods.map((f) => [f.id, f]));
}

export const useFoods = create<FoodsState>((set, get) => ({
  foods: [],
  byId: {},
  loaded: false,
  load: async () => {
    if (!get().loaded) {
      try {
        const cached = await AsyncStorage.getItem(CACHE_KEY);
        if (cached) {
          const foods = JSON.parse(cached) as Food[];
          set({ foods, byId: index(foods), loaded: true });
        }
      } catch {
        // ignore a bad cache
      }
    }
    try {
      const { foods } = await apiService.getFoods();
      if (Array.isArray(foods) && foods.length) {
        set({ foods, byId: index(foods), loaded: true });
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(foods)).catch(() => {});
      }
    } catch {
      // offline: keep the cached list
    }
  },
}));
