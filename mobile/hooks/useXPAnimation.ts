import { useState, useCallback } from "react";

type BadgeUnlock = {
  title: string;
  description: string;
  icon: string;
};

export const useXPAnimation = () => {
  const [xpGain, setXpGain] = useState<number | null>(null);
  const [badgeUnlock, setBadgeUnlock] = useState<BadgeUnlock | null>(null);

  const triggerXPGain = useCallback((amount: number) => {
    setXpGain(amount);
  }, []);

  const clearXPGain = useCallback(() => {
    setXpGain(null);
  }, []);

  const triggerBadgeUnlock = useCallback((badge: BadgeUnlock) => {
    setBadgeUnlock(badge);
  }, []);

  const clearBadgeUnlock = useCallback(() => {
    setBadgeUnlock(null);
  }, []);

  const checkForBadgeUnlock = useCallback((oldLevel: number, newLevel: number, streakDays: number) => {
    // Level milestones
    if (newLevel > oldLevel) {
      if (newLevel === 5) {
        triggerBadgeUnlock({
          title: "Getting Started!",
          description: "You've reached Level 5",
          icon: "🌟",
        });
      } else if (newLevel === 10) {
        triggerBadgeUnlock({
          title: "Dedicated!",
          description: "You've reached Level 10",
          icon: "💪",
        });
      } else if (newLevel === 20) {
        triggerBadgeUnlock({
          title: "Nutrition Master!",
          description: "You've reached Level 20",
          icon: "🏆",
        });
      } else if (newLevel === 50) {
        triggerBadgeUnlock({
          title: "Legendary!",
          description: "You've reached Level 50",
          icon: "👑",
        });
      }
    }

    // Streak milestones
    if (streakDays === 7) {
      triggerBadgeUnlock({
        title: "Week Warrior!",
        description: "7 day streak achieved",
        icon: "🔥",
      });
    } else if (streakDays === 30) {
      triggerBadgeUnlock({
        title: "Monthly Master!",
        description: "30 day streak achieved",
        icon: "🔥",
      });
    } else if (streakDays === 100) {
      triggerBadgeUnlock({
        title: "Century Club!",
        description: "100 day streak achieved",
        icon: "💯",
      });
    }
  }, [triggerBadgeUnlock]);

  return {
    xpGain,
    badgeUnlock,
    triggerXPGain,
    clearXPGain,
    triggerBadgeUnlock,
    clearBadgeUnlock,
    checkForBadgeUnlock,
  };
};
