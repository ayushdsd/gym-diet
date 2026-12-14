import React from "react";
import {
  UtensilsIcon,
  EditIcon,
  TargetIcon,
  FlameIcon,
  TrophyIcon,
  CheckCircleIcon,
  StarIcon,
  SparklesIcon,
  AwardIcon,
  DumbbellIcon,
  ZapIcon,
  IconProps,
} from "./icons/icons";

/**
 * The server stores badge icons as emoji. Emoji render differently on every phone, so the app
 * draws the matching vector icon instead (falls back to an award ribbon).
 */
const map: Record<string, React.ComponentType<IconProps>> = {
  "🍽️": UtensilsIcon,
  "🍽": UtensilsIcon,
  "📝": EditIcon,
  "🎯": TargetIcon,
  "🔥": FlameIcon,
  "🏆": TrophyIcon,
  "💯": CheckCircleIcon,
  "⭐": StarIcon,
  "🌟": SparklesIcon,
  "👑": AwardIcon,
  "💪": DumbbellIcon,
  "⚡": ZapIcon,
};

export function BadgeIcon({ icon, size = 24, color, filled }: { icon: string; size?: number; color?: string; filled?: boolean }) {
  const Comp = map[icon?.trim?.() ?? ""] ?? AwardIcon;
  return <Comp size={size} color={color} filled={filled} />;
}
