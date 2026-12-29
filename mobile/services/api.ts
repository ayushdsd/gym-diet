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
  source?: MealSource;
};

export type MealSource = "manual" | "food" | "ai" | "photo" | "voice" | "repeat" | "favorite";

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
  key?: string | null;
  name: string;
  description: string;
  tier: "bronze" | "silver" | "gold";
  rarity?: "common" | "rare" | "legendary";
  icon: string;
  unlocked: boolean;
  unlocked_at: string | null;
  owned_percent?: number;
  progress?: { current: number; goal: number } | null;
};

export type BadgesResponse = {
  badges: Badge[];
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

export type XPHistoryResponse = {
  history: XPHistoryDay[];
};

export type GoalType = "muscle_gain" | "recomp" | "maintenance" | "fat_loss";
export type FoodStyle = "veg" | "egg" | "nonveg" | "jain";
export type MealTime = { time: string; on: boolean };
export type MealTimes = Record<MealType, MealTime>;

export type UserProfile = {
  id: number;
  email: string;
  display_name: string;
  initials: string;
  /** Path on the API, e.g. "/avatars/<key>.jpg". Missing on servers without photos. */
  avatar_url?: string | null;
  member_since?: string | null;
  goal: string;
  goal_type: GoalType | null;
  gender: "male" | "female" | null;
  age: number | null;
  height: number | null;
  weight: number | null;
  food_style: FoodStyle | null;
  meal_times: MealTimes;
  track_weight: boolean;
  board_opt_out: boolean;
  festival_until: string | null;
  level: number;
  targets: { calories: number; protein: number; carbs: number; fats: number };
  protein_per_kg: number | null;
  protein_default_per_kg: number;
  protein_limits: { min: number; max: number };
  calorie_floor: number;
  ai_meals_logged: number;
  onboarding_completed: boolean;
  gym: { id: number; name: string; location: string; is_solo?: boolean } | null;
};

export type SettingsUpdate = Partial<{
  display_name: string | null;
  food_style: FoodStyle;
  meal_times: Partial<MealTimes>;
  track_weight: boolean;
  board_opt_out: boolean;
  goal_type: GoalType;
  festival_days: number;
}>;

export type OnboardingPayload = {
  gender: "male" | "female";
  age: number;
  height: number;
  weight: number;
  goal_type: GoalType;
  food_style?: FoodStyle;
  meal_times?: Partial<MealTimes>;
  display_name?: string | null;
  protein_target?: number | null;
};

export type Checkin = {
  date: string;
  water_glasses: number;
  water_goal: number;
  energy: number | null;
  note: string | null;
  week_energy: number | null;
  latest_note: string | null;
};

export type WeightResponse = { track_weight: boolean; latest: { date: string; kg: number } | null; entries: { date: string; kg: number }[] };

export type ConsistencyDay = {
  date: string;
  future: boolean;
  today: boolean;
  logged: boolean;
  protein_hit: boolean;
  freeze: boolean;
  paused: boolean;
  protein: number;
  protein_pct: number;
};

export type Consistency = {
  month: string;
  month_label: string;
  protein_target: number;
  days: ConsistencyDay[];
  logged_days: number;
  protein_days: number;
  last_week: {
    start: string;
    end: string;
    days: { date: string; logged: boolean; protein: number; protein_pct: number; protein_hit: boolean }[];
    protein_days: number;
    logged_days: number;
  };
};

export type StreakSummary = {
  current_streak: number;
  best_streak: number;
  logged_today: boolean;
  freezes: number;
  freeze_cap: number;
  next_freeze: string;
  festival_until: string | null;
  festival_max_days: number;
  bands: { week: number; days: ("active" | "freeze" | "paused")[] }[];
  milestones: { days: number; reached: boolean }[];
  next_milestone: number | null;
  repair: { available: boolean; date: string };
};

export type BoardRow = {
  rank: number;
  user_id: number;
  name: string;
  initials: string;
  avatar_url?: string | null;
  points: number;
  logged_days: number;
  protein_days: number;
  win: string;
  bumps: number;
  bumped_by_me: boolean;
  is_me: boolean;
};

export type Board = {
  gym: { id: number; name: string } | null;
  /** True for the Solo league: everyone who signed up without a gym */
  solo?: boolean;
  week: number;
  week_id: string;
  starts: string;
  resets_on: string;
  points_rule: { logged_day: number; protein_day: number };
  opted_out: boolean;
  members: number;
  me: BoardRow | null;
  to_next: { rank: number; points: number } | null;
  podium: BoardRow[];
  rows: BoardRow[];
  coach: { name: string; tip: string };
};

export type GymPost = {
  id: number;
  kind: "announcement" | "event";
  title: string;
  body: string | null;
  tag: string | null;
  pinned: boolean;
  starts_at: string | null;
  place: string | null;
  created_at: string | null;
};

export type GymMembership = {
  plan_name: string;
  member_code: string | null;
  started_on: string;
  expires_on: string;
  days_left: number;
  total_days: number;
  status: "active" | "renew_soon" | "expired";
  perks: string[];
};

export type GymHub = {
  gym: {
    id: number;
    name: string;
    location: string;
    brand_color: string | null;
    tagline: string | null;
    logo_url: string | null;
    address: string | null;
    hours: string | null;
    phone: string | null;
    whatsapp: string | null;
    maps_url: string | null;
  };
  announcements: GymPost[];
  events: GymPost[];
  membership: GymMembership | null;
};

export type AIQuota = { paywall: boolean; used_this_week: number; limit: number | null; remaining: number | null };

export type AIDraft = MealDraft & {
  reply?: string | null;
  engine?: "ai" | "local";
  text?: string;
  unknown?: string[];
  source: "ai" | "photo" | "voice";
  quota?: AIQuota;
};

// --- Workouts ---
export type PlanExercise = { id: number; sets: number; reps: string };
export type PlanDay = { name: string; exercises: PlanExercise[] };
export type WorkoutPlan = { id?: number; name: string; template: string | null; days: PlanDay[]; next_day?: number };
export type WorkoutSetIn = { kg: number; reps: number };
export type WorkoutPayload = {
  client_id: string;
  name: string;
  plan_day: number | null;
  started_at: string;
  finished_at: string;
  exercises: { id: number; sets: WorkoutSetIn[] }[];
};
export type PR = { exercise_id: number; kind: "weight" | "e1rm" | "reps"; value: number; previous: number };
export type WorkoutSummary = {
  id: number;
  name: string;
  plan_day: number | null;
  started_at: string;
  finished_at: string;
  duration_s: number;
  volume_kg: number;
  set_count: number;
  exercise_count: number;
  exercise_ids: number[];
  prs: PR[];
  xp_awarded: number;
  exercises?: { id: number; sets: WorkoutSetIn[] }[];
};
export type SaveWorkoutResponse = {
  session: WorkoutSummary;
  prs: PR[];
  xp_awarded: number;
  new_total_xp: number;
  level_up: boolean;
  new_level?: number;
  duplicate: boolean;
};
export type LastSets = Record<string, { date: string; sets: WorkoutSetIn[]; best_kg: number; best_e1rm: number }>;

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
        if (__DEV__) console.warn(`API Error ${response.status}:`, errorText.slice(0, 300));
        throw new Error(`API Error: ${response.status} - ${errorText}`);
      }

      return response.json();
    } catch (error) {
      console.error(`❌ API Request Failed:`, error);
      throw error;
    }
  }

  // --- Workouts ---

  async getWorkoutPlan(): Promise<{ plan: WorkoutPlan | null }> {
    return this.request<{ plan: WorkoutPlan | null }>("/workouts/plan");
  }

  async saveWorkoutPlan(plan: WorkoutPlan): Promise<{ plan: WorkoutPlan }> {
    const body = { name: plan.name, template: plan.template, days: plan.days };
    return this.request<{ plan: WorkoutPlan }>("/workouts/plan", { method: "PUT", body: JSON.stringify(body) });
  }

  async deleteWorkoutPlan(): Promise<{ plan: null }> {
    return this.request<{ plan: null }>("/workouts/plan", { method: "DELETE" });
  }

  async saveWorkout(payload: WorkoutPayload): Promise<SaveWorkoutResponse> {
    return this.request<SaveWorkoutResponse>("/workouts/sessions", { method: "POST", body: JSON.stringify(payload) });
  }

  async getWorkouts(limit = 20): Promise<{ sessions: WorkoutSummary[]; this_week: number; total: number }> {
    return this.request(`/workouts/sessions?limit=${limit}`);
  }

  async getWorkout(id: number): Promise<{ session: WorkoutSummary }> {
    return this.request(`/workouts/sessions/${id}`);
  }

  async deleteWorkout(id: number): Promise<{ deleted: boolean }> {
    return this.request(`/workouts/sessions/${id}`, { method: "DELETE" });
  }

  async getLastSets(ids: number[]): Promise<{ last: LastSets }> {
    return this.request(`/workouts/last?ids=${ids.slice(0, 40).join(",")}`);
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

  async getSoloGym(): Promise<{ id: number; name: string; location: string; is_solo: boolean }> {
    return this.request("/gyms/solo");
  }

  async getGyms(location?: string): Promise<{ id: number; name: string; location: string }[]> {
    return this.request(`/gyms${location ? `?location=${encodeURIComponent(location)}` : ""}`);
  }

  async deleteMeal(id: number): Promise<any> {
    return this.request<any>(`/meals/${id}`, { method: "DELETE" });
  }

  // --- Launch design ---

  async completeOnboarding(body: OnboardingPayload): Promise<{ targets: UserProfile["targets"] }> {
    return this.request("/user/onboarding", { method: "POST", body: JSON.stringify(body) });
  }

  async updateSettings(body: SettingsUpdate): Promise<UserProfile> {
    return this.request<UserProfile>("/user/settings", { method: "PATCH", body: JSON.stringify(body) });
  }

  async updateBody(body: { gender?: "male" | "female"; age?: number; height?: number; weight?: number; recalculate_targets?: boolean }): Promise<UserProfile> {
    return this.request<UserProfile>("/user/body", { method: "PATCH", body: JSON.stringify(body) });
  }

  async uploadAvatar(imageBase64: string): Promise<UserProfile> {
    return this.request<UserProfile>("/user/avatar", { method: "PUT", body: JSON.stringify({ image: imageBase64 }) });
  }

  async removeAvatar(): Promise<UserProfile> {
    return this.request<UserProfile>("/user/avatar", { method: "DELETE" });
  }

  async changePassword(current: string, next: string): Promise<{ success: boolean }> {
    return this.request("/user/password", { method: "POST", body: JSON.stringify({ current_password: current, new_password: next }) });
  }

  async deleteAccount(password: string): Promise<{ deleted: boolean }> {
    return this.request("/user/delete-account", { method: "POST", body: JSON.stringify({ password }) });
  }

  async updateTargets(body: { protein?: number; calories?: number }): Promise<{ targets: UserProfile["targets"]; warning: string | null }> {
    return this.request("/user/targets", { method: "PATCH", body: JSON.stringify(body) });
  }

  async changeGym(gymId: number): Promise<{ access_token: string; gym_id: number; gym: { id: number; name: string; location: string } }> {
    return this.request("/user/gym", { method: "PATCH", body: JSON.stringify({ gym_id: gymId }) });
  }

  async getCheckin(): Promise<Checkin> {
    return this.request<Checkin>("/user/checkin");
  }

  async updateCheckin(body: Partial<Pick<Checkin, "water_glasses" | "energy" | "note">>): Promise<Checkin> {
    return this.request<Checkin>("/user/checkin", { method: "PUT", body: JSON.stringify(body) });
  }

  async getWeight(): Promise<WeightResponse> {
    return this.request<WeightResponse>("/user/weight");
  }

  async logWeight(kg: number): Promise<WeightResponse> {
    return this.request<WeightResponse>("/user/weight", { method: "POST", body: JSON.stringify({ kg }) });
  }

  async getConsistency(month?: string): Promise<Consistency> {
    return this.request<Consistency>(`/meals/consistency${month ? `?month=${month}` : ""}`);
  }

  async getStreak(): Promise<StreakSummary> {
    return this.request<StreakSummary>("/gamification/streak");
  }

  async getBoard(): Promise<Board> {
    return this.request<Board>("/board");
  }

  async getGymHub(): Promise<GymHub> {
    return this.request<GymHub>("/gyms/me/hub");
  }

  async toggleBump(userId: number): Promise<{ user_id: number; bumped_by_me: boolean; bumps: number }> {
    return this.request(`/board/${userId}/bump`, { method: "POST" });
  }

  async parseMeal(text: string): Promise<AIDraft> {
    return this.request<AIDraft>("/ai/parse", { method: "POST", body: JSON.stringify({ text }) });
  }

  async parsePhoto(imageBase64: string, note?: string): Promise<AIDraft> {
    return this.request<AIDraft>("/ai/photo", { method: "POST", body: JSON.stringify({ image: imageBase64, note }) });
  }

  async parseVoice(audioBase64: string, format: string, language: "hinglish" | "en" | "hi"): Promise<AIDraft> {
    return this.request<AIDraft>("/ai/voice", { method: "POST", body: JSON.stringify({ audio: audioBase64, format, language }) });
  }

  async getAIQuota(): Promise<AIQuota> {
    return this.request<AIQuota>("/ai/quota");
  }
}

/** The server's error code (e.g. "empty_meal") from an ApiService error, if any. */
export function apiErrorCode(error: unknown): string | null {
  const msg = error instanceof Error ? error.message : String(error);
  const m = msg.match(/"detail"\s*:\s*"([^"]+)"/);
  return m ? m[1] : null;
}

export const apiService = new ApiService();
