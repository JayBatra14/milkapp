import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { IconButton } from '../../../../src/components/ActionIcon';
import { CustomerMapButton } from '../../../../src/components/CustomerMapButton';
import { AddressLine } from '../../../../src/components/AddressLine';
import { CustomerSearchInput } from '../../../../src/components/CustomerSearchInput';
import { DeliveryOrderForm, type DeliveryDraft } from '../../../../src/components/DeliveryOrderForm';
import { AddProductsSheet, AddVacationSheet, DeliverySheet } from '../../../../src/components/DeliverySheets';
import { DeliveryRouteSheet } from '../../../../src/components/DeliveryRouteSheet';
import { formatDate, today } from '../../../../src/domain/dates';
import { matchesCustomerSearch, summarizeDeliveries } from '../../../../src/domain/deliveries';
import { formatINR } from '../../../../src/domain/money';
import { Customer, Order, Shift } from '../../../../src/domain/types';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { deliveryPlanningEnabled, useDeliveryRoute, useDeliverySkips, useSetDeliverySkip } from '../../../../src/hooks/useDeliveryPlanning';
import { useHolidaysOnDate } from '../../../../src/hooks/useHolidays';
import { useOrdersByAgent } from '../../../../src/hooks/useOrders';
import { useProducts } from '../../../../src/hooks/useProducts';
import { useSettings } from '../../../../src/hooks/useSettings';
import { useAgent } from '../../../../src/hooks/useAgents';
import { useTranslation } from '../../../../src/i18n';
import { useAuthStore } from '../../../../src/store/authStore';
import { openDialer } from '../../../../src/utils/whatsapp';

const shiftOptions = ['all', 'morning', 'evening'] as const;
const statusTabs = ['pending', 'delivered'] as const;
const quantityFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

type OpenSheet =
  | { type: 'products' }
  | { type: 'route' }
  | { type: 'skipped' }
  | { type: 'add'; customer: Customer; order: Order }
  | { type: 'vacation'; customer: Customer };

export default function AgentTodayScreen() {
  const { t, language, text, dateLabel } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const date = today();
  const agentId = user?.agentId ?? '';
  const { data: agent } = useAgent(agentId);
  const ordersQuery = useOrdersByAgent(user?.agentId ?? 'agent-1', date);
  const customersQuery = useCustomers();
  const productsQuery = useProducts();
  const holidaysQuery = useHolidaysOnDate(date);
  const { data: settings } = useSettings();
  const route = useDeliveryRoute(agentId);
  const skipped = useDeliverySkips(date);
  const setSkipped = useSetDeliverySkip();
  const [search, setSearch] = useState('');
  const [shift, setShift] = useState<Shift | 'all'>('all');
  const [tab, setTab] = useState<(typeof statusTabs)[number]>('pending');
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DeliveryDraft | undefined>>({});
  const list = useRef<FlatList<Order>>(null);

  const queries = [ordersQuery, customersQuery, productsQuery, holidaysQuery];
  const loading = queries.some((query) => query.isLoading);
  const loadFailed = queries.some((query) => query.isError && !query.data);
  const orders = ordersQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const customerMap = new Map(customersQuery.data?.map((customer) => [customer.id, customer]));
  const productMap = new Map(products.map((product) => [product.id, product]));
  const vacationCustomers = new Set(holidaysQuery.data?.map((holiday) => holiday.customerId));
  const routePosition = new Map(route.data?.map((customer, index) => [customer.id, index]));
  const { counts, quantities, deliveredTotalPaise } = summarizeDeliveries(orders);
  const matching = orders
    .filter((order) => (shift === 'all' || order.shift === shift) &&
      (matchesCustomerSearch(customerMap.get(order.customerId), search) || text(customerMap.get(order.customerId)?.name).includes(search.trim())))
    .sort((a, b) => (routePosition.get(a.customerId) ?? Number.MAX_SAFE_INTEGER) - (routePosition.get(b.customerId) ?? Number.MAX_SAFE_INTEGER) ||
      b.createdAt.localeCompare(a.createdAt));
  const matchingPending = matching.filter((order) => order.status === 'pending');
  const matchingDelivered = matching.filter((order) => order.status === 'delivered');
  const visibleOrders = tab === 'delivered' ? matchingDelivered : [
    ...matchingPending, ...matching.filter((order) => order.status === 'not_delivered'),
  ];
  const progress = orders.length ? counts.delivered / orders.length * 100 : 0;

  function refresh() {
    void Promise.all(queries.map((query) => query.refetch()));
    if (deliveryPlanningEnabled && agentId) void Promise.all([route.refetch(), skipped.refetch()]);
  }

  function closeSheet() {
    setSheet(null);
  }

  function changeSkip(customerId: string, pause: boolean) {
    const apply = () => setSkipped.mutate({ customerId, date, skipped: pause }, {
      onError: (error) => Alert.alert(t('error'), error.message),
    });
    if (!pause) return apply();
    Alert.alert(t('skip_deliveries'), t('skip_deliveries_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('skip_deliveries'), onPress: apply },
    ]);
  }

  function renderOrder({ item: order, index }: { item: Order; index: number }) {
    const customer = customerMap.get(order.customerId);
    const onVacation = vacationCustomers.has(order.customerId);

    return (
      <View>
        {order.status === 'not_delivered' && index === matchingPending.length && (
          <Text accessibilityRole="header" style={styles.sectionHeading}>{t('status_not_delivered')}</Text>
        )}
        <View style={[styles.card, order.status === 'delivered' && styles.cardDelivered]}>
          <View style={styles.cardHeader}>
            <View style={styles.customer}>
              <Text style={styles.customerName}>{text(customer?.name) || t('customer_name')}</Text>
              {customer?.address ? (
                <AddressLine address={customer.address} landmark={customer.landmark} style={styles.addressRow} />
              ) : null}
              <View style={styles.cardLabels}>
                <Text style={styles.shiftLabel}>{t(`shift_${order.shift}`)}</Text>
                {onVacation && <Text style={styles.vacationLabel}>{t('on_vacation')}</Text>}
                {deliveryPlanningEnabled && customer && order.status === 'pending' && (
                  <TouchableOpacity accessibilityRole="button" disabled={setSkipped.isPending} style={styles.skipButton}
                    onPress={() => changeSkip(customer.id, true)}>
                    <Text style={styles.actionText}>{t('skip_today')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
            {customer && order.status !== 'not_delivered' && (
              <View style={styles.cardActions}>
                <IconButton name="phone" label={t('call_customer')} disabled={!customer.phone} onPress={() => openDialer(customer.phone)} />
                <CustomerMapButton customer={customer} />
                <IconButton name="vacation" label={t('add_vacation')} onPress={() => setSheet({ type: 'vacation', customer })} />
                <IconButton name="add" label={t('add_extra_products')} prominent disabled={onVacation || customer.status === 'stopped'} onPress={() => setSheet({ type: 'add', customer, order })} />
              </View>
            )}
          </View>
          <DeliveryOrderForm
            order={order}
            products={productMap}
            canChangeQuantity={settings?.agentsCanChangeQty === true}
            draft={drafts[order.id]}
            onDraftChange={(draft) => setDrafts((previous) => ({ ...previous, [order.id]: draft }))}
          />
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
            <Text style={styles.address}>{dateLabel(date)} · {text(agent?.name ?? user?.name, agent?.nameHi)}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.productsButton, (loading || loadFailed) && styles.disabled]}
            disabled={loading || loadFailed}
            onPress={() => setSheet({ type: 'products' })}
          >
            <Text style={styles.actionText}>{t('delivery_products', { count: quantities.size })} ›</Text>
          </TouchableOpacity>
          <IconButton name="profile" label={t('profile')} onPress={() => router.push('/(agent)/profile')} />
        </View>
        <CustomerSearchInput style={styles.search} value={search} onChangeText={setSearch} />
        {deliveryPlanningEnabled && !!agentId && (
          <View style={styles.planningActions}>
            <TouchableOpacity accessibilityRole="button" style={styles.planningButton} onPress={() => setSheet({ type: 'route' })}>
              <Text style={styles.actionText}>{t('delivery_route')} ›</Text>
            </TouchableOpacity>
            {!!skipped.data?.length && (
              <TouchableOpacity accessibilityRole="button" style={styles.planningButton} onPress={() => setSheet({ type: 'skipped' })}>
                <Text style={styles.actionText}>{t('skipped_today', { count: skipped.data.length })} ›</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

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
      {sheet?.type === 'route' && <DeliveryRouteSheet agentId={agentId} onClose={closeSheet} />}
      {sheet?.type === 'skipped' && (
        <DeliverySheet title={t('skipped_today', { count: skipped.data?.length ?? 0 })} onClose={closeSheet}>
          {(skipped.data ?? []).map(({ customerId }) => (
            <View style={styles.row} key={customerId}>
              <Text style={[styles.customerName, styles.customer]}>{text(customerMap.get(customerId)?.name) || customerId}</Text>
              <TouchableOpacity accessibilityRole="button" disabled={setSkipped.isPending} style={styles.planningButton}
                onPress={() => changeSkip(customerId, false)}>
                <Text style={styles.actionText}>{t('restore_deliveries')}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </DeliverySheet>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  planningActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  planningButton: { minHeight: 44, paddingHorizontal: 9, justifyContent: 'center', borderRadius: 8, backgroundColor: '#EFF6FF' },
  skipButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingTop: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  headerTitle: { fontSize: 21, fontWeight: '800', color: '#0F172A' },
  search: { marginTop: 10 },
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
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#DDE7E7' },
  cardDelivered: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  customer: { flex: 1 },
  customerName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  address: { fontSize: 13, color: '#475569', marginTop: 3 },
  addressRow: { marginTop: 4 },
  cardLabels: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 4 },
  shiftLabel: { color: '#134E4A', backgroundColor: '#E8F5F2', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  vacationLabel: { color: '#92400E', backgroundColor: '#FEF3C7', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  amount: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  cardActions: { width: 88, flexDirection: 'row', flexWrap: 'wrap' },
  actionText: { fontSize: 13, fontWeight: '700', color: '#1E40AF', textAlign: 'center' },
  disabled: { opacity: 0.5 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  empty: { textAlign: 'center', marginTop: 16, fontSize: 15, color: '#475569' },
  summary: { borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 9, gap: 5 },
  track: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
  progress: { height: '100%', backgroundColor: '#059669' },
  breakdownRow: { gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
});
