import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import DashboardScreen from '../screens/DashboardScreen';
import DevicesScreen from '../screens/DevicesScreen';
import TagMonitorScreen from '../screens/TagMonitorScreen';
import AlarmScreen from '../screens/AlarmScreen';
import HistoryScreen from '../screens/HistoryScreen';
import AddDeviceScreen from '../screens/AddDeviceScreen';
import AddTagScreen from '../screens/AddTagScreen';
import AddAlarmDefScreen from '../screens/AddAlarmDefScreen';
import useStore from '../store/useStore';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const COLORS = {
  bg: '#0A0A1A',
  surface: '#141428',
  primary: '#00D4FF',
  accent: '#FF6B35',
  text: '#E8E8FF',
  muted: '#666699',
};

function TabIcon({ name, focused }) {
  const icons = {
    Dashboard: '📊',
    Devices: '🔌',
    Monitor: '📡',
    Alarms: '🔔',
    History: '📈',
  };
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{icons[name]}</Text>;
}

function TabNavigator() {
  const alarms = useStore((s) => s.activeAlarms);
  const unack = alarms.filter((a) => !a.acknowledged).length;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: COLORS.surface, borderTopColor: '#1E1E3A' },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Dashboard" focused={focused} /> }}
      />
      <Tab.Screen
        name="Devices"
        component={DevicesScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Devices" focused={focused} /> }}
      />
      <Tab.Screen
        name="Monitor"
        component={TagMonitorScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="Monitor" focused={focused} /> }}
      />
      <Tab.Screen
        name="Alarms"
        component={AlarmScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon name="Alarms" focused={focused} />,
          tabBarBadge: unack > 0 ? unack : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.accent },
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon name="History" focused={focused} /> }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.surface },
          headerTintColor: COLORS.text,
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Stack.Screen name="Main" component={TabNavigator} options={{ headerShown: false }} />
        <Stack.Screen name="AddDevice" component={AddDeviceScreen} options={{ title: '장치 추가' }} />
        <Stack.Screen name="AddTag" component={AddTagScreen} options={{ title: '태그 추가' }} />
        <Stack.Screen name="AddAlarmDef" component={AddAlarmDefScreen} options={{ title: '알람 설정' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
