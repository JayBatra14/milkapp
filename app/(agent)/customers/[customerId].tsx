import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CustomerDetail } from '../../../src/components/CustomerDetail';
import { CustomerLocationField } from '../../../src/components/CustomerLocationField';
import { DeliveryDaySkipSheet } from '../../../src/components/DeliveryDaySkipSheet';
import { DeliverySheet } from '../../../src/components/DeliverySheets';
import { IconButton } from '../../../src/components/ActionIcon';
import type { DeliveryLocation } from '../../../src/domain/types';
import { customerLocationsEnabled, useCustomer, useUpdateCustomer } from '../../../src/hooks/useCustomers';
import { deliveryPlanningEnabled } from '../../../src/hooks/useDeliveryPlanning';
import { useTranslation } from '../../../src/i18n';
import { useAuthStore } from '../../../src/store/authStore';

export default function AgentCustomerDetail() {
  const { customerId = '' } = useLocalSearchParams<{ customerId: string }>();
  const { t } = useTranslation();
  const { data: customer } = useCustomer(customerId);
  const agentId = useAuthStore((state) => state.user?.agentId);
  const [skipping, setSkipping] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState<DeliveryLocation>();
  const update = useUpdateCustomer();
  const assigned = customer && !!agentId && customer.agentId === agentId;

  function saveLocation() {
    if (!pin || update.isPending) return;
    update.mutate({ id: customerId, patch: { deliveryLocation: pin } }, {
      onSuccess: () => setEditing(false),
      onError: (error) => Alert.alert(t('error'), error.message),
    });
  }

  return (
    <>
      <CustomerDetail customerId={customerId} profileDetails={assigned ? (
        <View style={styles.actions}>
          {deliveryPlanningEnabled && (
            <Pressable accessibilityRole="button" style={styles.action} onPress={() => setSkipping(true)}>
              <Text style={styles.link}>{t('delivery_day')} ›</Text>
            </Pressable>
          )}
          {customerLocationsEnabled && (
            <IconButton name="edit" label={t('customer_edit_location')} caption={t('customer_edit_location')}
              onPress={() => { setPin(undefined); setEditing(true); }} />
          )}
        </View>
      ) : undefined} />
      {customer && skipping && <DeliveryDaySkipSheet customer={customer} onClose={() => setSkipping(false)} />}
      {customer && editing && (
        <DeliverySheet title={t('customer_edit_location')} onClose={() => { if (!update.isPending) setEditing(false); }}>
          <CustomerLocationField value={pin ?? customer.deliveryLocation} captured={!!pin} disabled={update.isPending} onCapture={setPin} />
          <Pressable accessibilityRole="button" disabled={!pin || update.isPending} style={[styles.save, !pin && styles.disabled]} onPress={saveLocation}>
            {update.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{t('save')}</Text>}
          </Pressable>
        </DeliverySheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  link: { color: '#1D4ED8', fontWeight: '700' },
  save: { minHeight: 44, borderRadius: 8, backgroundColor: '#1D4ED8', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
