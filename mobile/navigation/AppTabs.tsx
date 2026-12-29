import { withLayoutContext } from 'expo-router';
import {
  BottomTabNavigationEventMap,
  BottomTabNavigationOptions,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import type { ParamListBase, TabNavigationState } from '@react-navigation/native';
import React from 'react';
import { tabHistoryRouter } from './tabHistory';

const { Navigator } = createBottomTabNavigator();

function HistoryTabs(props: React.ComponentProps<typeof Navigator>) {
  return <Navigator {...props} backBehavior="fullHistory" UNSTABLE_router={tabHistoryRouter} />;
}

/** expo-router's Tabs with a back button that returns to the last page (see tabHistory.ts). */
export const AppTabs = withLayoutContext<
  BottomTabNavigationOptions,
  typeof HistoryTabs,
  TabNavigationState<ParamListBase>,
  BottomTabNavigationEventMap
>(HistoryTabs);
