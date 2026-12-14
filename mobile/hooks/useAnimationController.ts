import { useState, useCallback, useEffect, useRef } from "react";

/**
 * Animation queue item type
 * - type: The type of animation to trigger
 * - data: Animation-specific data payload
 * - priority: Lower number = higher priority (1 = highest)
 */
export type AnimationQueue = {
  type: "xp" | "level_up" | "badge";
  data: any;
  priority: number;
};

type Badge = {
  id: number;
  name: string;
  description: string;
  tier: string;
  icon: string;
};

/**
 * Animation controller hook for managing gamification animations
 * 
 * Manages a priority-based queue of animations:
 * - Priority 1: Level-up animations (shown first - highest priority)
 * - Priority 2: Badge animations (shown second - medium priority)
 * - Priority 3: XP animations (shown last - lowest priority)
 * 
 * Animations are processed sequentially with delays between them to prevent
 * overwhelming the user with simultaneous animations.
 * 
 * Includes error handling to ensure animation failures don't block user flow (Requirement 15.7).
 * 
 * **Validates: Requirements 6.5, 7.8, 8.6, 8.8, 15.7**
 */
export const useAnimationController = () => {
  const [queue, setQueue] = useState<AnimationQueue[]>([]);
  const [currentAnimation, setCurrentAnimation] = useState<AnimationQueue | null>(null);
  const isProcessingRef = useRef(false);
  const processingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Add an animation to the queue, sorted by priority
   * Lower priority number = higher priority (processed first)
   */
  const queueAnimation = useCallback((animation: AnimationQueue) => {
    setQueue((prevQueue) => {
      // Insert animation in priority order (lower number = higher priority)
      const newQueue = [...prevQueue];
      const insertIndex = newQueue.findIndex((item) => item.priority > animation.priority);
      
      if (insertIndex === -1) {
        // No item with lower priority found, add to end
        newQueue.push(animation);
      } else {
        // Insert before the first item with lower priority
        newQueue.splice(insertIndex, 0, animation);
      }
      
      return newQueue;
    });
  }, []);

  /**
   * Process the animation queue sequentially
   * Displays animations one at a time with appropriate delays
   */
  const processQueue = useCallback(() => {
    if (isProcessingRef.current) {
      return;
    }

    setQueue((prevQueue) => {
      if (prevQueue.length === 0) {
        isProcessingRef.current = false;
        return prevQueue;
      }

      isProcessingRef.current = true;
      const [nextAnimation, ...remainingQueue] = prevQueue;
      
      // Set current animation to display
      setCurrentAnimation(nextAnimation);

      // Calculate delay based on animation type
      let delay = 300; // Default delay
      
      if (nextAnimation.type === "level_up") {
        delay = 500; // 500ms after level-up
      } else if (nextAnimation.type === "badge") {
        delay = 1000; // 1000ms between badges
      }

      // Clear animation and process next after delay
      processingTimeoutRef.current = setTimeout(() => {
        setCurrentAnimation(null);
        isProcessingRef.current = false;
        
        // Trigger processing of next animation if queue not empty
        if (remainingQueue.length > 0) {
          setTimeout(() => {
            processQueue();
          }, delay);
        }
      }, delay);

      return remainingQueue;
    });
  }, []);

  /**
   * Trigger processing when queue changes
   */
  useEffect(() => {
    if (queue.length > 0 && !isProcessingRef.current) {
      processQueue();
    }
  }, [queue, processQueue]);

  /**
   * Cleanup timeout on unmount
   */
  useEffect(() => {
    return () => {
      if (processingTimeoutRef.current) {
        clearTimeout(processingTimeoutRef.current);
      }
    };
  }, []);

  /**
   * Queue a level-up celebration animation
   * Priority: 1 (highest priority - shown first)
   * 
   * Includes error handling to prevent animation failures from blocking flow (Requirement 15.7).
   * 
   * @param level - The new level reached
   * @param streakFreezeEarned - Whether a streak freeze was earned at this level
   */
  const triggerLevelUpAnimation = useCallback(
    (level: number, streakFreezeEarned: boolean) => {
      try {
        queueAnimation({
          type: "level_up",
          data: { level, streakFreezeEarned },
          priority: 1,
        });
      } catch (error) {
        // Log error but don't block flow (Requirement 15.7)
        console.error("Failed to queue level-up animation:", error);
      }
    },
    [queueAnimation]
  );

  /**
   * Queue a badge unlock popup animation
   * Priority: 2 (medium priority - shown second)
   * 
   * Includes error handling to prevent animation failures from blocking flow (Requirement 15.7).
   * 
   * @param badge - The badge that was unlocked
   */
  const triggerBadgeAnimation = useCallback(
    (badge: Badge) => {
      try {
        queueAnimation({
          type: "badge",
          data: badge,
          priority: 2,
        });
      } catch (error) {
        // Log error but don't block flow (Requirement 15.7)
        console.error("Failed to queue badge animation:", error);
      }
    },
    [queueAnimation]
  );

  /**
   * Queue an XP gain animation
   * Priority: 3 (lowest priority - shown last)
   * 
   * Includes error handling to prevent animation failures from blocking flow (Requirement 15.7).
   * 
   * @param amount - The amount of XP gained
   */
  const triggerXPAnimation = useCallback(
    (amount: number) => {
      try {
        queueAnimation({
          type: "xp",
          data: { amount },
          priority: 3,
        });
      } catch (error) {
        // Log error but don't block flow (Requirement 15.7)
        console.error("Failed to queue XP animation:", error);
      }
    },
    [queueAnimation]
  );

  return {
    currentAnimation,
    triggerXPAnimation,
    triggerLevelUpAnimation,
    triggerBadgeAnimation,
  };
};
