/**
 * Back always returns to the page you were on, for the real tab layout and the real router.
 * Both the on-screen button (router.back) and Android's back button are checked.
 */
import React from 'react';
import { BackHandler, Text } from 'react-native';
import { act, renderRouter, screen, fireEvent } from 'expo-router/testing-library';
import { router, useLocalSearchParams, usePathname, Stack } from 'expo-router';
import { PARENT } from '../navigation/tabHistory';
import { resetTo } from '../navigation/goBack';
import { useAuth } from '../store/useAuth';

// expo-router's test kit reaches into an old layout of Jest's "expect" for matchers we don't use
jest.mock('expect/build/matchers', () => ({ __esModule: true, default: {} }), { virtual: true });
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('../components/log/LogSheet', () => ({ LogSheet: () => null }));
jest.mock('../store/useProfile', () => ({ useProfile: { getState: () => ({ load: jest.fn() }) } }));

const Page = () => {
  const params = useLocalSearchParams();
  return <Text testID="where">{`${usePathname()} ${JSON.stringify(params)}`}</Text>;
};
const NAMES = ['index', 'coach', 'gym', 'you', 'add-meal-placeholder', ...Object.keys(PARENT)];

function start(initialUrl = '/') {
  useAuth.setState({ token: 't', isAuthenticated: true, isLoading: false, gymId: 1 });
  const pages: Record<string, any> = {
    _layout: () => <Stack screenOptions={{ headerShown: false }} />,
    '(tabs)/_layout': require('../app/(tabs)/_layout').default,
    '(auth)/_layout': () => <Stack />,
    '(auth)/login': Page,
    '(auth)/register': Page,
    share: Page,
  };
  for (const n of NAMES) pages[`(tabs)/${n}`] = Page;
  renderRouter(pages, { initialUrl });
}

// Android asks the newest listener first and stops at the first one that says it handled it
const listeners: (() => boolean | null | undefined)[] = [];
beforeEach(() => {
  jest.runOnlyPendingTimers();
  listeners.length = 0;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e: any, fn: any) => {
    listeners.push(fn);
    return { remove: () => void listeners.splice(listeners.indexOf(fn), 1) } as any;
  });
});
const pressAndroidBack = () => [...listeners].reverse().some((fn) => fn());

const go = (href: any) => act(() => router.push(href));
const replace = (href: any) => act(() => router.replace(href));
const back = () => act(() => router.back());
const at = () => screen.getPathname();
const params = () => screen.getSearchParams();
const tab = (name: string) => act(() => fireEvent.press(screen.getByTestId(`tab-${name}`)));

describe('back goes to the last page', () => {
  it('returns from every page to the page that opened it', () => {
    start();
    for (const name of Object.keys(PARENT)) {
      for (const from of ['coach', 'gym', 'you']) {
        go(`/(tabs)/${from}`);
        go(`/(tabs)/${name}`);
        expect(at()).toBe(`/${name}`);
        back();
        expect(at()).toBe(`/${from}`);
      }
    }
  });

  it('walks back step by step through several pages', () => {
    start();
    tab('you');
    go('/(tabs)/settings');
    go('/(tabs)/edit-profile');
    back();
    expect(at()).toBe('/settings');
    back();
    expect(at()).toBe('/you');
    back();
    expect(at()).toBe('/');
    expect(router.canGoBack()).toBe(false); // Android closes the app from here
  });

  it("works with Android's back button", () => {
    start();
    tab('coach');
    go('/(tabs)/plans');
    act(() => pressAndroidBack());
    expect(at()).toBe('/coach');
    act(() => pressAndroidBack());
    expect(at()).toBe('/');
  });

  it('remembers which exercise and plan you were looking at', () => {
    start();
    tab('coach');
    go({ pathname: '/(tabs)/plan', params: { template: 'ppl' } });
    go({ pathname: '/(tabs)/exercise', params: { id: '1' } });
    go({ pathname: '/(tabs)/exercise', params: { id: '2' } });
    go('/(tabs)/credits');
    back();
    expect(params()).toEqual({ id: '2' });
    back();
    expect([at(), params()]).toEqual(['/exercise', { id: '1' }]);
    back();
    expect([at(), params()]).toEqual(['/plan', { template: 'ppl' }]);
    back();
    expect(at()).toBe('/coach');
  });

  it('goes between tabs in the order you visited them', () => {
    start();
    tab('gym');
    tab('you');
    tab('gym');
    back();
    expect(at()).toBe('/you');
    back();
    expect(at()).toBe('/');
  });

  it('tapping the tab you are in goes to its first page, not deeper into history', () => {
    start();
    tab('you');
    go('/(tabs)/settings');
    go('/(tabs)/change-password');
    tab('you');
    expect(at()).toBe('/you');
    back();
    expect(at()).toBe('/');
  });

  it('never reopens a finished workout or a saved plan', () => {
    start();
    tab('coach');
    go('/(tabs)/plans');
    go({ pathname: '/(tabs)/plan', params: { template: 'ppl' } });
    replace('/(tabs)/coach'); // plan saved
    back();
    expect(at()).toBe('/');

    tab('coach');
    go({ pathname: '/(tabs)/workout', params: { day: '0' } });
    act(() => router.setParams({ day: '' }));
    go({ pathname: '/(tabs)/exercise', params: { id: '1' } });
    back();
    expect([at(), params()]).toEqual(['/workout', { day: '' }]);
    replace('/(tabs)/workout-done');
    replace('/(tabs)/coach');
    back();
    expect(at()).toBe('/');
  });

  it('a page opened directly goes back to its tab, then Today', () => {
    start('/settings');
    expect(at()).toBe('/settings');
    back();
    expect(at()).toBe('/you');
    back();
    expect(at()).toBe('/');
  });

  it('comes back from share to the page under it', () => {
    start();
    tab('you');
    go('/(tabs)/progress');
    go('/share');
    back();
    expect(at()).toBe('/progress');
    back();
    expect(at()).toBe('/you');
  });

  it('signing out leaves nothing to go back to, even from a page on top', () => {
    start();
    tab('you');
    go('/share');
    act(() => {
      useAuth.setState({ token: null, isAuthenticated: false });
      resetTo('/(auth)/login');
    });
    expect(at()).toBe('/login');
    expect(router.canGoBack()).toBe(false);
  });

  it('login and register do not pile up', () => {
    start();
    act(() => useAuth.setState({ token: null, isAuthenticated: false }));
    expect(at()).toBe('/login');
    for (let i = 0; i < 3; i++) {
      go('/(auth)/register');
      act(() => router.dismissTo('/(auth)/login'));
    }
    expect(at()).toBe('/login');
    expect(router.canGoBack()).toBe(false);
  });
});
