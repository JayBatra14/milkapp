import { Image, Text, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const icons = {
  today: require('../../assets/tabs/today.png'),
  calendar: require('../../assets/tabs/calendar.png'),
  leave: require('../../assets/tabs/leave.png'),
  purchase: require('../../assets/tabs/purchase.png'),
  settings: require('../../assets/tabs/settings.png'),
  dashboard: require('../../assets/tabs/dashboard.png'),
  customers: require('../../assets/tabs/customers.png'),
  billing: require('../../assets/tabs/billing.png'),
};

export function useTabBarOptions() {
  const insets = useSafeAreaInsets();
  const paddingBottom = Math.max(insets.bottom, 10);

  return {
    headerShown: false,
    tabBarLabelPosition: 'below-icon' as const,
    tabBarActiveTintColor: '#1D4ED8',
    tabBarInactiveTintColor: '#475569',
    tabBarStyle: {
      height: 58 + paddingBottom,
      paddingBottom,
      paddingTop: 4,
      backgroundColor: '#FFFFFF',
      borderTopColor: '#E2E8F0',
    },
  };
}

export function tabOptions(icon: keyof typeof icons, label: string) {
  return {
    title: label,
    tabBarAccessibilityLabel: label,
    tabBarIcon: ({ color }: { color: ColorValue }) => (
      <Image source={icons[icon]} style={{ width: 24, height: 24, tintColor: color }} />
    ),
    tabBarLabel: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        maxFontSizeMultiplier={1.3}
        style={{
          width: '100%',
          textAlign: 'center',
          paddingHorizontal: 2,
          color,
          fontSize: 12,
          fontWeight: focused ? '700' : '500',
        }}
      >
        {label}
      </Text>
    ),
  };
}
