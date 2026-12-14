/**
 * Notification Service
 * 
 * Handles scheduling and managing daily reminder notifications
 * for meal logging and goal completion.
 * 
 * Note: Notifications are only supported on iOS and Android (not web)
 */

import { Platform } from 'react-native';

// Conditionally import expo-notifications only on native platforms
let Notifications: any = null;
if (Platform.OS !== 'web') {
  Notifications = require('expo-notifications');
  
  // Configure notification behavior
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Notification identifiers
const NOTIFICATION_IDS = {
  MORNING: 'morning-reminder',
  AFTERNOON: 'afternoon-reminder',
  EVENING: 'evening-reminder',
  GOAL_COMPLETION: 'goal-completion-reminder',
  PROTEIN_BOOST: 'protein-boost-reminder',
};

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web' || !Notifications) {
    console.log('Notifications not supported on web');
    return false;
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Notification permissions not granted');
      return false;
    }

    // Get push token (for future use with push notification service)
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#3B82F6',
      });
    }

    console.log('✅ Notification permissions granted');
    return true;
  } catch (error) {
    console.error('Error requesting notification permissions:', error);
    return false;
  }
}

/**
 * Schedule morning reminder (8-9 AM)
 */
export async function scheduleMorningReminder(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDS.MORNING);

    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_IDS.MORNING,
      content: {
        title: 'Good Morning! 🌅',
        body: 'Start your day right — log your breakfast 🍳',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        hour: 8,
        minute: 30,
        repeats: true,
      },
    });

    console.log('✅ Morning reminder scheduled');
  } catch (error) {
    console.error('Error scheduling morning reminder:', error);
  }
}

/**
 * Schedule afternoon reminder (1-2 PM)
 */
export async function scheduleAfternoonReminder(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDS.AFTERNOON);

    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_IDS.AFTERNOON,
      content: {
        title: 'Lunch Time! 🍛',
        body: "Don't forget to fuel up — log your lunch",
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        hour: 13,
        minute: 0,
        repeats: true,
      },
    });

    console.log('✅ Afternoon reminder scheduled');
  } catch (error) {
    console.error('Error scheduling afternoon reminder:', error);
  }
}

/**
 * Schedule evening reminder (7-8 PM)
 */
export async function scheduleEveningReminder(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDS.EVENING);

    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_IDS.EVENING,
      content: {
        title: 'Dinner Time! 🍽️',
        body: 'Log your dinner and stay on track',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        hour: 19,
        minute: 30,
        repeats: true,
      },
    });

    console.log('✅ Evening reminder scheduled');
  } catch (error) {
    console.error('Error scheduling evening reminder:', error);
  }
}

/**
 * Schedule goal completion reminder (9 PM)
 * Only triggers if daily macros are not completed
 */
export async function scheduleGoalCompletionReminder(shouldSchedule: boolean): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    // Always cancel existing reminder first
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDS.GOAL_COMPLETION);

    if (shouldSchedule) {
      await Notifications.scheduleNotificationAsync({
        identifier: NOTIFICATION_IDS.GOAL_COMPLETION,
        content: {
          title: "You're Almost There! 💪",
          body: "You're close to your goal — finish strong",
          sound: true,
          priority: Notifications.AndroidNotificationPriority.MAX,
        },
        trigger: {
          hour: 21,
          minute: 0,
          repeats: true,
        },
      });

      console.log('✅ Goal completion reminder scheduled');
    } else {
      console.log('✅ Goal completion reminder cancelled (goal already met)');
    }
  } catch (error) {
    console.error('Error scheduling goal completion reminder:', error);
  }
}

/**
 * Schedule protein boost reminder (smart reminder)
 * Only triggers if protein is < 70% by evening
 */
export async function scheduleProteinBoostReminder(shouldSchedule: boolean): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    // Always cancel existing reminder first
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDS.PROTEIN_BOOST);

    if (shouldSchedule) {
      await Notifications.scheduleNotificationAsync({
        identifier: NOTIFICATION_IDS.PROTEIN_BOOST,
        content: {
          title: 'Protein Boost Needed! 🥩',
          body: 'Boost your protein intake today',
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: {
          hour: 18,
          minute: 0,
          repeats: true,
        },
      });

      console.log('✅ Protein boost reminder scheduled');
    } else {
      console.log('✅ Protein boost reminder cancelled (protein goal met)');
    }
  } catch (error) {
    console.error('Error scheduling protein boost reminder:', error);
  }
}

/**
 * Schedule all daily reminders
 */
export async function scheduleAllReminders(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) {
    console.log('Notifications not supported on web');
    return;
  }

  console.log('📅 Scheduling all daily reminders...');
  
  await scheduleMorningReminder();
  await scheduleAfternoonReminder();
  await scheduleEveningReminder();
  
  // Smart reminders will be scheduled dynamically based on user progress
  console.log('✅ All daily reminders scheduled');
}

/**
 * Update smart reminders based on current progress
 */
export async function updateSmartReminders(
  macroTotals: { protein: number; carbs: number; fats: number; calories: number },
  macroTargets: { protein: number; carbs: number; fats: number; calories: number }
): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    // Check if daily goal is completed (all macros within ±10%)
    const proteinProgress = (macroTotals.protein / macroTargets.protein) * 100;
    const carbsProgress = (macroTotals.carbs / macroTargets.carbs) * 100;
    const fatsProgress = (macroTotals.fats / macroTargets.fats) * 100;
    
    const proteinMet = Math.abs(proteinProgress - 100) <= 10;
    const carbsMet = Math.abs(carbsProgress - 100) <= 10;
    const fatsMet = Math.abs(fatsProgress - 100) <= 10;
    
    const dailyGoalCompleted = proteinMet && carbsMet && fatsMet;
    
    // Schedule goal completion reminder only if goal NOT completed
    await scheduleGoalCompletionReminder(!dailyGoalCompleted);
    
    // Schedule protein boost reminder if protein < 70%
    const proteinLow = proteinProgress < 70;
    await scheduleProteinBoostReminder(proteinLow);
    
    console.log('✅ Smart reminders updated', {
      dailyGoalCompleted,
      proteinLow,
      proteinProgress: Math.round(proteinProgress),
    });
  } catch (error) {
    console.error('Error updating smart reminders:', error);
  }
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllNotifications(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    console.log('✅ All notifications cancelled');
  } catch (error) {
    console.error('Error cancelling notifications:', error);
  }
}

/**
 * Get all scheduled notifications (for debugging)
 */
export async function getScheduledNotifications(): Promise<any[]> {
  if (Platform.OS === 'web' || !Notifications) return [];

  try {
    const notifications = await Notifications.getAllScheduledNotificationsAsync();
    console.log('📋 Scheduled notifications:', notifications.length);
    return notifications;
  } catch (error) {
    console.error('Error getting scheduled notifications:', error);
    return [];
  }
}
