import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from '../../src/i18n';
import { useNotifications } from '../../src/hooks/useNotifications';

function TabIcon({ emoji, label, focused, badgeCount }: { emoji: string; label: string; focused: boolean; badgeCount?: number }) {
  return (
    <View style={styles.tabItem}>
      <View>
        <Text style={{ fontSize: 20 }}>{emoji}</Text>
        {badgeCount && badgeCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>{label}</Text>
    </View>
  );
}

export default function OwnerLayout() {
  const { t } = useTranslation();
  const { data: notifications = [] } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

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
        name="dashboard/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="📊" label={t('dashboard_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="customers/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="👥" label={t('customers_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="billing/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="💰" label={t('billing_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaves/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🏖️" label={t('leaves_title')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="⚙️" label={t('settings_title')} focused={focused} badgeCount={unreadCount} />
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
  badge: {
    position: 'absolute', top: -4, right: -10,
    backgroundColor: '#EF4444', borderRadius: 9, minWidth: 18, height: 18,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
