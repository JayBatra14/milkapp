import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CustomerDetail } from '../../../src/components/CustomerDetail';
import { DeliveryDaySkipSheet } from '../../../src/components/DeliveryDaySkipSheet';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { deliveryPlanningEnabled } from '../../../src/hooks/useDeliveryPlanning';
import { useTranslation } from '../../../src/i18n';
import { useAuthStore } from '../../../src/store/authStore';

export default function AgentCustomerDetail() {
  const { customerId = '' } = useLocalSearchParams<{ customerId: string }>();
  const { t } = useTranslation();
  const { data: customer } = useCustomer(customerId);
  const agentId = useAuthStore((state) => state.user?.agentId);
  const [skipping, setSkipping] = useState(false);
  return (
    <>
      <CustomerDetail customerId={customerId} profileDetails={deliveryPlanningEnabled && customer && customer.agentId === agentId ? (
        <Pressable accessibilityRole="button" style={styles.action} onPress={() => setSkipping(true)}>
          <Text style={styles.link}>{t('delivery_day')} ›</Text>
        </Pressable>
      ) : undefined} />
      {customer && skipping && <DeliveryDaySkipSheet customer={customer} onClose={() => setSkipping(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  link: { color: '#1D4ED8', fontWeight: '700' },
});
