import { create } from "zustand";

export interface GymBanner {
  id: number;
  image_url?: string;
  title: string;
  subtitle?: string;
  action_button?: string;
  action_url?: string;
  gradient_start?: string;
  gradient_end?: string;
}

export interface GymData {
  id: number;
  name: string;
  location?: string;
  logo_url?: string;
  primary_color?: string;
  banner_images?: string[];
  description?: string;
  banners?: GymBanner[];
}

interface GymState {
  gymData: GymData | null;
  isLoading: boolean;
  setGymData: (data: GymData) => void;
  clearGymData: () => void;
  getPrimaryColor: () => string;
  getLogoUrl: () => string | null;
}

const DEFAULT_PRIMARY_COLOR = "#3B82F6";
const DEFAULT_LOGO = null;

export const useGym = create<GymState>((set, get) => ({
  gymData: null,
  isLoading: false,

  setGymData: (data: GymData) => {
    set({ gymData: data, isLoading: false });
  },

  clearGymData: () => {
    set({ gymData: null, isLoading: false });
  },

  getPrimaryColor: () => {
    const { gymData } = get();
    return gymData?.primary_color || DEFAULT_PRIMARY_COLOR;
  },

  getLogoUrl: () => {
    const { gymData } = get();
    return gymData?.logo_url || DEFAULT_LOGO;
  },
}));
