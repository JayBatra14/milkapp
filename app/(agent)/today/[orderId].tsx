import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useOrderById, useUpdateOrder } from '../../../src/hooks/useOrders';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { useProducts } from '../../../src/hooks/useProducts';
import { useSettings } from '../../../src/hooks/useSettings';
import { formatDate, today } from '../../../src/domain/dates';
import { formatINR, multiplyPaise, toPaise } from '../../../src/domain/money';
import { NotDeliveredReason, OrderItem } from '../../../src/domain/types';
import { useTranslation } from '../../../src/i18n';

export default function AgentOrderDetailScreen() {
  const { t, language } = useTranslation();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

  const { data: order, isLoading, isError, refetch } = useOrderById(orderId ?? '');
  const { data: customer } = useCustomer(order?.customerId ?? '');
  const { data: products = [] } = useProducts();
  const { data: settings } = useSettings();
  const { mutate: updateOrder, isPending: updating } = useUpdateOrder();

  const [items, setItems] = useState<OrderItem[]>([]);
  const [cashCollected, setCashCollected] = useState('');
  const [reasonModalVisible, setReasonModalVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<NotDeliveredReason>('customer_not_home');
  const [notDeliveredNote, setNotDeliveredNote] = useState('');

  useEffect(() => {
    if (order) {
      setItems(JSON.parse(JSON.stringify(order.items)));
      setCashCollected(order.cashCollectedPaise ? (order.cashCollectedPaise / 100).toString() : '');
    }
  }, [order]);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const canModifyQuantity = settings?.agentsCanChangeQty ?? true;
  const isDelivered = order?.status === 'delivered';
  const isToday = order?.date === today();

  function handleQuantityChange(productId: string, delta: number) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.productId !== productId) return it;
        const newQty = Math.max(0, it.quantity + delta);
        return { ...it, quantity: Number(newQty.toFixed(3)) };
      }),
    );
  }

  function handleMarkDelivered() {
    if (!order) return;
    const enteredCash = cashCollected.trim();
    const cashPaise = toPaise(Number(enteredCash));
    if ((enteredCash && !/^\d+(\.\d{1,2})?$/.test(enteredCash)) || !Number.isSafeInteger(cashPaise)) {
      Alert.alert('Invalid amount', 'Enter a cash amount with up to two decimal places.');
      return;
    }

    updateOrder(
      {
        id: order.id,
        patch: {
          status: 'delivered',
          items,
          cashCollectedPaise: cashPaise,
          deliveredAt: new Date().toISOString(),
          notDeliveredReason: undefined,
          notDeliveredNote: undefined,
        },
      },
      {
        onError: (error) => Alert.alert('Unable to save delivery', error.message),
        onSuccess: () => {
          Alert.alert('Success', 'Order marked as delivered!', [
            { text: 'OK', onPress: () => router.back() },
          ]);
        },
      },
    );
  }

  function handleConfirmNotDelivered() {
    if (!order) return;
    setReasonModalVisible(false);
    updateOrder(
      {
        id: order.id,
        patch: {
          status: 'not_delivered',
          notDeliveredReason: selectedReason,
          notDeliveredNote: notDeliveredNote.trim() || undefined,
          cashCollectedPaise: 0,
        },
      },
      {
        onError: (error) => Alert.alert('Unable to save delivery', error.message),
        onSuccess: () => {
          Alert.alert('Updated', 'Order marked as not delivered.', [
            { text: 'OK', onPress: () => router.back() },
          ]);
        },
      },
    );
  }

  function handleUndoDelivery() {
    if (!order) return;
    Alert.alert('Undo Delivery', 'Reset this order back to pending?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Undo',
        style: 'destructive',
        onPress: () => {
          updateOrder(
            {
              id: order.id,
              patch: {
                status: 'pending',
                deliveredAt: undefined,
                cashCollectedPaise: 0,
              },
            },
            {
              onError: (error) => Alert.alert('Unable to undo delivery', error.message),
              onSuccess: () => {
                Alert.alert('Reset', 'Order is now pending.');
              },
            },
          );
        },
      },
    ]);
  }

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.center}>
        <Text>{isError ? 'Could not load delivery.' : 'Delivery not found.'}</Text>
        {isError && <Text onPress={() => refetch()}>{t('retry')}</Text>}
        <Text onPress={() => router.back()}>{t('back')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t('order_detail')}</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Customer Header Card */}
        <View style={styles.card}>
          <Text style={styles.customerName}>{customer?.name}</Text>
          <Text style={styles.customerAddress}>📍 {customer?.address}</Text>
          {customer?.landmark ? (
            <Text style={styles.customerLandmark}>Landmark: {customer.landmark}</Text>
          ) : null}
          <Text style={styles.orderMeta}>
            Date: {formatDate(order.date)} • Shift: <Text style={{ textTransform: 'capitalize' }}>{order.shift}</Text>
          </Text>

          {/* Current Status Badge */}
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Current Status:</Text>
            <View
              style={[
                styles.statusBadge,
                order.status === 'delivered' && { backgroundColor: '#D1FAE5' },
                order.status === 'not_delivered' && { backgroundColor: '#FEE2E2' },
                order.status === 'pending' && { backgroundColor: '#FEF3C7' },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  order.status === 'delivered' && { color: '#065F46' },
                  order.status === 'not_delivered' && { color: '#991B1B' },
                  order.status === 'pending' && { color: '#92400E' },
                ]}
              >
                {t(`status_${order.status}` as any)}
              </Text>
            </View>
          </View>
        </View>

        {/* Items Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('items')}</Text>
          {items.map((item) => {
            const p = productMap.get(item.productId);
            const name = language === 'hi' ? p?.nameHi : p?.nameEn;
            const lineTotal = multiplyPaise(item.unitPricePaise, item.quantity);

            return (
              <View key={item.productId} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{name ?? item.productId}</Text>
                  <Text style={styles.productPrice}>
                    {formatINR(item.unitPricePaise)} per {p?.unit} • Total: {formatINR(lineTotal)}
                  </Text>
                </View>

                {/* Quantity Controls */}
                {canModifyQuantity && !isDelivered ? (
                  <View style={styles.qtyControls}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => handleQuantityChange(item.productId, -0.5)}
                    >
                      <Text style={styles.qtyBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>
                      {item.quantity} {p?.unit}
                    </Text>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => handleQuantityChange(item.productId, 0.5)}
                    >
                      <Text style={styles.qtyBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.fixedQtyText}>
                    {item.quantity} {p?.unit}
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        {/* Cash Collected Field */}
        {!isDelivered ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>💵 {t('cash_collected')}</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 100 (leave empty if none)"
              keyboardType="numeric"
              value={cashCollected}
              onChangeText={setCashCollected}
            />
          </View>
        ) : null}

        {/* Non-Delivery Reason Display (if applicable) */}
        {order.status === 'not_delivered' && order.notDeliveredReason ? (
          <View style={[styles.card, { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' }]}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#991B1B' }}>
              Reason: {t(`reason_${order.notDeliveredReason}` as any)}
            </Text>
            {order.notDeliveredNote ? (
              <Text style={{ fontSize: 13, color: '#7F1D1D', marginTop: 4 }}>
                Note: {order.notDeliveredNote}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          {!isDelivered ? (
            <>
              <TouchableOpacity
                style={[styles.mainBtn, styles.deliverBtn]}
                onPress={handleMarkDelivered}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnText}>✅ {t('mark_delivered')}</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.mainBtn, styles.notDeliverBtn]}
                onPress={() => setReasonModalVisible(true)}
                disabled={updating}
              >
                <Text style={styles.notDeliverBtnText}>❌ {t('mark_not_delivered')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            // Only allow undoing if delivered today
            isToday && (
              <TouchableOpacity
                style={[styles.mainBtn, styles.undoBtn]}
                onPress={handleUndoDelivery}
                disabled={updating}
              >
                <Text style={styles.undoBtnText}>↩️ {t('undo_delivery')}</Text>
              </TouchableOpacity>
            )
          )}
        </View>
      </ScrollView>

      {/* Not Delivered Reason Picker Modal */}
      <Modal visible={reasonModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('reason_for_non_delivery')}</Text>
            {(
              [
                'customer_not_home',
                'customer_on_holiday',
                'refused',
                'other',
              ] as NotDeliveredReason[]
            ).map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.reasonOption, selectedReason === r && styles.reasonOptionActive]}
                onPress={() => setSelectedReason(r)}
              >
                <Text style={[styles.reasonText, selectedReason === r && styles.reasonTextActive]}>
                  {t(`reason_${r}` as any)}
                </Text>
              </TouchableOpacity>
            ))}

            <TextInput
              style={[styles.input, { marginTop: 12 }]}
              placeholder={t('note')}
              value={notDeliveredNote}
              onChangeText={setNotDeliveredNote}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.modalActionBtn, { backgroundColor: '#E2E8F0' }]}
                onPress={() => setReasonModalVisible(false)}
              >
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalActionBtn, { backgroundColor: '#DC2626' }]}
                onPress={handleConfirmNotDelivered}
              >
                <Text style={{ fontWeight: '600', color: '#fff' }}>{t('confirm')}</Text>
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
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  backBtn: { width: 60 },
  backBtnText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  topBarTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  scroll: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  customerName: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  customerAddress: { fontSize: 14, color: '#64748B', marginTop: 4 },
  customerLandmark: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  orderMeta: { fontSize: 13, color: '#475569', marginTop: 8, fontWeight: '500' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  statusLabel: { fontSize: 14, fontWeight: '600', color: '#475569' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  itemRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  productName: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  productPrice: { fontSize: 12, color: '#64748B', marginTop: 2 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#EFF6FF',
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE',
  },
  qtyBtnText: { fontSize: 18, fontWeight: '700', color: '#2563EB' },
  qtyText: { fontSize: 14, fontWeight: '700', color: '#0F172A', minWidth: 40, textAlign: 'center' },
  fixedQtyText: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 12, fontSize: 15, backgroundColor: '#F8FAFC', color: '#0F172A',
  },
  buttonContainer: { gap: 12, marginTop: 8 },
  mainBtn: { borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  deliverBtn: { backgroundColor: '#10B981' },
  btnText: { fontSize: 17, fontWeight: '700', color: '#fff' },
  notDeliverBtn: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5' },
  notDeliverBtnText: { fontSize: 16, fontWeight: '700', color: '#DC2626' },
  undoBtn: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  undoBtnText: { fontSize: 16, fontWeight: '700', color: '#475569' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  reasonOption: {
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 8,
  },
  reasonOptionActive: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  reasonText: { fontSize: 15, color: '#334155', fontWeight: '500' },
  reasonTextActive: { color: '#DC2626', fontWeight: '700' },
  modalActionBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
