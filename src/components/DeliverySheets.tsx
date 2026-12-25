import React, { ReactNode, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDate } from '../domain/dates';
import { orderTotalPaise } from '../domain/deliveries';
import { formatINR } from '../domain/money';
import { Customer, DateString, Order, Product } from '../domain/types';
import { useCreateHoliday } from '../hooks/useHolidays';
import { useCreateOrder } from '../hooks/useOrders';
import { useCurrentPrices } from '../hooks/useProducts';
import { useTranslation } from '../i18n';

export function DeliverySheet({ title, onClose, children }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} style={styles.close}>
              <Text style={styles.closeText}>×</Text>
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function AddProductsSheet({ customer, order, products, onClose, onCreated }: {
  customer: Customer;
  order: Order;
  products: Product[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, language, text } = useTranslation();
  const prices = useCurrentPrices(order.date, customer.id);
  const createOrder = useCreateOrder();
  const saving = useRef(false);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const priceMap = new Map(prices.data?.map((price) => [price.productId, price.pricePaise]));
  const pricedProducts = products.flatMap((product) => {
    const price = priceMap.get(product.id);
    return product.isAvailable && price !== undefined ? [{ product, price }] : [];
  });
  const selectedProducts = pricedProducts.filter(({ product }) => quantities[product.id]?.trim());
  const items = selectedProducts.map(({ product, price }) => ({
    productId: product.id,
    quantity: Number(quantities[product.id].trim().replace(',', '.')),
    unitPricePaise: price,
  }));
  const total = orderTotalPaise(items);

  async function save() {
    if (saving.current || !items.length) return;
    if (!Number.isSafeInteger(total) || items.some((item) =>
      item.quantity <= 0 || !/^\d+(?:[.,]\d{1,3})?$/.test(quantities[item.productId].trim()))) {
      Alert.alert(t('error'), t('invalid_order_quantity'));
      return;
    }

    saving.current = true;
    try {
      await createOrder.mutateAsync({
        customerId: customer.id,
        agentId: order.agentId,
        date: order.date,
        shift: order.shift,
        status: 'pending',
        items,
      });
      onCreated();
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : undefined);
    } finally {
      saving.current = false;
    }
  }

  return (
    <DeliverySheet title={t('add_extra_products')} onClose={() => { if (!saving.current) onClose(); }}>
      <Text style={styles.context}>{text(customer.name)} · {t(`shift_${order.shift}`)}</Text>
      {prices.isLoading && <ActivityIndicator color="#2563EB" />}
      {prices.isError && (
        <Text accessibilityRole="button" style={styles.link} onPress={() => void prices.refetch()}>{t('retry')}</Text>
      )}
      {prices.isSuccess && pricedProducts.length === 0 && <Text style={styles.context}>{t('no_orderable_products')}</Text>}
      {pricedProducts.map(({ product, price }) => {
        const name = language === 'hi' ? product.nameHi : product.nameEn;
        return (
          <View style={styles.productRow} key={product.id}>
            <View style={styles.productLabel}>
              <Text style={styles.label}>{name}</Text>
              <Text style={styles.context}>{formatINR(price)} / {t(`unit_${product.unit}`)}</Text>
            </View>
            <TextInput
              accessibilityLabel={`${name} · ${t('quantity')}`}
              style={[styles.input, styles.quantityInput]}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor="#64748B"
              editable={!createOrder.isPending}
              value={quantities[product.id] ?? ''}
              onChangeText={(quantity) => setQuantities((previous) => ({ ...previous, [product.id]: quantity }))}
            />
          </View>
        );
      })}
      {items.length > 0 && Number.isSafeInteger(total) && total >= 0 && (
        <Text style={styles.label}>{t('order_amount')} · {formatINR(total)}</Text>
      )}
      <SaveButton
        label={t('add_pending_order')}
        onPress={save}
        disabled={!prices.isSuccess || items.length === 0}
        saving={createOrder.isPending}
      />
    </DeliverySheet>
  );
}

export function AddVacationSheet({ customer, date, onClose }: {
  customer: Customer;
  date: DateString;
  onClose: () => void;
}) {
  const { t, text } = useTranslation();
  const [startDate, setStartDate] = useState(date);
  const [endDate, setEndDate] = useState(date);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const createHoliday = useCreateHoliday();
  const saving = useRef(false);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      await createHoliday.mutateAsync({ customerId: customer.id, startDate, endDate, note: note.trim() || undefined });
      onClose();
      Alert.alert(t('vacation_saved'), `${formatDate(startDate)} – ${formatDate(endDate)}`);
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : undefined);
    } finally {
      saving.current = false;
    }
  }

  function close() {
    if (saving.current) return;
    if (picking) setPicking(null);
    else onClose();
  }

  const selectedDate = picking === 'end' ? endDate : startDate;
  return (
    <DeliverySheet title={picking ? t(picking === 'start' ? 'vacation_start' : 'vacation_end') : t('add_vacation')} onClose={close}>
      <Text style={styles.context}>{text(customer.name)}</Text>
      {picking ? (
        <Calendar
          current={selectedDate}
          minDate={picking === 'end' ? startDate : date}
          markedDates={{ [selectedDate]: { selected: true, selectedColor: '#2563EB' } }}
          onDayPress={({ dateString }) => {
            if (picking === 'start') {
              setStartDate(dateString);
              if (endDate < dateString) setEndDate(dateString);
            } else {
              setEndDate(dateString);
            }
            setPicking(null);
          }}
        />
      ) : (
        <>
          <View style={styles.dateRow}>
            {(['start', 'end'] as const).map((field) => (
              <TouchableOpacity
                key={field}
                accessibilityRole="button"
                style={[styles.input, styles.dateButton]}
                disabled={createHoliday.isPending}
                onPress={() => setPicking(field)}
              >
                <Text style={styles.context}>{t(field === 'start' ? 'vacation_start' : 'vacation_end')}</Text>
                <Text style={styles.label}>{formatDate(field === 'start' ? startDate : endDate)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            accessibilityLabel={t('note')}
            style={styles.input}
            placeholder={t('note')}
            placeholderTextColor="#64748B"
            editable={!createHoliday.isPending}
            value={note}
            onChangeText={setNote}
          />
          <SaveButton label={t('save')} onPress={save} saving={createHoliday.isPending} />
        </>
      )}
    </DeliverySheet>
  );
}

function SaveButton({ label, onPress, disabled, saving }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  saving: boolean;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: saving }}
      style={[styles.save, (disabled || saving) && styles.disabled]}
      onPress={onPress}
      disabled={disabled || saving}
    >
      {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.55)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  title: { flex: 1, color: '#0F172A', fontSize: 19, fontWeight: '800' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#475569', fontSize: 28 },
  content: { paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  context: { color: '#475569', fontSize: 13 },
  label: { color: '#0F172A', fontWeight: '700', fontSize: 15 },
  link: { color: '#1D4ED8', fontWeight: '700' },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  productLabel: { flex: 1, gap: 3 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateButton: { flex: 1, gap: 4 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, backgroundColor: '#F8FAFC', color: '#0F172A' },
  quantityInput: { width: 82, textAlign: 'center' },
  save: { backgroundColor: '#2563EB', borderRadius: 10, padding: 13, alignItems: 'center' },
  disabled: { opacity: 0.55 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
