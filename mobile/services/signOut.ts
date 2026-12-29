import { useAuth } from '../store/useAuth';
import { useProfile } from '../store/useProfile';
import { resetTo } from '../navigation/goBack';
import { cancelAllNotifications } from './notificationService';

/** Log out on this phone: stop reminders, forget the member, back to the first screen. */
export async function signOut() {
  await cancelAllNotifications().catch(() => {});
  useProfile.getState().reset();
  await useAuth.getState().logout();
  resetTo('/(auth)/select-location');
}
