import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddressLine } from '../../../src/components/AddressLine';
import { DeliveryOrderForm, type DeliveryDraft } from '../../../src/components/DeliveryOrderForm';
import { formatDate } from '../../../src/domain/dates';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { useOrderById } from '../../../src/hooks/useOrders';
import { useProducts } from '../../../src/hooks/useProducts';
import { useSettings } from '../../../src/hooks/useSettings';
import { useTranslation } from '../../../src/i18n';

export default function AgentOrderDetailScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { t, text } = useTranslation();
  const orderQuery = useOrderById(orderId ?? '');
  const order = orderQuery.data;
  const { data: customer } = useCustomer(order?.customerId ?? '');
  const { data: products = [] } = useProducts();
  const { data: settings } = useSettings();
  const [draft, setDraft] = useState<{ orderId: string; data?: DeliveryDraft }>();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" style={styles.back} onPress={() => router.back()}>
          <Text style={styles.link}>← {t('back')}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>{t('order_detail')}</Text>
      </View>
      {orderQuery.isLoading ? (
        <ActivityIndicator style={styles.message} size="large" color="#2563EB" />
      ) : order ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>{text(customer?.name) || t('customer_name')}</Text>
            {customer?.address ? <AddressLine address={customer.address} landmark={customer.landmark} /> : null}
            <Text style={styles.secondary}>{formatDate(order.date)} · {t(`shift_${order.shift}`)} · {t(`status_${order.status}`)}</Text>
            <DeliveryOrderForm
              key={order.id}
              order={order}
              products={new Map(products.map((product) => [product.id, product]))}
              canChangeQuantity={settings?.agentsCanChangeQty === true}
              draft={draft?.orderId === order.id ? draft.data : undefined}
              onDraftChange={(data) => setDraft({ orderId: order.id, data })}
            />
          </View>
        </ScrollView>
      ) : (
        <View style={styles.message}>
          <Text style={styles.secondary}>{t(orderQuery.isError ? 'error' : 'empty_state')}</Text>
          {orderQuery.isError && <Text accessibilityRole="button" style={styles.link} onPress={() => void orderQuery.refetch()}>{t('retry')}</Text>}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  back: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '600', color: '#1D4ED8' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  scroll: { padding: 16 },
  card: { padding: 14, gap: 6, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  secondary: { fontSize: 13, color: '#475569' },
  message: { padding: 20, alignItems: 'center', gap: 8 },
});
