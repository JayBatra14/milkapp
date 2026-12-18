import { Tabs } from 'expo-router';
import { tabOptions, useTabBarOptions } from '../../../src/components/tabBar';
import { useTranslation } from '../../../src/i18n';
import { useNotifications } from '../../../src/hooks/useNotifications';

export const unstable_settings = { anchor: 'dashboard/index' };

export default function OwnerTabs() {
  const { t } = useTranslation();
  const { data: notifications = [] } = useNotifications();
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="dashboard/index" options={tabOptions('dashboard', t('dashboard_title'))} />
      <Tabs.Screen name="customers/index" options={tabOptions('customers', t('customers_title'))} />
      <Tabs.Screen name="billing/index" options={tabOptions('billing', t('billing_title'))} />
      <Tabs.Screen name="purchase/index" options={tabOptions('purchase', t('tab_purchase'))} />
      <Tabs.Screen
        name="settings/index"
        options={{
          ...tabOptions('settings', t('settings_title')),
          tabBarBadge: unreadCount ? (unreadCount > 9 ? '9+' : unreadCount) : undefined,
        }}
      />
    </Tabs>
  );
}
