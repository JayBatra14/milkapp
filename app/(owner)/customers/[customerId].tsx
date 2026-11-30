import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useLocalSearchParams, router } from 'expo-router';
import { useCustomer, useUpdateCustomer } from '../../../src/hooks/useCustomers';
import { useStandingOrdersByCustomer, useCreateStandingOrder, useDeleteStandingOrder } from '../../../src/hooks/useStandingOrders';
import { useHolidaysByCustomer, useCreateHoliday, useDeleteHoliday } from '../../../src/hooks/useHolidays';
import { useBillsByCustomer, useCustomerBalance } from '../../../src/hooks/useBills';
import { usePaymentsByCustomer } from '../../../src/hooks/usePayments';
import { useProducts } from '../../../src/hooks/useProducts';
import { useAgents } from '../../../src/hooks/useAgents';
import { formatINR } from '../../../src/domain/money';
import { formatDate, today, addDays } from '../../../src/domain/dates';
import { openDialer } from '../../../src/utils/whatsapp';
import { Shift, StandingOrderLine } from '../../../src/domain/types';
import { useTranslation } from '../../../src/i18n';

export default function CustomerDetailScreen() {
  const { t, language } = useTranslation();
  const { customerId } = useLocalSearchParams<{ customerId: string }>();

  const { data: customer, isLoading, isError, refetch } = useCustomer(customerId ?? '');
  const { data: standingOrders = [] } = useStandingOrdersByCustomer(customerId ?? '');
  const { data: holidays = [] } = useHolidaysByCustomer(customerId ?? '');
  const { data: balancePaise = 0 } = useCustomerBalance(customerId ?? '');
  const { data: bills = [] } = useBillsByCustomer(customerId ?? '');
  const { data: payments = [] } = usePaymentsByCustomer(customerId ?? '');
  const { data: products = [] } = useProducts();
  const { data: agents = [] } = useAgents();

  const { mutate: createStandingOrder } = useCreateStandingOrder();
  const { mutate: deleteStandingOrder } = useDeleteStandingOrder();
  const { mutate: createHoliday } = useCreateHoliday();
  const { mutate: deleteHoliday } = useDeleteHoliday();

  // Add Standing Order Modal state
  const [soModalVisible, setSoModalVisible] = useState(false);
  const [soProduct, setSoProduct] = useState(products[0]?.id ?? 'prod-1');
  const [soQty, setSoQty] = useState('1');
  const [soShift, setSoShift] = useState<Shift>('morning');
  const [soWeekdays, setSoWeekdays] = useState<number[]>([]);

  // Add Holiday Modal state
  const [holModalVisible, setHolModalVisible] = useState(false);
  const [holStart, setHolStart] = useState(addDays(today(), 1));
  const [holEnd, setHolEnd] = useState(addDays(today(), 3));
  const [holNote, setHolNote] = useState('');
  const [holCalendarTarget, setHolCalendarTarget] = useState<'start' | 'end' | null>(null);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const agentMap = new Map(agents.map((a) => [a.id, a]));

  function handleAddStandingOrder() {
    if (!soQty || parseFloat(soQty) <= 0) {
      Alert.alert('Required', 'Please enter a valid quantity.');
      return;
    }
    createStandingOrder(
      {
        customerId: customerId!,
        productId: soProduct,
        quantity: parseFloat(soQty),
        shift: soShift,
        weekdays: soWeekdays,
        isActive: true,
      },
      {
        onSuccess: () => {
          setSoModalVisible(false);
          setSoQty('1');
          setSoWeekdays([]);
        },
      },
    );
  }

  function handleAddHoliday() {
    if (!holStart || !holEnd) {
      Alert.alert('Required', 'Please select start and end dates.');
      return;
    }
    createHoliday(
      {
        customerId: customerId!,
        startDate: holStart,
        endDate: holEnd,
        note: holNote.trim() || undefined,
      },
      {
        onSuccess: () => {
          setHolModalVisible(false);
          setHolNote('');
        },
      },
    );
  }

  function toggleWeekday(day: number) {
    setSoWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  }

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView style={styles.center}>
        <Text>{isError ? 'Could not load customer.' : 'Customer not found.'}</Text>
        {isError && <Text onPress={() => refetch()}>{t('retry')}</Text>}
        <Text onPress={() => router.back()}>{t('back')}</Text>
      </SafeAreaView>
    );
  }

  const assignedAgent = agentMap.get(customer.agentId);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>{customer.name}</Text>
        <TouchableOpacity onPress={() => openDialer(customer.phone)}>
          <Text style={{ fontSize: 20 }}>📞</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Card */}
        <View style={styles.card}>
          <View style={styles.profileHeader}>
            <View>
              <Text style={styles.name}>{customer.name}</Text>
              <Text style={styles.address}>📍 {customer.address}</Text>
              {customer.landmark ? <Text style={styles.landmark}>Landmark: {customer.landmark}</Text> : null}
              <Text style={styles.agentInfo}>🛵 Agent: {assignedAgent?.name ?? customer.agentId}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.balanceLabel}>{t('current_balance')}</Text>
              <Text style={[styles.balanceAmount, { color: balancePaise > 0 ? '#DC2626' : '#059669' }]}>
                {formatINR(balancePaise)}
              </Text>
              <Text style={styles.balanceSub}>
                {balancePaise > 0 ? 'Customer Owes' : 'Advance Paid'}
              </Text>
            </View>
          </View>
        </View>

        {/* Standing Orders Section */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>📦 {t('standing_orders')}</Text>
            <TouchableOpacity style={styles.addMiniBtn} onPress={() => setSoModalVisible(true)}>
              <Text style={styles.addMiniBtnText}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {standingOrders.map((so) => {
            const p = productMap.get(so.productId);
            const name = language === 'hi' ? p?.nameHi : p?.nameEn;
            const daysText =
              so.weekdays.length === 0
                ? t('everyday')
                : so.weekdays.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ');

            return (
              <View key={so.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{name ?? so.productId}</Text>
                  <Text style={styles.itemMeta}>
                    {so.quantity} {p?.unit} • <Text style={{ textTransform: 'capitalize' }}>{so.shift}</Text> • {daysText}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => deleteStandingOrder(so.id)}>
                  <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '600' }}>Delete</Text>
                </TouchableOpacity>
              </View>
            );
          })}
          {standingOrders.length === 0 ? (
            <Text style={styles.emptyNote}>No standing orders configured.</Text>
          ) : null}
        </View>

        {/* Holidays Section */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🏖️ Customer Holidays</Text>
            <TouchableOpacity style={styles.addMiniBtn} onPress={() => setHolModalVisible(true)}>
              <Text style={styles.addMiniBtnText}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {holidays.map((h) => (
            <View key={h.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  {formatDate(h.startDate)} - {formatDate(h.endDate)}
                </Text>
                {h.note ? <Text style={styles.itemMeta}>{h.note}</Text> : null}
              </View>
              <TouchableOpacity onPress={() => deleteHoliday(h.id)}>
                <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '600' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
          {holidays.length === 0 ? (
            <Text style={styles.emptyNote}>No holidays scheduled.</Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push({ pathname: '/(owner)/calendar', params: { customerId: customer.id } })}
        >
          <Text style={styles.sectionTitle}>{t('calendar_title')} →</Text>
        </TouchableOpacity>

        {/* Recent Bills */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>💰 Bills Issued ({bills.length})</Text>
          {bills.map((b) => (
            <TouchableOpacity
              key={b.id}
              style={styles.itemRow}
              onPress={() => router.push({ pathname: '/(owner)/billing/[billId]', params: { billId: b.id } })}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  {formatDate(b.periodStart)} - {formatDate(b.periodEnd)}
                </Text>
                <Text style={styles.itemMeta}>
                  Subtotal: {formatINR(b.subtotalPaise)} • Due: {formatINR(b.totalDuePaise)}
                </Text>
              </View>
              <Text style={{ color: '#2563EB', fontWeight: '700' }}>View →</Text>
            </TouchableOpacity>
          ))}
          {bills.length === 0 ? <Text style={styles.emptyNote}>No bills generated yet.</Text> : null}
        </View>

        {/* Payments Ledger */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>💵 Payments Received ({payments.length})</Text>
          {payments.map((p) => (
            <View key={p.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{formatINR(p.amountPaise)} ({p.mode.toUpperCase()})</Text>
                <Text style={styles.itemMeta}>{formatDate(p.date)} {p.note ? `• ${p.note}` : ''}</Text>
              </View>
            </View>
          ))}
          {payments.length === 0 ? <Text style={styles.emptyNote}>No payments recorded.</Text> : null}
        </View>
      </ScrollView>

      {/* Add Standing Order Modal */}
      <Modal visible={soModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('add_standing_order')}</Text>

            <Text style={styles.label}>Product:</Text>
            <View style={styles.chipRow}>
              {products.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.chip, soProduct === p.id && styles.chipActive]}
                  onPress={() => setSoProduct(p.id)}
                >
                  <Text style={[styles.chipText, soProduct === p.id && styles.chipTextActive]}>
                    {p.nameEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Quantity:</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={soQty} onChangeText={setSoQty} placeholder="e.g. 1.5" />

            <Text style={styles.label}>Shift:</Text>
            <View style={styles.chipRow}>
              <TouchableOpacity
                style={[styles.chip, soShift === 'morning' && styles.chipActive]}
                onPress={() => setSoShift('morning')}
              >
                <Text style={[styles.chipText, soShift === 'morning' && styles.chipTextActive]}>Morning</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, soShift === 'evening' && styles.chipActive]}
                onPress={() => setSoShift('evening')}
              >
                <Text style={[styles.chipText, soShift === 'evening' && styles.chipTextActive]}>Evening</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Weekdays (leave empty for daily):</Text>
            <View style={styles.chipRow}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => (
                <TouchableOpacity
                  key={d}
                  style={[styles.chip, soWeekdays.includes(idx) && styles.chipActive]}
                  onPress={() => toggleWeekday(idx)}
                >
                  <Text style={[styles.chipText, soWeekdays.includes(idx) && styles.chipTextActive]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setSoModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleAddStandingOrder}>
                <Text style={{ fontWeight: '700', color: '#fff' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Add Holiday Modal */}
      <Modal visible={holModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Add Customer Holiday</Text>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>From Date:</Text>
                <TouchableOpacity
                  style={[styles.input, { justifyContent: 'center' }]}
                  onPress={() => setHolCalendarTarget('start')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>📅 {holStart}</Text>
                  <Text style={{ fontSize: 11, color: '#64748B' }}>{formatDate(holStart)}</Text>
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.label}>To Date:</Text>
                <TouchableOpacity
                  style={[styles.input, { justifyContent: 'center' }]}
                  onPress={() => setHolCalendarTarget('end')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>📅 {holEnd}</Text>
                  <Text style={{ fontSize: 11, color: '#64748B' }}>{formatDate(holEnd)}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.label, { marginTop: 10 }]}>Note (optional):</Text>
            <TextInput style={styles.input} placeholder="e.g. Vacation" value={holNote} onChangeText={setHolNote} />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setHolModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2563EB' }]} onPress={handleAddHoliday}>
                <Text style={{ fontWeight: '700', color: '#fff' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Calendar Date Picker Modal for Holiday */}
      <Modal
        visible={holCalendarTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setHolCalendarTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxWidth: 360 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.modalTitle}>
                {holCalendarTarget === 'start' ? 'Select From Date' : 'Select To Date'}
              </Text>
              <TouchableOpacity onPress={() => setHolCalendarTarget(null)}>
                <Text style={{ fontSize: 18, color: '#64748B', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Calendar
              current={holCalendarTarget === 'start' ? holStart : holEnd}
              minDate={holCalendarTarget === 'end' ? holStart : today()}
              onDayPress={(day) => {
                if (holCalendarTarget === 'start') {
                  setHolStart(day.dateString);
                  if (holEnd < day.dateString) {
                    setHolEnd(day.dateString);
                  }
                } else {
                  setHolEnd(day.dateString);
                }
                setHolCalendarTarget(null);
              }}
              markedDates={{
                [holCalendarTarget === 'start' ? holStart : holEnd]: {
                  selected: true,
                  selectedColor: '#2563EB',
                },
              }}
              theme={{
                todayTextColor: '#2563EB',
                arrowColor: '#2563EB',
                selectedDayBackgroundColor: '#2563EB',
              }}
            />
            <TouchableOpacity
              style={{ marginTop: 12, paddingVertical: 10, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#E2E8F0' }}
              onPress={() => setHolCalendarTarget(null)}
            >
              <Text style={{ fontSize: 14, color: '#64748B', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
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
  topTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  scroll: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  profileHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  address: { fontSize: 13, color: '#64748B', marginTop: 3 },
  landmark: { fontSize: 12, color: '#94A3B8', marginTop: 1 },
  agentInfo: { fontSize: 13, color: '#2563EB', fontWeight: '600', marginTop: 6 },
  balanceLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  balanceAmount: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  balanceSub: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  addMiniBtn: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  addMiniBtnText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  itemRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  itemTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  itemMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  emptyNote: { fontSize: 13, color: '#94A3B8', marginTop: 6, fontStyle: 'italic' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16,
    borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { fontSize: 12, color: '#475569' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
