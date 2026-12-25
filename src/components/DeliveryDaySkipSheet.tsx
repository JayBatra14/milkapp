import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { today } from '../domain/dates';
import type { Customer } from '../domain/types';
import { useDeliverySkips, useSetDeliverySkip } from '../hooks/useDeliveryPlanning';
import { useTranslation } from '../i18n';
import { DeliverySheet } from './DeliverySheets';

export function DeliveryDaySkipSheet({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { t, text } = useTranslation();
  const [date, setDate] = useState(today);
  const skips = useDeliverySkips(date);
  const save = useSetDeliverySkip();
  const skipped = skips.data?.some((entry) => entry.customerId === customer.id) ?? false;
  const action = t(skipped ? 'restore_deliveries' : 'skip_deliveries');

  function change() {
    const apply = () => save.mutate({ customerId: customer.id, date, skipped: !skipped }, {
      onSuccess: onClose,
      onError: (error) => Alert.alert(t('error'), error.message),
    });
    if (skipped) return apply();
    Alert.alert(action, t('skip_deliveries_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: action, onPress: apply },
    ]);
  }

  return (
    <DeliverySheet title={t('delivery_day')} onClose={() => { if (!save.isPending) onClose(); }}>
      <Text style={styles.name}>{text(customer.name)}</Text>
      <Calendar current={date} minDate={today()} markedDates={{ [date]: { selected: true, selectedColor: '#2563EB' } }}
        onDayPress={({ dateString }) => { if (!save.isPending) setDate(dateString); }} />
      {skips.isError ? (
        <Pressable accessibilityRole="button" onPress={() => void skips.refetch()}>
          <Text style={styles.name}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" disabled={!skips.data || save.isPending} style={styles.action} onPress={change}>
          <Text style={styles.actionText}>{save.isPending ? t('loading') : action}</Text>
        </Pressable>
      )}
    </DeliverySheet>
  );
}

const styles = StyleSheet.create({
  name: { color: '#0F172A', fontSize: 15, fontWeight: '700' },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1D4ED8', borderRadius: 8 },
  actionText: { color: '#fff', fontWeight: '700' },
});
