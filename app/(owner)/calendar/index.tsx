import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { router, useLocalSearchParams } from 'expo-router';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useAgents } from '../../../src/hooks/useAgents';
import { useOrdersByAgentInRange, useOrdersByCustomer, useUpdateOrder, useBulkCreateOrders } from '../../../src/hooks/useOrders';
import { useProducts, useCurrentPrices } from '../../../src/hooks/useProducts';
import { useHolidaysByCustomer } from '../../../src/hooks/useHolidays';
import { useBills } from '../../../src/hooks/useBills';
import { today, formatDate, startOfMonth, endOfMonth, isBetween, eachDayOfPeriod } from '../../../src/domain/dates';
import { Order, Shift, DeliveryStatus } from '../../../src/domain/types';
import { formatINR } from '../../../src/domain/money';
import { useTranslation } from '../../../src/i18n';

export default function OwnerCalendarScreen() {
  const { t, language } = useTranslation();
  const { customerId: initialCustomerId, date: initialDate } = useLocalSearchParams<{ customerId?: string; date?: string }>();
  const [selectedMonth, setSelectedMonth] = useState(initialDate ?? today());
  const [selectedDate, setSelectedDate] = useState(initialDate ?? today());
  const [mode, setMode] = useState<'agent' | 'customer'>('customer');
  const [customerId, setCustomerId] = useState(initialCustomerId ?? '');
  const [agentId, setAgentId] = useState('');

  // Month range
  const monthStart = startOfMonth(selectedMonth);
  const monthEnd = endOfMonth(selectedMonth);

  const { data: customers = [] } = useCustomers();
  const { data: agents = [] } = useAgents();
  const { data: products = [] } = useProducts();
  const selectableProducts = products.filter((product) => !product.isArchived);
  const selectedCustomerId = customerId || customers[0]?.id || '';
  const selectedAgentId = agentId || agents[0]?.id || '';
  const customerOrders = useOrdersByCustomer(mode === 'customer' ? selectedCustomerId : '', monthStart, monthEnd);
  const agentOrders = useOrdersByAgentInRange(mode === 'agent' ? selectedAgentId : '', monthStart, monthEnd);
  const { data: orders = [], isLoading, isError, refetch } = mode === 'customer' ? customerOrders : agentOrders;
  const { data: holidays = [] } = useHolidaysByCustomer(mode === 'customer' ? selectedCustomerId : '');
  const billsQuery = useBills();
  const { mutateAsync: updateOrder, isPending: updatingOrder } = useUpdateOrder();
  const { mutateAsync: bulkCreateOrders, isPending: creatingOrder } = useBulkCreateOrders();

  // Edit / Add Order Modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderQty, setOrderQty] = useState('1');
  const [orderShift, setOrderShift] = useState<Shift>('morning');
  const [orderStatus, setOrderStatus] = useState<DeliveryStatus>('delivered');
  const [orderProductId, setOrderProductId] = useState(selectableProducts[0]?.id ?? '');
  const { data: datePrices = [], isLoading: pricesLoading } = useCurrentPrices(editingOrder?.date ?? selectedDate, editingOrder?.customerId ?? selectedCustomerId);

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const priceMap = new Map(datePrices.map((price) => [price.productId, price.pricePaise]));

  // Build calendar marks
  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};

    orders.forEach((o) => {
      if (!marks[o.date]) marks[o.date] = [];
      marks[o.date].push(o);
    });

    const result: Record<string, any> = {};
    for (const [date, list] of Object.entries(marks)) {
      const ords = list as Order[];
      const hasNotDelivered = ords.some((o) => o.status === 'not_delivered');
      const hasPending = ords.some((o) => o.status === 'pending');

      let dotColor = '#10B981'; // Green
      if (hasNotDelivered) dotColor = '#EF4444'; // Red
      else if (hasPending) dotColor = '#F59E0B'; // Yellow

      result[date] = {
        marked: true,
        dotColor,
        selected: date === selectedDate,
        selectedColor: '#2563EB',
      };
    }

    for (const day of eachDayOfPeriod(monthStart, monthEnd)) {
      if (holidays.some((holiday) => isBetween(day, holiday.startDate, holiday.endDate))) {
        result[day] ??= { marked: true, dotColor: '#7C3AED' };
      }
    }

    if (result[selectedDate]) {
      result[selectedDate] = { ...result[selectedDate], selected: true, selectedColor: '#2563EB' };
    } else {
      result[selectedDate] = { selected: true, selectedColor: '#2563EB' };
    }
    return result;
  }, [orders, holidays, monthStart, monthEnd, selectedDate]);

  const selectedDateOrders = orders.filter((o) => o.date === selectedDate);

  function handleOpenAddOrder() {
    setEditingOrder(null);
    setOrderQty('1');
    setOrderShift('morning');
    setOrderStatus('delivered');
    setOrderProductId(selectableProducts[0]?.id ?? '');
    setEditModalVisible(true);
  }

  function handleOpenEditOrder(order: Order) {
    setEditingOrder(order);
    const item = order.items[0];
    setOrderQty(item ? item.quantity.toString() : '1');
    setOrderShift(order.shift);
    setOrderStatus(order.status);
    setOrderProductId(item ? item.productId : selectableProducts[0]?.id ?? '');
    setEditModalVisible(true);
  }

  function handleSaveOrder() {
    const quantity = Number(orderQty.trim());
    if (!Number.isFinite(quantity) || quantity <= 0) {
      Alert.alert('Required', 'Please enter a valid quantity.');
      return;
    }

    const previousItem = editingOrder?.items.find((item) => item.productId === orderProductId);
    const unitPricePaise = previousItem?.unitPricePaise ?? priceMap.get(orderProductId);
    if (unitPricePaise === undefined) {
      Alert.alert('Price unavailable', 'Set a price effective on this delivery date.');
      return;
    }
    const item = { productId: orderProductId, quantity, unitPricePaise };
    const previousItems = editingOrder?.items ?? [];
    const items = previousItem
      ? previousItems.map((entry) => entry === previousItem ? item : entry)
      : [...previousItems, item];
    const customer = customerMap.get(editingOrder?.customerId ?? selectedCustomerId);
    if (!customer) return;

    async function saveOrder() {
      try {
        if (editingOrder) {
          await updateOrder({
            id: editingOrder.id,
            patch: {
              shift: orderShift,
              status: orderStatus,
              items,
              cashCollectedPaise: orderStatus === 'delivered' ? editingOrder.cashCollectedPaise : 0,
              deliveredAt: orderStatus === 'delivered'
                ? editingOrder.deliveredAt ?? new Date().toISOString()
                : undefined,
              notDeliveredReason: orderStatus === 'not_delivered'
                ? editingOrder.notDeliveredReason
                : undefined,
              notDeliveredNote: orderStatus === 'not_delivered'
                ? editingOrder.notDeliveredNote
                : undefined,
            },
          });
        } else if (customer) {
          await bulkCreateOrders([{
            customerId: customer.id,
            agentId: customer.agentId,
            date: selectedDate,
            shift: orderShift,
            status: orderStatus,
            items,
          }]);
        }
        setEditModalVisible(false);
      } catch (error) {
        Alert.alert('Unable to save order', error instanceof Error ? error.message : 'Please try again.');
      }
    }

    const affectsIssuedBill = billsQuery.data?.some((bill) =>
      bill.customerId === customer.id && bill.issuedAt && bill.periodEnd >= (editingOrder?.date ?? selectedDate));
    if (affectsIssuedBill && (editingOrder?.status === 'delivered' || orderStatus === 'delivered')) {
      Alert.alert('Update issued bills?', 'Saving this delivery will recalculate affected bills and their carry-forward balances.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save and update', onPress: saveOrder },
      ]);
    } else {
      void saveOrder();
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('calendar_title')}</Text>
        {mode === 'customer' && selectedCustomerId && selectedDate <= today() ? (
          <TouchableOpacity style={styles.addBtn} onPress={handleOpenAddOrder}>
            <Text style={styles.addBtnText}>+ Order</Text>
          </TouchableOpacity>
        ) : <View style={{ width: 60 }} />}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.selectorCard}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            {(['customer', 'agent'] as const).map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[styles.chip, mode === filter && styles.chipActive]}
                accessibilityState={{ selected: mode === filter }}
                onPress={() => setMode(filter)}
              >
                <Text style={[styles.chipText, mode === filter && styles.chipTextActive]}>
                  {filter === 'customer' ? 'By customer' : 'By agent'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(mode === 'customer' ? customers : agents).map(({ id, name }) => {
              const isSelected = id === (mode === 'customer' ? selectedCustomerId : selectedAgentId);
              return (
                <TouchableOpacity
                  key={id}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => mode === 'customer' ? setCustomerId(id) : setAgentId(id)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Interactive Month Calendar */}
        <Calendar
          current={selectedMonth}
          onMonthChange={(month) => {
            setSelectedMonth(month.dateString);
            setSelectedDate(month.dateString);
          }}
          onDayPress={(day: any) => setSelectedDate(day.dateString)}
          markedDates={markedDates}
          theme={{
            todayTextColor: '#2563EB',
            selectedDayBackgroundColor: '#2563EB',
            selectedDayTextColor: '#FFFFFF',
            arrowColor: '#2563EB',
          }}
        />

        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
            <Text style={styles.legendText}>{t('status_delivered')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
            <Text style={styles.legendText}>{t('status_not_delivered')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.legendText}>{t('status_pending')}</Text>
          </View>
          {mode === 'customer' && (
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: '#7C3AED' }]} />
              <Text style={styles.legendText}>Holiday</Text>
            </View>
          )}
        </View>

        {/* Orders on Selected Date */}
        <View style={styles.ordersCard}>
          <View style={styles.ordersHeader}>
            <Text style={styles.ordersTitle}>Deliveries on {formatDate(selectedDate)}</Text>
            {holidays.some((holiday) => isBetween(selectedDate, holiday.startDate, holiday.endDate)) ? (
              <Text style={styles.holidayBadge}>🏖️ On Holiday</Text>
            ) : null}
          </View>

          {selectedDateOrders.map((o) => (
            <TouchableOpacity
              key={o.id}
              style={styles.orderRow}
              onPress={() => handleOpenEditOrder(o)}
            >
              <View style={{ flex: 1 }}>
                {mode === 'agent' && <Text style={styles.itemText}>{customerMap.get(o.customerId)?.name}</Text>}
                <Text style={styles.shiftTag}>
                  {o.shift.toUpperCase()} • Status: <Text style={{ fontWeight: '700' }}>{o.status}</Text>
                </Text>
                {o.items.map((it) => {
                  const p = productMap.get(it.productId);
                  return (
                    <Text key={it.productId} style={styles.itemText}>
                      • {it.quantity} {p?.unit} {p?.nameEn ?? it.productId} ({formatINR(it.unitPricePaise)})
                    </Text>
                  );
                })}
              </View>
              <Text style={{ color: '#2563EB', fontWeight: '700' }}>Edit ✎</Text>
            </TouchableOpacity>
          ))}

          {isLoading ? <ActivityIndicator /> : isError ? (
            <Text style={styles.emptyText} onPress={() => refetch()}>Could not load orders. Tap to retry.</Text>
          ) : selectedDateOrders.length === 0 ? (
            <Text style={styles.emptyText}>No orders recorded on this day.</Text>
          ) : null}
        </View>
      </ScrollView>

      {/* Edit / Add Order Modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {editingOrder ? 'Edit Past Order' : `Add Order for ${formatDate(selectedDate)}`}
            </Text>

            <Text style={styles.label}>Product:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
              {products.filter((product) => !product.isArchived || editingOrder?.items.some((item) => item.productId === product.id)).map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.chip, orderProductId === p.id && styles.chipActive]}
                  onPress={() => {
                    setOrderProductId(p.id);
                    setOrderQty(editingOrder?.items.find((item) => item.productId === p.id)?.quantity.toString() ?? '1');
                  }}
                >
                  <Text style={[styles.chipText, orderProductId === p.id && styles.chipTextActive]}>
                    {p.nameEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Quantity:</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={orderQty} onChangeText={setOrderQty} />

            <Text style={styles.label}>Shift:</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['morning', 'evening'] as Shift[]).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.chip, orderShift === s && styles.chipActive]}
                  onPress={() => setOrderShift(s)}
                >
                  <Text style={[styles.chipText, orderShift === s && styles.chipTextActive, { textTransform: 'capitalize' }]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Status:</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['delivered', 'pending', 'not_delivered'] as DeliveryStatus[]).map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[styles.chip, orderStatus === st && styles.chipActive]}
                  onPress={() => setOrderStatus(st)}
                >
                  <Text style={[styles.chipText, orderStatus === st && styles.chipTextActive, { textTransform: 'capitalize' }]}>
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setEditModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleSaveOrder}
                disabled={pricesLoading || billsQuery.isLoading || updatingOrder || creatingOrder}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>Save Order</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  scroll: { padding: 16, gap: 12 },
  selectorCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  selectorLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { fontSize: 12, color: '#475569' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  legend: {
    flexDirection: 'row', justifyContent: 'center', gap: 16,
    paddingVertical: 8, backgroundColor: '#FFFFFF', borderRadius: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: '#475569' },
  ordersCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  ordersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  ordersTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  holidayBadge: { backgroundColor: '#FEF3C7', color: '#92400E', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, fontSize: 12, fontWeight: '700' },
  orderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  shiftTag: { fontSize: 13, color: '#1E293B', fontWeight: '600' },
  itemText: { fontSize: 13, color: '#64748B', marginTop: 2 },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 10, fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
