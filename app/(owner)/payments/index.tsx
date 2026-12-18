import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAllPayments, useCreatePayment, useDeletePayment } from '../../../src/hooks/usePayments';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useBills } from '../../../src/hooks/useBills';
import { PaymentMode, Payment } from '../../../src/domain/types';
import { formatINR, toPaise } from '../../../src/domain/money';
import { today, formatDate } from '../../../src/domain/dates';
import { useTranslation } from '../../../src/i18n';

export default function OwnerPaymentsScreen() {
  const { t } = useTranslation();
  const { data: payments = [], isLoading } = useAllPayments();
  const { data: customers = [] } = useCustomers();
  const { data: bills = [] } = useBills();
  const { mutate: createPayment, isPending: creating } = useCreatePayment();
  const { mutate: deletePayment } = useDeletePayment();

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id ?? 'cust-1');
  const [amountRupees, setAmountRupees] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [payDate, setPayDate] = useState(today());
  const [note, setNote] = useState('');

  const customerMap = new Map(customers.map((c) => [c.id, c]));

  function handleRecordPayment() {
    if (!amountRupees || parseFloat(amountRupees) <= 0) {
      Alert.alert('Required', 'Please enter a valid payment amount.');
      return;
    }
    const amtPaise = toPaise(parseFloat(amountRupees));

    // Optional multi-bill split: allocate across unpaid bills of this customer
    const custBills = bills.filter((b) => b.customerId === selectedCustomerId && b.status !== 'paid');
    const allocations: { billId: string; amountPaise: number }[] = [];
    let rem = amtPaise;
    for (const b of custBills) {
      if (rem <= 0) break;
      const apply = Math.min(rem, b.totalDuePaise);
      allocations.push({ billId: b.id, amountPaise: apply });
      rem -= apply;
    }

    createPayment(
      {
        customerId: selectedCustomerId,
        amountPaise: amtPaise,
        mode,
        date: payDate,
        note: note.trim() || undefined,
        allocations,
      },
      {
        onSuccess: () => {
          setModalVisible(false);
          setAmountRupees('');
          setNote('');
          Alert.alert('Payment Recorded', `Recorded ${formatINR(amtPaise)} for ${customerMap.get(selectedCustomerId)?.name}`);
        },
      },
    );
  }

  function handleDeletePayment(pay: Payment) {
    Alert.alert('Delete Payment', 'Are you sure you want to delete this payment record?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deletePayment(pay.id) },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('payments_title')}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Text style={styles.addBtnText}>+ {t('add')}</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={[...payments].sort((a, b) => b.date.localeCompare(a.date))}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const cust = customerMap.get(item.customerId);
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.custName}>{cust?.name ?? item.customerId}</Text>
                    <Text style={styles.dateText}>
                      📅 {formatDate(item.date)} • Mode: <Text style={{ fontWeight: '700', textTransform: 'uppercase' }}>{item.mode}</Text>
                    </Text>
                    {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text style={styles.amountText}>{item.kind === 'previous_due' ? '+' : ''}{formatINR(item.amountPaise)}</Text>
                    {!!item.kind && <Text style={styles.dateText}>{t(`entry_${item.kind}`)}</Text>}
                    {!item.sourceOrderId && (
                      <TouchableOpacity onPress={() => handleDeletePayment(item)}>
                        <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: '600' }}>Delete</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No payments recorded yet.</Text>
          }
        />
      )}

      {/* Record Payment Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t('add_payment')}</Text>

            <Text style={styles.label}>Customer:</Text>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={customers}
              keyExtractor={(c) => c.id}
              contentContainerStyle={{ gap: 8, marginVertical: 6 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.chip, selectedCustomerId === item.id && styles.chipActive]}
                  onPress={() => setSelectedCustomerId(item.id)}
                >
                  <Text style={[styles.chipText, selectedCustomerId === item.id && styles.chipTextActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />

            <Text style={styles.label}>{t('payment_amount')}:</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 1500"
              keyboardType="numeric"
              value={amountRupees}
              onChangeText={setAmountRupees}
            />

            <Text style={styles.label}>{t('payment_mode')}:</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 4 }}>
              {(['cash', 'upi', 'bank', 'cheque'] as PaymentMode[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.chip, mode === m && styles.chipActive]}
                  onPress={() => setMode(m)}
                >
                  <Text style={[styles.chipText, mode === m && styles.chipTextActive, { textTransform: 'uppercase' }]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{t('payment_date')}:</Text>
            <TextInput style={styles.input} value={payDate} onChangeText={setPayDate} placeholder="YYYY-MM-DD" />

            <Text style={styles.label}>{t('payment_note')}:</Text>
            <TextInput style={styles.input} placeholder="e.g. Monthly settlement" value={note} onChangeText={setNote} />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#E2E8F0' }]} onPress={() => setModalVisible(false)}>
                <Text style={{ fontWeight: '600', color: '#334155' }}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#10B981' }]} onPress={handleRecordPayment} disabled={creating}>
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>Record Payment</Text>}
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
  addBtn: { backgroundColor: '#10B981', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  list: { padding: 16, gap: 10 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  custName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  dateText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  noteText: { fontSize: 12, color: '#475569', marginTop: 4, fontStyle: 'italic' },
  amountText: { fontSize: 16, fontWeight: '800', color: '#059669' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 30, fontSize: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    padding: 10, fontSize: 14, backgroundColor: '#F8FAFC',
  },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { fontSize: 12, color: '#475569' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
});
