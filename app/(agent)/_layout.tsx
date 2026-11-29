import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from '../../src/i18n';

function TabIcon({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) {
  return (
    <View style={styles.tabItem}>
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>{label}</Text>
    </View>
  );
}

export default function AgentLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
        },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🏠" label={t('today_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="📅" label={t('calendar_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="leave/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🏖️" label={t('leave_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="⚙️" label={t('settings_title')} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabItem: { alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 11, color: '#6B7280', marginTop: 3, fontWeight: '500' },
  tabLabelActive: { color: '#2563EB', fontWeight: '700' },
});
