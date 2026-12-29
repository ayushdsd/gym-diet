/** Profile photos, Edit profile, change password and delete account. */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true, canDismiss: () => false },
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (fn: any) => require('react').useEffect(fn, [fn]),
}));
const mockSignOut = jest.fn(async () => {});
jest.mock('../services/signOut', () => ({ signOut: () => mockSignOut() }));

import EditProfile from '../app/(tabs)/edit-profile';
import ChangePassword from '../app/(tabs)/change-password';
import DeleteAccount from '../app/(tabs)/delete-account';
import { MemberAvatar } from '../components/launch/MemberAvatar';
import { apiService } from '../services/api';
import { useProfile } from '../store/useProfile';

const PROFILE: any = {
  id: 1, email: 'ayush@example.com', display_name: 'Ayush Sharma', initials: 'AS', avatar_url: null, member_since: '2026-12-14',
  gender: 'male', age: 24, height: 175, weight: 72, targets: { protein: 130, calories: 2600, carbs: 1, fats: 1 }, gym: { id: 1, name: 'Iron Temple', location: 'Delhi' },
};
const apiError = (status: number, detail: string) => new Error(`API Error: ${status} - {"detail":"${detail}"}`);

beforeEach(() => {
  jest.restoreAllMocks();
  mockBack.mockClear();
  mockSignOut.mockClear();
  useProfile.setState({ profile: PROFILE });
});

describe('MemberAvatar', () => {
  const props = { initials: 'AS', bg: '#000', fg: '#fff', testID: 'av' };
  const hidden = { includeHiddenElements: true };
  it('shows initials without a photo, and again if the photo fails', () => {
    const { rerender } = render(<MemberAvatar {...props} />);
    expect(screen.getByText('AS', hidden)).toBeTruthy();
    rerender(<MemberAvatar {...props} url="/avatars/abc.jpg" />);
    const img = screen.getByTestId('av-photo', hidden);
    expect(JSON.stringify(img.props.source)).toContain('https://gym-diet-api.onrender.com/avatars/abc.jpg');
    act(() => img.props.onError({ nativeEvent: { error: 'x' } }));
    expect(screen.queryByTestId('av-photo', hidden)).toBeNull();
    expect(screen.getByText('AS', hidden)).toBeTruthy();
  });
});

describe('Edit profile', () => {
  it('shows the email and when they joined', () => {
    render(<EditProfile />);
    expect(screen.getByText('ayush@example.com')).toBeTruthy();
    expect(screen.getByText('Iron Temple · Member since December 2026')).toBeTruthy();
  });

  it('refuses impossible numbers and an empty name', () => {
    const body = jest.spyOn(apiService, 'updateBody');
    render(<EditProfile />);
    fireEvent.changeText(screen.getByTestId('edit-weight'), '500');
    fireEvent.changeText(screen.getByTestId('edit-name'), '  ');
    fireEvent.press(screen.getByTestId('save-profile'));
    expect(screen.getByText('30 to 300')).toBeTruthy();
    expect(screen.getByText('Add your name')).toBeTruthy();
    expect(body).not.toHaveBeenCalled();
  });

  it('sends only what changed, and leaves targets alone when asked to', async () => {
    const settings = jest.spyOn(apiService, 'updateSettings');
    const body = jest.spyOn(apiService, 'updateBody').mockResolvedValue({ ...PROFILE, weight: 75 });
    render(<EditProfile />);
    fireEvent.changeText(screen.getByTestId('edit-weight'), '75');
    fireEvent.press(screen.getByTestId('recalc'));
    fireEvent.press(screen.getByTestId('save-profile'));
    await waitFor(() => expect(screen.getByText('Profile saved.')).toBeTruthy());
    expect(body).toHaveBeenCalledWith({ recalculate_targets: false, weight: 75 });
    expect(settings).not.toHaveBeenCalled();
  });

  it('asks before throwing edits away', () => {
    render(<EditProfile />);
    fireEvent.press(screen.getByTestId('edit-profile-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    fireEvent.changeText(screen.getByTestId('edit-name'), 'Ayush');
    fireEvent.press(screen.getByTestId('edit-profile-back'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    fireEvent.press(screen.getByText('Discard'));
    expect(mockBack).toHaveBeenCalledTimes(2);
  });
});

describe('Account', () => {
  it('explains a wrong current password under the field', async () => {
    jest.spyOn(apiService, 'changePassword').mockRejectedValue(apiError(400, 'wrong_password'));
    render(<ChangePassword />);
    fireEvent.changeText(screen.getByTestId('current-password'), 'nope');
    fireEvent.changeText(screen.getByTestId('new-password'), 'short');
    fireEvent.press(screen.getByTestId('save-password'));
    expect(screen.getByText('Use at least 8 characters')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('new-password'), 'long-enough');
    fireEvent.press(screen.getByTestId('save-password'));
    await waitFor(() => expect(screen.getByText(/not your current password/)).toBeTruthy());
  });

  it('deletes only with the right password, then signs out', async () => {
    const del = jest.spyOn(apiService, 'deleteAccount').mockRejectedValueOnce(apiError(400, 'wrong_password')).mockResolvedValueOnce({ deleted: true });
    render(<DeleteAccount />);
    fireEvent.press(screen.getByTestId('delete-confirm'));
    expect(del).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('delete-password'), 'x');
    fireEvent.press(screen.getByTestId('delete-confirm'));
    await waitFor(() => expect(screen.getByText(/not your password/)).toBeTruthy());
    expect(mockSignOut).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('delete-confirm'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });
});
