import { Tabs } from 'expo-router';
import { tabOptions, useTabBarOptions } from '../../../src/components/tabBar';
import { useTranslation } from '../../../src/i18n';

export const unstable_settings = { anchor: 'today/index' };

export default function AgentTabs() {
  const { t } = useTranslation();

  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="today/index" options={tabOptions('today', t('tab_today'))} />
      <Tabs.Screen name="customers/index" options={tabOptions('customers', t('customers_title'))} />
      <Tabs.Screen name="calendar/index" options={tabOptions('calendar', t('tab_calendar'))} />
      <Tabs.Screen name="leave/index" options={tabOptions('leave', t('tab_leave'))} />
      <Tabs.Screen name="settings/index" options={tabOptions('settings', t('settings_title'))} />
    </Tabs>
  );
}
