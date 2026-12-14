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

export type SendMessageResponse = {
  reply: string;
  intent?: string;
  meal?: {
    id: number;
    description: string;
    protein: number;
    carbs: number;
    fats: number;
    calories: number;
    created_at: string;
  };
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
}

export const apiService = new ApiService();
