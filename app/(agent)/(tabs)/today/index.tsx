import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AddProductsSheet, AddVacationSheet, DeliverySheet } from '../../../../src/components/DeliverySheets';
import { formatDate, today } from '../../../../src/domain/dates';
import { matchesCustomerSearch, orderTotalPaise, summarizeDeliveries } from '../../../../src/domain/deliveries';
import { formatINR } from '../../../../src/domain/money';
import { Customer, Order, Shift } from '../../../../src/domain/types';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { useHolidaysOnDate } from '../../../../src/hooks/useHolidays';
import { useOrdersByAgent } from '../../../../src/hooks/useOrders';
import { useProducts } from '../../../../src/hooks/useProducts';
import { useTranslation } from '../../../../src/i18n';
import { useAuthStore } from '../../../../src/store/authStore';
import { openDialer, openMapAddress } from '../../../../src/utils/whatsapp';

const statusColors = {
  pending: { backgroundColor: '#FEF3C7', color: '#92400E' },
  delivered: { backgroundColor: '#D1FAE5', color: '#065F46' },
  not_delivered: { backgroundColor: '#FEE2E2', color: '#991B1B' },
};

const shiftOptions = ['all', 'morning', 'evening'] as const;
const statusTabs = ['pending', 'delivered'] as const;
const quantityFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

type OpenSheet =
  | { type: 'products' }
  | { type: 'add'; customer: Customer; order: Order }
  | { type: 'vacation'; customer: Customer };

export default function AgentTodayScreen() {
  const { t, language } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const date = today();
  const ordersQuery = useOrdersByAgent(user?.agentId ?? 'agent-1', date);
  const customersQuery = useCustomers();
  const productsQuery = useProducts();
  const holidaysQuery = useHolidaysOnDate(date);
  const [search, setSearch] = useState('');
  const [shift, setShift] = useState<Shift | 'all'>('all');
  const [tab, setTab] = useState<(typeof statusTabs)[number]>('pending');
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const list = useRef<FlatList<Order>>(null);

  const queries = [ordersQuery, customersQuery, productsQuery, holidaysQuery];
  const loading = queries.some((query) => query.isLoading);
  const loadFailed = queries.some((query) => query.isError && !query.data);
  const orders = ordersQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const customerMap = new Map(customersQuery.data?.map((customer) => [customer.id, customer]));
  const productMap = new Map(products.map((product) => [product.id, product]));
  const vacationCustomers = new Set(holidaysQuery.data?.map((holiday) => holiday.customerId));
  const { counts, quantities, deliveredTotalPaise } = summarizeDeliveries(orders);
  const matching = orders
    .filter((order) => (shift === 'all' || order.shift === shift) &&
      matchesCustomerSearch(customerMap.get(order.customerId), search))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const matchingPending = matching.filter((order) => order.status === 'pending');
  const matchingDelivered = matching.filter((order) => order.status === 'delivered');
  const visibleOrders = tab === 'delivered' ? matchingDelivered : [
    ...matchingPending, ...matching.filter((order) => order.status === 'not_delivered'),
  ];
  const progress = orders.length ? counts.delivered / orders.length * 100 : 0;

  function refresh() {
    void Promise.all(queries.map((query) => query.refetch()));
  }

  function closeSheet() {
    setSheet(null);
  }

  function renderOrder({ item: order, index }: { item: Order; index: number }) {
    const customer = customerMap.get(order.customerId);
    const onVacation = vacationCustomers.has(order.customerId);
    const badge = statusColors[order.status];

    return (
      <View>
        {order.status === 'not_delivered' && index === matchingPending.length && (
          <Text accessibilityRole="header" style={styles.sectionHeading}>{t('status_not_delivered')}</Text>
        )}
        <View style={[styles.card, order.status === 'delivered' && styles.cardDelivered]}>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => router.push({ pathname: '/(agent)/today/[orderId]', params: { orderId: order.id } })}
          >
            <View style={styles.cardHeader}>
              <View style={styles.customer}>
                <Text style={styles.customerName}>{customer?.name ?? t('customer_name')}</Text>
                <Text style={styles.address}>📍 {customer?.address}{customer?.landmark ? ` (${customer.landmark})` : ''}</Text>
                <Text style={styles.address}>{t(`shift_${order.shift}`)}{onVacation ? ` · ${t('on_vacation')}` : ''}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: badge.backgroundColor }]}>
                <Text style={[styles.badgeText, { color: badge.color }]}>{t(`status_${order.status}`)}</Text>
              </View>
            </View>

            <View style={styles.itemsBox}>
              {order.items.map((item, index) => {
                const product = productMap.get(item.productId);
                const name = language === 'hi' ? product?.nameHi : product?.nameEn;
                return (
                  <View style={styles.row} key={`${item.productId}-${index}`}>
                    <Text style={[styles.itemText, styles.customer]}>{name ?? item.productId}</Text>
                    <Text style={styles.itemText}>
                      {quantityFormat.format(item.quantity)}{product ? ` ${t(`unit_${product.unit}`)}` : ''}
                    </Text>
                  </View>
                );
              })}
              <View style={styles.row}>
                <Text style={styles.amount}>{t('order_amount')}</Text>
                <Text style={styles.amount}>{formatINR(orderTotalPaise(order.items))}</Text>
              </View>
              {order.cashCollectedPaise ? (
                <Text style={styles.cash}>{t('cash_collected')} · {formatINR(order.cashCollectedPaise)}</Text>
              ) : null}
            </View>
          </TouchableOpacity>

          {customer && (
            <>
              <View style={styles.cardActions}>
                <TouchableOpacity accessibilityRole="button" style={styles.actionBtn} onPress={() => {
                  if (customer.phone) void openDialer(customer.phone);
                }}>
                  <Text style={styles.actionText}>📞 {t('call_customer')}</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" style={[styles.actionBtn, styles.mapBtn]} onPress={() => {
                  if (customer.address) void openMapAddress(customer.address, customer.landmark);
                }}>
                  <Text style={styles.actionText}>🗺️ {t('open_maps')}</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.actionBtn, styles.secondaryBtn, (onVacation || customer.status === 'stopped') && styles.disabled]}
                  disabled={onVacation || customer.status === 'stopped'}
                  onPress={() => setSheet({ type: 'add', customer, order })}
                >
                  <Text style={styles.actionText}>{t('add_extra_products')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.actionBtn, styles.secondaryBtn]}
                  onPress={() => setSheet({ type: 'vacation', customer })}
                >
                  <Text style={styles.actionText}>{t('add_vacation')}</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.row}>
          <View style={styles.customer}>
            <Text accessibilityRole="header" style={styles.headerTitle}>{t('today_title')}</Text>
            <Text style={styles.address}>{formatDate(date)} · {user?.name}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.productsButton, (loading || loadFailed) && styles.disabled]}
            disabled={loading || loadFailed}
            onPress={() => setSheet({ type: 'products' })}
          >
            <Text style={styles.actionText}>{t('delivery_products', { count: quantities.size })} ›</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          accessibilityLabel={t('search_deliveries')}
          style={styles.search}
          placeholder={t('search_deliveries')}
          placeholderTextColor="#64748B"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.shiftSelector}>
          {shiftOptions.map((option) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ selected: shift === option }}
              key={option}
              style={[styles.shiftBtn, shift === option && styles.shiftSelected]}
              onPress={() => setShift(option)}
            >
              <Text style={[styles.shiftText, shift === option && styles.actionText]}>
                {option === 'all' ? t('all_shifts') : t(`shift_${option}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {statusTabs.map((status) => (
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === status }}
              key={status}
              style={[styles.tab, tab === status && styles.tabSelected]}
              onPress={() => setTab(status)}
            >
              <Text style={[styles.shiftText, tab === status && styles.actionText]}>
                {t(`status_${status}`)} ({status === 'pending' ? matchingPending.length : matchingDelivered.length})
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#2563EB" size="large" /></View>
      ) : loadFailed ? (
        <View style={styles.center}>
          <Text style={styles.empty}>{t('error')}</Text>
          <Text accessibilityRole="button" style={styles.actionText} onPress={refresh}>{t('retry')}</Text>
        </View>
      ) : (
        <>
          <FlatList
            ref={list}
            data={visibleOrders}
            keyExtractor={(order) => order.id}
            renderItem={renderOrder}
            style={styles.orderList}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={queries.some((query) => query.isRefetching)} onRefresh={refresh} />}
            ListEmptyComponent={<Text style={styles.empty}>{t('no_matching_deliveries')}</Text>}
          />
          <View style={styles.summary}>
            <View style={styles.row}>
              <Text style={styles.amount}>{t('progress', { delivered: counts.delivered, total: orders.length })}</Text>
              <Text style={styles.actionText}>{Math.round(progress)}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.progress, { width: `${progress}%` }]} />
            </View>
            <Text style={styles.shiftText}>
              {t('status_pending')} {counts.pending} · {t('status_not_delivered')} {counts.not_delivered}
            </Text>
            <View style={styles.row}>
              <Text style={[styles.amount, styles.customer]}>{t('delivered_bill_total')}</Text>
              <Text style={styles.amount}>{formatINR(deliveredTotalPaise)}</Text>
            </View>
          </View>
        </>
      )}

      {sheet?.type === 'products' && (
        <DeliverySheet title={t('delivery_product_totals')} onClose={closeSheet}>
          {quantities.size === 0 && <Text style={styles.shiftText}>{t('no_delivery_products')}</Text>}
          {[...quantities].map(([productId, quantity]) => {
            const product = productMap.get(productId);
            const name = language === 'hi' ? product?.nameHi : product?.nameEn;
            return (
              <View key={productId} style={styles.breakdownRow}>
                <View style={styles.row}>
                  <Text style={[styles.amount, styles.customer]}>{name ?? productId}</Text>
                  <Text style={styles.amount}>
                    {quantityFormat.format(quantity.pending + quantity.delivered)}
                    {product ? ` ${t(`unit_${product.unit}`)}` : ''}
                  </Text>
                </View>
                <Text style={styles.shiftText}>
                  {t('status_pending')} {quantityFormat.format(quantity.pending)} · {t('status_delivered')} {quantityFormat.format(quantity.delivered)}
                </Text>
              </View>
            );
          })}
        </DeliverySheet>
      )}
      {sheet?.type === 'add' && (
        <AddProductsSheet
          customer={sheet.customer}
          order={sheet.order}
          products={products}
          onClose={closeSheet}
          onCreated={() => {
            closeSheet();
            setTab('pending');
            list.current?.scrollToOffset({ offset: 0, animated: false });
          }}
        />
      )}
      {sheet?.type === 'vacation' && <AddVacationSheet customer={sheet.customer} date={date} onClose={closeSheet} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingTop: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  headerTitle: { fontSize: 21, fontWeight: '800', color: '#0F172A' },
  search: { minHeight: 44, marginTop: 10, paddingHorizontal: 10, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, color: '#0F172A', backgroundColor: '#F8FAFC' },
  productsButton: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: '#EFF6FF', borderRadius: 9 },
  shiftSelector: { flexDirection: 'row', gap: 8, marginTop: 10 },
  shiftBtn: { minHeight: 38, flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  shiftSelected: { backgroundColor: '#DBEAFE' },
  shiftText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabs: { flexDirection: 'row', marginTop: 4 },
  tab: { minHeight: 42, flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabSelected: { borderBottomColor: '#2563EB' },
  orderList: { flex: 1 },
  list: { padding: 14, gap: 10 },
  sectionHeading: { fontSize: 15, fontWeight: '700', marginBottom: 8, color: '#991B1B' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 13, borderWidth: 1, borderColor: '#E2E8F0' },
  cardDelivered: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  customer: { flex: 1 },
  customerName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  address: { fontSize: 13, color: '#475569', marginTop: 3 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  itemsBox: { gap: 5, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  itemText: { fontSize: 14, color: '#1E293B' },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  amount: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  cash: { fontSize: 13, color: '#047857', fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  actionBtn: { flex: 1, minHeight: 40, paddingHorizontal: 4, paddingVertical: 4, borderRadius: 8, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#BFDBFE' },
  mapBtn: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  secondaryBtn: { backgroundColor: '#fff', borderColor: '#CBD5E1' },
  actionText: { fontSize: 13, fontWeight: '700', color: '#1E40AF', textAlign: 'center' },
  disabled: { opacity: 0.5 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  empty: { textAlign: 'center', marginTop: 16, fontSize: 15, color: '#475569' },
  summary: { borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 9, gap: 5 },
  track: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
  progress: { height: '100%', backgroundColor: '#059669' },
  breakdownRow: { gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
});
