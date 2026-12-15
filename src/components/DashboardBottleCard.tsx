import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useBottleBalances } from '../hooks/useBottles';
import { useCustomers } from '../hooks/useCustomers';
import { useTranslation } from '../i18n';
import { BottleCounts } from './BottleCounts';
import { DeliverySheet } from './DeliverySheets';

export function DashboardBottleCard() {
  const { t } = useTranslation();
  const balances = useBottleBalances();
  const customers = useCustomers();
  const [showCustomers, setShowCustomers] = useState(false);
  const counts = Object.values(balances.data ?? {}).reduce((total, balance) => ({
    given: total.given + balance.given,
    pending: total.pending + balance.pending,
  }), { given: 0, pending: 0 });
  const breakdown = (customers.data ?? []).flatMap((customer) => {
    const balance = balances.data?.[customer.id];
    return balance ? [{ customer, balance }] : [];
  }).sort((a, b) => b.balance.pending - a.balance.pending || a.customer.name.localeCompare(b.customer.name));

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('bottle_tracking')}</Text>
      {balances.data ? (
        <>
          <BottleCounts balance={counts} />
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => setShowCustomers(true)}>
            <Text style={styles.link}>{t('bottle_customer_breakdown')} ›</Text>
          </Pressable>
        </>
      ) : balances.isError ? (
        <Text accessibilityRole="button" style={styles.link} onPress={() => void balances.refetch()}>{t('retry')}</Text>
      ) : <ActivityIndicator color="#2563EB" />}
      {showCustomers && (
        <DeliverySheet title={t('bottle_customer_breakdown')} onClose={() => setShowCustomers(false)}>
          {customers.isLoading ? <ActivityIndicator color="#2563EB" /> : customers.isError && !customers.data ? (
            <Text accessibilityRole="button" style={styles.link} onPress={() => void customers.refetch()}>{t('retry')}</Text>
          ) : breakdown.length ? breakdown.map(({ customer, balance }) => (
            <View key={customer.id} style={styles.customer}>
              <Text style={styles.name}>{customer.name}</Text>
              <BottleCounts balance={balance} />
            </View>
          )) : <Text style={styles.empty}>{t('no_tracked_bottles')}</Text>}
        </DeliverySheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, padding: 14, borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12, backgroundColor: '#EFF6FF' },
  title: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  button: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { color: '#1E40AF', fontWeight: '700' },
  customer: { gap: 5, paddingVertical: 8, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  empty: { color: '#475569' },
});
