import { API_BASE_URL } from "../config/api";

export type MacroTotals = {
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
};

export type ProgressData = {
  total_xp: number;
  level: number;
  streak_days: number;
  today_progress_percentage: number;
  macro_completion_percentage: number;
};

export type DailyTotals = {
  date: string;
  totals: MacroTotals;
};

export type DayData = {
  date: string;
  status: "completed" | "missed" | "no_data";
  totals: MacroTotals | null;
};

export type MonthlyGoalData = {
  month: string;
  days: DayData[];
  completed_count: number;
  total_days: number;
  completion_rate: number;
};

export type UserTargets = {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  has_custom_targets: boolean;
};

export type ChatMessageResponse = {
  id: number;
  sender: "user" | "ai";
  message: string;
  created_at: string;
};

export type ChatHistoryResponse = {
  messages: ChatMessageResponse[];
};

export type MealType = "breakfast" | "lunch" | "snack" | "dinner";

export type MealItem = {
  food_id: string | null;
  name: string;
  quantity: number;
  unit: string | null;
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
  /** AI drafts only: false when the food wasn't in our list and the numbers are the AI's estimate */
  matched?: boolean;
};

export type Food = {
  id: string;
  name: string;
  aliases: string[];
  unit: string;
  grams: number;
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
  veg: boolean;
  category: string;
};

export type Meal = {
  id: number;
  description: string | null;
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
  created_at: string;
  meal_type?: MealType | null;
  items?: MealItem[] | null;
  source?: string | null;
};

export type MealDraft = {
  items: MealItem[];
  totals: MacroTotals;
  meal_type: MealType | null;
  description: string | null;
};

export type MealPayload = {
  items?: Array<Pick<MealItem, "food_id" | "name" | "quantity" | "unit" | "protein" | "carbs" | "fats">>;
  protein?: number;
  carbs?: number;
  fats?: number;
  description?: string | null;
  meal_type?: MealType | null;
  eaten_at?: string | null;
  source?: "manual" | "food" | "ai" | "repeat" | "favorite";
};

export type Gamification = {
  xp_awarded: number;
  xp_breakdown: Record<string, any>;
  new_total_xp: number;
  level_up: boolean;
  old_level: number;
  new_level: number;
  current_streak: number;
  streak_freeze_earned: boolean;
  badges_unlocked: Array<{ id: number; name: string; description: string; tier: "bronze" | "silver" | "gold"; icon: string }>;
};

export type LogMealResponse = { meal: Meal; gamification: Gamification };

export type EditMealResponse = {
  meal: Meal;
  xp_change: number;
  new_total_xp: number;
  old_level: number;
  new_level: number;
  level_changed: boolean;
  current_streak: number;
};

export type RecentMeal = Meal & { times_logged: number };
export type RecentMealsResponse = { recent: RecentMeal[]; yesterday: Partial<Record<MealType, Meal>> };

export type FavoriteMeal = {
  id: number;
  name: string;
  meal_type: MealType | null;
  items: MealItem[];
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
};

export type SendMessageResponse = {
  reply: string;
  intent?: string;
  /** For intent "log_meal": what the AI understood. Nothing is saved until the user confirms. */
  draft?: MealDraft;
  status?: "need_details";
  /** Old servers logged straight away and returned the meal */
  meal?: Meal;
  gamification?: Gamification;
  averages?: any;
};

export type GamificationProfile = {
  user_id: number;
  total_xp: number;
  current_level: number;
  xp_to_next_level: number;
  current_streak: number;
  highest_streak: number;
  streak_freeze_count: number;
  badges_unlocked_count: number;
  total_badges: number;
  level_progress_percentage: number;
};

export type Badge = {
  id: number;
  name: string;
  description: string;
  tier: "bronze" | "silver" | "gold";
  icon: string;
  unlocked: boolean;
  unlocked_at: string | null;
};

export type BadgesResponse = {
  badges: Badge[];
};

export type XPTransaction = {
  id: number;
  delta: number;
  action_type: "meal_logged" | "macro_goal" | "daily_goal";
  reason: string;
  created_at: string;
};

export type XPHistoryDay = {
  date: string;
  total_xp: number;
  transactions: XPTransaction[];
};

export type XPHistoryResponse = {
  history: XPHistoryDay[];
};

export type UserProfile = {
  id: number;
  email: string;
  goal: string;
  gym: {
    id: number;
    name: string;
    location: string;
    logo_url?: string;
    primary_color?: string;
    description?: string;
  };
};

class ApiService {
  private token: string | null = null;
  public baseUrl = API_BASE_URL;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...(this.token && { Authorization: `Bearer ${this.token}` }),
    };

    const url = `${API_BASE_URL}${endpoint}`;
    console.log(`🌐 API Request: ${options?.method || 'GET'} ${url}`);

    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...headers, ...options?.headers },
      });

      console.log(`📡 API Response: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`❌ API Error ${response.status}:`, errorText);
        throw new Error(`API Error: ${response.status} - ${errorText}`);
      }

      return response.json();
    } catch (error) {
      console.error(`❌ API Request Failed:`, error);
      throw error;
    }
  }

  async getUserProgress(): Promise<ProgressData> {
    return this.request<ProgressData>("/user/progress");
  }

  async getDailyTotals(): Promise<DailyTotals> {
    return this.request<DailyTotals>("/meals/totals/daily");
  }

  async getMonthlyGoals(): Promise<MonthlyGoalData> {
    return this.request<MonthlyGoalData>("/meals/monthly-goals");
  }

  async getUserTargets(): Promise<UserTargets> {
    return this.request<UserTargets>("/user/targets");
  }

  async getChatHistory(): Promise<ChatHistoryResponse> {
    return this.request<ChatHistoryResponse>("/ai/history");
  }

  async sendChatMessage(message: string): Promise<SendMessageResponse> {
    return this.request<SendMessageResponse>("/ai/message", {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  }

  async getGamificationProfile(): Promise<GamificationProfile> {
    return this.request<GamificationProfile>("/gamification/profile");
  }

  async getBadges(): Promise<BadgesResponse> {
    return this.request<BadgesResponse>("/gamification/badges");
  }

  async getXPHistory(days: number): Promise<XPHistoryResponse> {
    return this.request<XPHistoryResponse>(`/gamification/xp-history?days=${days}`);
  }

  async getUserProfile(): Promise<UserProfile> {
    return this.request<UserProfile>("/user/profile");
  }

  // --- Meals ---

  async getTodayMeals(): Promise<Meal[]> {
    return this.request<Meal[]>("/meals/today");
  }

  async logMeal(payload: MealPayload): Promise<LogMealResponse> {
    return this.request<LogMealResponse>("/meals", { method: "POST", body: JSON.stringify(payload) });
  }

  async editMeal(id: number, changes: Partial<MealPayload>): Promise<EditMealResponse> {
    return this.request<EditMealResponse>(`/meals/${id}`, { method: "PATCH", body: JSON.stringify(changes) });
  }

  async repeatMeal(id: number, body: { meal_type?: MealType | null; eaten_at?: string | null } = {}): Promise<LogMealResponse> {
    return this.request<LogMealResponse>(`/meals/${id}/repeat`, { method: "POST", body: JSON.stringify(body) });
  }

  async getRecentMeals(): Promise<RecentMealsResponse> {
    return this.request<RecentMealsResponse>("/meals/recent");
  }

  async getFavorites(): Promise<{ favorites: FavoriteMeal[] }> {
    return this.request<{ favorites: FavoriteMeal[] }>("/meals/favorites");
  }

  async addFavorite(body: { meal_id?: number; name?: string; items?: MealPayload["items"]; protein?: number; carbs?: number; fats?: number; meal_type?: MealType | null }): Promise<FavoriteMeal> {
    return this.request<FavoriteMeal>("/meals/favorites", { method: "POST", body: JSON.stringify(body) });
  }

  async deleteFavorite(id: number): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/meals/favorites/${id}`, { method: "DELETE" });
  }

  async logFavorite(id: number, body: { meal_type?: MealType | null; eaten_at?: string | null } = {}): Promise<LogMealResponse> {
    return this.request<LogMealResponse>(`/meals/favorites/${id}/log`, { method: "POST", body: JSON.stringify(body) });
  }

  async getFoods(): Promise<{ foods: Food[] }> {
    return this.request<{ foods: Food[] }>("/foods");
  }
}

/** The server's error code (e.g. "empty_meal") from an ApiService error, if any. */
export function apiErrorCode(error: unknown): string | null {
  const msg = error instanceof Error ? error.message : String(error);
  const m = msg.match(/"detail"\s*:\s*"([^"]+)"/);
  return m ? m[1] : null;
}

export const apiService = new ApiService();
