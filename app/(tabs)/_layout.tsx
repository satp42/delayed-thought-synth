// T041 + T065 + T066: Tab navigator layout
// Configures Expo Router Tabs with 5 tabs:
// - Journal (active, P1)
// - Reflections (active, P1) -- with unread badge (T065)
// - History (stub)
// - Insights (stub)
// - Settings (stub)
// Uses darkCharcoal (#4a5759) icons, sageGreen (#b0c4b1) active tint.
// DM Serif Display for tab labels.
//
// T065: Badge on Reflections tab showing unreadCount from useReflections hook.
// T066: When app opens, if unread reflections exist, default to Reflections tab.

import React from 'react';
import { Tabs } from 'expo-router';
import { colors } from '../../src/constants/theme';
import { fontFamilies } from '../../src/constants/typography';
import { useReflections } from '../../src/hooks/useReflections';

export default function TabLayout() {
  // T065: Get unread count for badge via hook (not direct repository access)
  const { unreadCount } = useReflections();

  return (
    <Tabs
      // T066: Default to Reflections tab when unread reflections exist
      initialRouteName={unreadCount > 0 ? 'reflections' : 'index'}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.sageGreen,
        tabBarInactiveTintColor: colors.darkCharcoal,
        tabBarStyle: {
          backgroundColor: colors.cream,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontFamily: fontFamilies.heading,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Journal',
          tabBarIcon: ({ color, size }) => null,
        }}
      />
      <Tabs.Screen
        name="reflections"
        options={{
          title: 'Reflections',
          tabBarIcon: ({ color, size }) => null,
          // T065: Show badge with unread count
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: unreadCount > 0 ? {
            backgroundColor: colors.warmPink,
            color: colors.darkCharcoal,
            fontFamily: fontFamilies.bodySemiBold,
            fontSize: 10,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
          } : undefined,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => null,
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size }) => null,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => null,
        }}
      />
    </Tabs>
  );
}
