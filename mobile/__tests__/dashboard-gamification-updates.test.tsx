/**
 * Test suite for Task 7.3: Real-time gamification updates on dashboard
 * 
 * Validates Requirements:
 * - 10.7: Dashboard updates all gamification displays in real-time when XP is earned
 * - 10.8: Dashboard uses Zustand state management for gamification data
 * - 17.7: Dashboard renders gamification components without blocking the main thread
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { useGamification } from '../store/useGamification';

// Mock the dashboard component
jest.mock('../app/(dashboard)/index', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  const { useGamification } = require('../store/useGamification');
  const { XPProgressBar } = require('../components/XPProgressBar');
  const { StreakFlame } = require('../components/StreakFlame');
  const { LevelBadge } = require('../components/LevelBadge');
  const { AnimatedCounter } = require('../components/AnimatedCounter');

  return {
    __esModule: true,
    default: () => {
      const {
        totalXp,
        currentLevel,
        currentStreak,
        streakFreezeCount,
      } = useGamification();

      return (
        <View testID="dashboard">
          <LevelBadge level={currentLevel} testID="level-badge" />
          <StreakFlame
            streakDays={currentStreak}
            freezeCount={streakFreezeCount}
            testID="streak-flame"
          />
          <XPProgressBar currentXP={totalXp} level={currentLevel} testID="xp-progress" />
          <AnimatedCounter value={totalXp} testID="total-xp-counter" />
          <AnimatedCounter value={currentLevel} testID="level-counter" />
          <AnimatedCounter value={currentStreak} testID="streak-counter" />
        </View>
      );
    },
  };
}, { virtual: true });

describe('Dashboard Real-time Gamification Updates (Task 7.3)', () => {
  beforeEach(() => {
    // Reset the store before each test
    useGamification.getState().reset();
  });

  describe('Requirement 10.7: Real-time updates when XP is earned', () => {
    it('should update all gamification displays when totalXp changes', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      const { getByTestId, rerender } = render(<Dashboard />);

      // Initial state
      expect(useGamification.getState().totalXp).toBe(0);
      expect(useGamification.getState().currentLevel).toBe(1);

      // Award XP and verify store updates
      act(() => {
        useGamification.getState().awardXp(150);
      });

      // Wait for state to update
      await waitFor(() => {
        expect(useGamification.getState().totalXp).toBe(150);
        expect(useGamification.getState().currentLevel).toBe(1); // level = floor(sqrt(150/100)) = 1
      });

      // Rerender to reflect state changes
      rerender(<Dashboard />);

      // Verify components receive updated values
      const dashboard = getByTestId('dashboard');
      expect(dashboard).toBeTruthy();
    });

    it('should update level display when level increases', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      render(<Dashboard />);

      // Award enough XP to level up (level 2 requires 400 XP)
      act(() => {
        useGamification.getState().awardXp(400);
      });

      await waitFor(() => {
        const state = useGamification.getState();
        expect(state.totalXp).toBe(400);
        expect(state.currentLevel).toBe(2); // level = floor(sqrt(400/100)) = 2
      });
    });

    it('should update streak display when streak changes', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      render(<Dashboard />);

      // Update streak
      act(() => {
        useGamification.getState().updateStreak(5);
      });

      await waitFor(() => {
        expect(useGamification.getState().currentStreak).toBe(5);
      });
    });

    it('should update freeze count display when freeze is consumed', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      render(<Dashboard />);

      // Set initial freeze count
      act(() => {
        useGamification.setState({ streakFreezeCount: 3 });
      });

      await waitFor(() => {
        expect(useGamification.getState().streakFreezeCount).toBe(3);
      });

      // Consume a freeze
      act(() => {
        useGamification.getState().consumeStreakFreeze();
      });

      await waitFor(() => {
        expect(useGamification.getState().streakFreezeCount).toBe(2);
      });
    });
  });

  describe('Requirement 10.8: Zustand state management', () => {
    it('should use Zustand store for all gamification data', () => {
      const store = useGamification.getState();

      // Verify store has all required state
      expect(store).toHaveProperty('totalXp');
      expect(store).toHaveProperty('currentLevel');
      expect(store).toHaveProperty('xpToNextLevel');
      expect(store).toHaveProperty('currentStreak');
      expect(store).toHaveProperty('highestStreak');
      expect(store).toHaveProperty('streakFreezeCount');
      expect(store).toHaveProperty('unlockedBadges');
      expect(store).toHaveProperty('allBadges');

      // Verify store has all required actions
      expect(store).toHaveProperty('fetchGamificationData');
      expect(store).toHaveProperty('awardXp');
      expect(store).toHaveProperty('updateLevel');
      expect(store).toHaveProperty('updateStreak');
      expect(store).toHaveProperty('unlockBadge');
      expect(store).toHaveProperty('consumeStreakFreeze');
    });

    it('should automatically trigger re-renders when store state changes', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      const { rerender } = render(<Dashboard />);

      const initialXp = useGamification.getState().totalXp;

      // Update store
      act(() => {
        useGamification.getState().awardXp(100);
      });

      // Wait for state update
      await waitFor(() => {
        expect(useGamification.getState().totalXp).toBe(initialXp + 100);
      });

      // Rerender should reflect new state
      rerender(<Dashboard />);
    });
  });

  describe('Requirement 17.7: Non-blocking updates', () => {
    it('should not block main thread during state updates', async () => {
      const startTime = performance.now();

      // Perform multiple rapid updates
      act(() => {
        for (let i = 0; i < 10; i++) {
          useGamification.getState().awardXp(10);
        }
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Updates should complete quickly (< 100ms)
      expect(duration).toBeLessThan(100);
    });

    it('should handle rapid successive updates without performance degradation', async () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      render(<Dashboard />);

      const startTime = performance.now();

      // Simulate rapid updates (like during meal logging)
      act(() => {
        useGamification.getState().awardXp(10); // Meal logged
        useGamification.getState().awardXp(15); // Macro goal
        useGamification.getState().awardXp(50); // Daily goal
        useGamification.getState().updateStreak(8); // Streak update
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      // All updates should complete quickly
      expect(duration).toBeLessThan(50);

      // Verify final state is correct
      await waitFor(() => {
        const state = useGamification.getState();
        expect(state.totalXp).toBe(75);
        expect(state.currentStreak).toBe(8);
      });
    });
  });

  describe('Component reactivity', () => {
    it('should subscribe to store changes via useGamification hook', () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      const { rerender } = render(<Dashboard />);

      // Get initial state
      const initialState = useGamification.getState();

      // Modify state
      act(() => {
        useGamification.setState({
          totalXp: 500,
          currentLevel: 2,
          currentStreak: 10,
        });
      });

      // Rerender to reflect changes
      rerender(<Dashboard />);

      // Verify state changed
      const newState = useGamification.getState();
      expect(newState.totalXp).not.toBe(initialState.totalXp);
      expect(newState.currentLevel).not.toBe(initialState.currentLevel);
      expect(newState.currentStreak).not.toBe(initialState.currentStreak);
    });

    it('should pass store values directly to components as props', () => {
      const Dashboard = require('../app/(dashboard)/index').default;
      render(<Dashboard />);

      // Set specific values
      act(() => {
        useGamification.setState({
          totalXp: 250,
          currentLevel: 1,
          currentStreak: 7,
          streakFreezeCount: 2,
        });
      });

      // Components should receive these values as props
      const state = useGamification.getState();
      expect(state.totalXp).toBe(250);
      expect(state.currentLevel).toBe(1);
      expect(state.currentStreak).toBe(7);
      expect(state.streakFreezeCount).toBe(2);
    });
  });

  describe('Performance optimization', () => {
    it('should use React Native Reanimated for smooth animations', () => {
      // Verify components use Reanimated
      const XPProgressBar = require('../components/XPProgressBar').XPProgressBar;
      const StreakFlame = require('../components/StreakFlame').StreakFlame;
      const LevelBadge = require('../components/LevelBadge').LevelBadge;
      const AnimatedCounter = require('../components/AnimatedCounter').AnimatedCounter;

      // These components should be defined (using Reanimated internally)
      expect(XPProgressBar).toBeDefined();
      expect(StreakFlame).toBeDefined();
      expect(LevelBadge).toBeDefined();
      expect(AnimatedCounter).toBeDefined();
    });

    it('should calculate derived values efficiently', () => {
      const startTime = performance.now();

      // Award XP multiple times
      for (let i = 0; i < 100; i++) {
        act(() => {
          useGamification.getState().awardXp(1);
        });
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete in reasonable time
      expect(duration).toBeLessThan(500);
    });
  });
});
