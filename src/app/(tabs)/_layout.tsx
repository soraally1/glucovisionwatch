import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, View } from 'react-native';

import { GlucoIcon, GlucoIconName } from '@/components/gluco-custom-icons';
import { BrandPalette } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';

export default function TabsLayout() {
  const { user } = useAuth();
  const { samples, incomingPacket } = useWatch();
  const isDeveloper = user?.isDeveloper === true;

  const pendingCount =
    samples.filter((s) => s.verificationStatus === 'pending_needle').length +
    (incomingPacket ? 1 : 0);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: BrandPalette.ink,
        tabBarStyle: {
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: Platform.OS === 'ios' ? 26 : 16,
          height: 66,
          paddingTop: 0,
          paddingBottom: 0,
          paddingHorizontal: 8,
          borderRadius: 999,
          borderTopWidth: 0,
          backgroundColor: '#FFFFFF',
          shadowColor: BrandPalette.ink,
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        },
        tabBarItemStyle: {
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 8,
        },
        tabBarIconStyle: {
          width: 46,
          height: 46,
        },
      }}>
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dasbor',
          tabBarIcon: ({ focused }) => <TabIconBubble focused={focused} icon="home-watch" />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Pindai',
          tabBarIcon: ({ focused }) => <TabIconBubble focused={focused} icon="pulse-watch" />,
        }}
      />
      <Tabs.Screen
        name="calibrate"
        options={{
          title: 'Kalibrasi',
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: BrandPalette.gold,
            color: BrandPalette.ink,
            fontSize: 10,
            fontWeight: '800',
          },
          tabBarIcon: ({ focused }) => <TabIconBubble focused={focused} icon="droplet-plus" />,
        }}
      />
      <Tabs.Screen
        name="developer"
        options={{
          title: 'Developer',
          href: isDeveloper ? '/developer' : null,
          tabBarIcon: ({ focused }) => <TabIconBubble focused={focused} icon="lab-droplet" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused }) => <TabIconBubble focused={focused} icon="user-badge" />,
        }}
      />
    </Tabs>
  );
}

function TabIconBubble({
  focused,
  icon,
}: {
  focused: boolean;
  icon: GlucoIconName;
}) {
  return (
    <View
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? BrandPalette.crimson : 'transparent',
      }}>
      <GlucoIcon
        name={icon}
        size={22}
        color={focused ? '#FFFFFF' : BrandPalette.ink}
        accentColor={focused ? BrandPalette.gold : BrandPalette.vermilion}
      />
    </View>
  );
}
