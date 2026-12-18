import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useLocalSearchParams, router } from 'expo-router';
import { useCustomer, useUpdateCustomer } from '../../../src/hooks/useCustomers';
import { useStandingOrdersByCustomer, useCreateStandingOrder, useUpdateStandingOrder, useDeleteStandingOrder } from '../../../src/hooks/useStandingOrders';
import { useHolidaysByCustomer, useCreateHoliday, useDeleteHoliday } from '../../../src/hooks/useHolidays';
import { DeliverySheet } from '../../../src/components/DeliverySheets';
import { CustomerDetail } from '../../../src/components/CustomerDetail';
import { CustomerRatesSheet } from '../../../src/components/CustomerRatesSheet';
import { useProducts } from '../../../src/hooks/useProducts';
import { useAgents } from '../../../src/hooks/useAgents';
import { monthlyEntriesEnabled } from '../../../src/hooks/useMonthlyEntries';
import { customerRatesEnabled } from '../../../src/hooks/useCustomerRates';
import { formatDate, today, addDays } from '../../../src/domain/dates';
import { openDialer } from '../../../src/utils/whatsapp';
import { Customer, Shift, StandingOrderLine } from '../../../src/domain/types';
import { useTranslation } from '../../../src/i18n';

const weekdayNames = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
};

export default function CustomerDetailScreen() {
  const { t, language } = useTranslation();
  const { customerId } = useLocalSearchParams<{ customerId: string }>();

  const { data: customer, isLoading, isError, refetch } = useCustomer(customerId ?? '');
  const { data: standingOrders = [] } = useStandingOrdersByCustomer(customerId ?? '');
  const { data: holidays = [] } = useHolidaysByCustomer(customerId ?? '');
  const { data: products = [] } = useProducts();
  const { data: agents = [] } = useAgents();

  const updateCustomer = useUpdateCustomer();
  const [draft, setDraft] = useState<Pick<Customer, 'name' | 'phone' | 'address' | 'landmark' | 'agentId' | 'status'> | null>(null);
  const [showRates, setShowRates] = useState(false);
  const editableFields = ['name', 'phone', 'address', 'landmark'] as const;

  const createStandingOrder = useCreateStandingOrder();
  const updateStandingOrder = useUpdateStandingOrder();
  const { mutate: deleteStandingOrder } = useDeleteStandingOrder();
  const { mutate: createHoliday } = useCreateHoliday();
  const { mutate: deleteHoliday } = useDeleteHoliday();

  const [soModalVisible, setSoModalVisible] = useState(false);
  const [editingRecurringOrder, setEditingRecurringOrder] = useState<StandingOrderLine>();
  const [soProduct, setSoProduct] = useState('');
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
  const standingProducts = products.filter((product) => !product.isArchived || product.id === editingRecurringOrder?.productId);
  const savingRecurringOrder = createStandingOrder.isPending || updateStandingOrder.isPending;
  const agentMap = new Map(agents.map((a) => [a.id, a]));

  function openRecurringOrder(order?: StandingOrderLine) {
    setEditingRecurringOrder(order);
    setSoProduct(order?.productId ?? products.find((product) => !product.isArchived)?.id ?? '');
    setSoQty(order ? String(order.quantity) : '1');
    setSoShift(order?.shift ?? 'morning');
    setSoWeekdays(order?.weekdays ?? []);
    setSoModalVisible(true);
  }

  async function saveRecurringOrder() {
    if (!customer || savingRecurringOrder) return;
    const quantity = Number(soQty.trim().replace(',', '.'));
    if (!standingProducts.some((product) => product.id === soProduct) || !Number.isFinite(quantity) || quantity <= 0) {
      Alert.alert(t('error'), t('recurring_order_required'));
      return;
    }
    const fields = { productId: soProduct, quantity, shift: soShift, weekdays: soWeekdays };
    try {
      if (editingRecurringOrder) {
        await updateStandingOrder.mutateAsync({ id: editingRecurringOrder.id, patch: fields });
      } else {
        await createStandingOrder.mutateAsync({ ...fields, customerId: customer.id, isActive: true });
      }
      setSoModalVisible(false);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    }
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

  function saveCustomer() {
    if (!draft || !customer || updateCustomer.isPending) return;
    const name = draft.name.trim();
    const phone = draft.phone.trim();
    const address = draft.address.trim();
    if (!name || !phone || !address) {
      Alert.alert(t('error'), t('customer_required_details'));
      return;
    }
    updateCustomer.mutate({
      id: customer.id,
      patch: { ...draft, name, phone, address, landmark: draft.landmark?.trim() || '' },
    }, {
      onSuccess: () => setDraft(null),
      onError: (error) => Alert.alert(t('error'), error.message),
    });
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
    <>
      <CustomerDetail
        customerId={customer.id}
        callCustomer={customer.phone ? () => openDialer(customer.phone) : undefined}
        onOpenBill={(billId) => router.push({ pathname: '/(owner)/billing/[billId]', params: { billId } })}
        profileDetails={
          <View style={styles.profileDetails}>
            <TouchableOpacity accessibilityRole="button" style={styles.editButton} onPress={() => setDraft({
              name: customer.name, phone: customer.phone, address: customer.address, landmark: customer.landmark,
              agentId: customer.agentId, status: customer.status,
            })}>
              <Text style={styles.addMiniBtnText}>{t('edit_customer')}</Text>
            </TouchableOpacity>
            <Text style={styles.agentInfo}>
              {t('customer_agent')} · {assignedAgent?.name ?? t(customer.agentId ? 'assigned_agent_unavailable' : 'agent_unassigned')}
            </Text>
            {monthlyEntriesEnabled && (
              <TouchableOpacity accessibilityRole="button" style={styles.editButton}
                onPress={() => router.push({ pathname: '/(owner)/monthly-entry/[customerId]', params: { customerId: customer.id } })}>
                <Text style={styles.addMiniBtnText}>{t('monthly_bulk_entry')} ›</Text>
              </TouchableOpacity>
            )}
            {customerRatesEnabled && (
              <TouchableOpacity accessibilityRole="button" style={styles.editButton} onPress={() => setShowRates(true)}>
                <Text style={styles.addMiniBtnText}>{t('customer_rates')} ›</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      >
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{t('standing_orders')}</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('add_standing_order')} style={styles.addMiniBtn} onPress={() => openRecurringOrder()}>
              <Text style={styles.addMiniBtnText}>+ {t('add')}</Text>
            </TouchableOpacity>
          </View>

          {standingOrders.map((so) => {
            const p = productMap.get(so.productId);
            const name = language === 'hi' ? p?.nameHi : p?.nameEn;
            const daysText =
              so.weekdays.length === 0
                ? t('everyday')
                : so.weekdays.map((d) => weekdayNames[language][d]).join(', ');

            return (
              <View key={so.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{name ?? so.productId}</Text>
                  <Text style={styles.itemMeta}>
                    {so.quantity}{p ? ` ${t(`unit_${p.unit}`)}` : ''} · {t(`shift_${so.shift}`)} · {daysText}
                  </Text>
                </View>
                <View style={styles.recurringActions}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${t('edit_standing_order')} · ${name ?? so.productId}`}
                    style={styles.recurringAction} onPress={() => openRecurringOrder(so)}>
                    <Text style={styles.addMiniBtnText}>{t('edit')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button" style={styles.recurringAction} onPress={() => deleteStandingOrder(so.id)}>
                    <Text style={styles.deleteRecurringText}>{t('delete')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {standingOrders.length === 0 ? (
            <Text style={styles.emptyNote}>{t('no_recurring_orders')}</Text>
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

      </CustomerDetail>

      {showRates && <CustomerRatesSheet customer={customer} products={products} onClose={() => setShowRates(false)} />}

      {draft && (
        <DeliverySheet title={t('edit_customer')} onClose={() => { if (!updateCustomer.isPending) setDraft(null); }}>
          {editableFields.map((field) => (
            <View key={field}>
              <Text style={styles.label}>{t(`customer_${field}`)}</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel={t(`customer_${field}`)}
                value={draft[field] ?? ''}
                keyboardType={field === 'phone' ? 'phone-pad' : 'default'}
                editable={!updateCustomer.isPending}
                onChangeText={(value) => setDraft((current) => current && ({ ...current, [field]: value }))}
              />
            </View>
          ))}
          <Text style={styles.label}>{t('customer_agent')}</Text>
          <View style={styles.chipRow}>
            {agents.filter((agent) => agent.id === draft.agentId || (agent.isActive && !agent.isArchived)).map((agent) => (
              <TouchableOpacity key={agent.id} style={[styles.chip, draft.agentId === agent.id && styles.chipActive]}
                accessibilityRole="radio" accessibilityState={{ checked: draft.agentId === agent.id }}
                disabled={updateCustomer.isPending} onPress={() => setDraft((current) => current && ({ ...current, agentId: agent.id }))}>
                <Text style={[styles.chipText, draft.agentId === agent.id && styles.chipTextActive]}>{agent.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>{t('customer_status')}</Text>
          <View style={styles.chipRow}>
            {(['active', 'stopped'] as const).map((status) => (
              <TouchableOpacity key={status} style={[styles.chip, draft.status === status && styles.chipActive]}
                accessibilityRole="radio" accessibilityState={{ checked: draft.status === status }}
                disabled={updateCustomer.isPending} onPress={() => setDraft((current) => current && ({ ...current, status }))}>
                <Text style={[styles.chipText, draft.status === status && styles.chipTextActive]}>{t(`customer_${status}`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity accessibilityRole="button" disabled={updateCustomer.isPending}
            style={[styles.modalBtn, { flex: 0, backgroundColor: '#2563EB' }]} onPress={saveCustomer}>
            {updateCustomer.isPending ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>{t('save')}</Text>}
          </TouchableOpacity>
        </DeliverySheet>
      )}

      {soModalVisible && (
        <DeliverySheet title={t(editingRecurringOrder ? 'edit_standing_order' : 'add_standing_order')}
          onClose={() => { if (!savingRecurringOrder) setSoModalVisible(false); }}>
          <Text style={styles.label}>{t('products_title')}</Text>
          <View style={styles.chipRow}>
            {standingProducts.map((product) => (
              <TouchableOpacity key={product.id} style={[styles.chip, soProduct === product.id && styles.chipActive]}
                accessibilityRole="radio" accessibilityState={{ checked: soProduct === product.id }}
                disabled={savingRecurringOrder} onPress={() => setSoProduct(product.id)}>
                <Text style={[styles.chipText, soProduct === product.id && styles.chipTextActive]}>
                  {language === 'hi' ? product.nameHi : product.nameEn}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>{t('quantity')}</Text>
          <TextInput accessibilityLabel={t('quantity')} style={styles.input} keyboardType="decimal-pad"
            value={soQty} onChangeText={setSoQty} editable={!savingRecurringOrder} />
          <Text style={styles.label}>{t('shift')}</Text>
          <View style={styles.chipRow}>
            {(['morning', 'evening'] as const).map((shift) => (
              <TouchableOpacity key={shift} style={[styles.chip, soShift === shift && styles.chipActive]}
                accessibilityRole="radio" accessibilityState={{ checked: soShift === shift }}
                disabled={savingRecurringOrder} onPress={() => setSoShift(shift)}>
                <Text style={[styles.chipText, soShift === shift && styles.chipTextActive]}>{t(`shift_${shift}`)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>{t('recurring_order_weekdays')}</Text>
          <View style={styles.chipRow}>
            {weekdayNames[language].map((day, index) => (
              <TouchableOpacity key={day} style={[styles.chip, soWeekdays.includes(index) && styles.chipActive]}
                accessibilityRole="checkbox" accessibilityState={{ checked: soWeekdays.includes(index) }}
                disabled={savingRecurringOrder} onPress={() => toggleWeekday(index)}>
                <Text style={[styles.chipText, soWeekdays.includes(index) && styles.chipTextActive]}>{day}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity accessibilityRole="button" disabled={savingRecurringOrder}
            style={[styles.modalBtn, { flex: 0, backgroundColor: '#2563EB' }]} onPress={() => void saveRecurringOrder()}>
            {savingRecurringOrder ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>{t('save')}</Text>}
          </TouchableOpacity>
        </DeliverySheet>
      )}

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
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  profileDetails: { gap: 6 },
  editButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, backgroundColor: '#EFF6FF', borderRadius: 8 },
  agentInfo: { fontSize: 13, color: '#1D4ED8', fontWeight: '600' },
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
  recurringActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  recurringAction: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  deleteRecurringText: { color: '#B91C1C', fontSize: 12, fontWeight: '600' },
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
