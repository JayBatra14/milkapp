import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { router } from 'expo-router';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useAgents } from '../../../src/hooks/useAgents';
import { useOrdersByCustomer, useUpdateOrder, useBulkCreateOrders } from '../../../src/hooks/useOrders';
import { useProducts, useCurrentPrices } from '../../../src/hooks/useProducts';
import { useHolidaysOnDate } from '../../../src/hooks/useHolidays';
import { today, formatDate, startOfMonth, endOfMonth } from '../../../src/domain/dates';
import { Order, Shift, DeliveryStatus } from '../../../src/domain/types';
import { formatINR } from '../../../src/domain/money';
import { useTranslation } from '../../../src/i18n';

export default function OwnerCalendarScreen() {
  const { t, language } = useTranslation();
  const [selectedMonth, setSelectedMonth] = useState(today());
  const [selectedDate, setSelectedDate] = useState(today());
  const [mode, setMode] = useState<'agent' | 'customer'>('customer');
  const [selectedId, setSelectedId] = useState<string>('cust-1');

  // Month range
  const monthStart = startOfMonth(selectedMonth);
  const monthEnd = endOfMonth(selectedMonth);

  const { data: customers = [] } = useCustomers();
  const { data: agents = [] } = useAgents();
  const { data: products = [] } = useProducts();
  const { data: currentPrices = [] } = useCurrentPrices();
  const { data: orders = [], isLoading } = useOrdersByCustomer(
    mode === 'customer' ? selectedId : '',
    monthStart,
    monthEnd,
  );
  const { data: holidaysOnDate = [] } = useHolidaysOnDate(selectedDate);
  const { mutate: updateOrder } = useUpdateOrder();
  const { mutate: bulkCreateOrders } = useBulkCreateOrders();

  // Edit / Add Order Modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderQty, setOrderQty] = useState('1');
  const [orderShift, setOrderShift] = useState<Shift>('morning');
  const [orderStatus, setOrderStatus] = useState<DeliveryStatus>('delivered');
  const [orderProductId, setOrderProductId] = useState(products[0]?.id ?? 'prod-1');

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const priceMap = new Map(currentPrices.map((cp) => [cp.productId, cp.pricePaise]));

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

    if (!result[selectedDate]) {
      result[selectedDate] = { selected: true, selectedColor: '#2563EB' };
    }
    return result;
  }, [orders, selectedDate]);

  const selectedDateOrders = orders.filter((o) => o.date === selectedDate);

  function handleOpenAddOrder() {
    setEditingOrder(null);
    setOrderQty('1');
    setOrderShift('morning');
    setOrderStatus('delivered');
    setOrderProductId(products[0]?.id ?? 'prod-1');
    setEditModalVisible(true);
  }

  function handleOpenEditOrder(order: Order) {
    setEditingOrder(order);
    const item = order.items[0];
    setOrderQty(item ? item.quantity.toString() : '1');
    setOrderShift(order.shift);
    setOrderStatus(order.status);
    setOrderProductId(item ? item.productId : products[0]?.id ?? 'prod-1');
    setEditModalVisible(true);
  }

  function handleSaveOrder() {
    const qty = parseFloat(orderQty);
    if (!qty || qty <= 0) {
      Alert.alert('Required', 'Please enter a valid quantity.');
      return;
    }

    const price = priceMap.get(orderProductId) ?? 6000;
    const items = [{ productId: orderProductId, quantity: qty, unitPricePaise: price }];

    if (editingOrder) {
      updateOrder({
        id: editingOrder.id,
        patch: {
          shift: orderShift,
          status: orderStatus,
          items,
        },
      });
    } else {
      const cust = customerMap.get(selectedId);
      bulkCreateOrders([
        {
          customerId: selectedId,
          agentId: cust?.agentId ?? 'agent-1',
          date: selectedDate,
          shift: orderShift,
          status: orderStatus,
          items,
        },
      ]);
    }
    setEditModalVisible(false);
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('calendar_title')}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={handleOpenAddOrder}>
          <Text style={styles.addBtnText}>+ Order</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Customer Selector */}
        <View style={styles.selectorCard}>
          <Text style={styles.selectorLabel}>Select Customer:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {customers.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[styles.chip, selectedId === c.id && styles.chipActive]}
                onPress={() => setSelectedId(c.id)}
              >
                <Text style={[styles.chipText, selectedId === c.id && styles.chipTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Interactive Month Calendar */}
        <Calendar
          current={selectedMonth}
          onMonthChange={(m: any) => setSelectedMonth(m.dateString)}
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
        </View>

        {/* Orders on Selected Date */}
        <View style={styles.ordersCard}>
          <View style={styles.ordersHeader}>
            <Text style={styles.ordersTitle}>Deliveries on {formatDate(selectedDate)}</Text>
            {holidaysOnDate.some((h) => h.customerId === selectedId) ? (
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

          {selectedDateOrders.length === 0 ? (
            <Text style={styles.emptyText}>No orders recorded on this day. Tap "+ Order" above to add one.</Text>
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
              {products.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.chip, orderProductId === p.id && styles.chipActive]}
                  onPress={() => setOrderProductId(p.id)}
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
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleSaveOrder}>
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
