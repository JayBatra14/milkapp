import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useBill } from '../../../src/hooks/useBills';
import { useCustomer } from '../../../src/hooks/useCustomers';
import { useSettings } from '../../../src/hooks/useSettings';
import { useProducts } from '../../../src/hooks/useProducts';
import { formatINR } from '../../../src/domain/money';
import { formatDate } from '../../../src/domain/dates';
import { generateAndShareBillPdf } from '../../../src/utils/pdf';
import { shareBillViaWhatsApp } from '../../../src/utils/whatsapp';
import { useTranslation } from '../../../src/i18n';

export default function BillDetailScreen() {
  const { t, language } = useTranslation();
  const { billId } = useLocalSearchParams<{ billId: string }>();

  const { data: bill, isLoading: billLoading, isError: billError, refetch: refetchBill } = useBill(billId ?? '');
  const { data: customer, isLoading: customerLoading, isError: customerError, refetch: refetchCustomer } = useCustomer(bill?.customerId ?? '');
  const { data: settings, isLoading: settingsLoading, isError: settingsError, refetch: refetchSettings } = useSettings();
  const { data: products = [], isLoading: productsLoading } = useProducts();

  const [sharingPdf, setSharingPdf] = useState(false);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const productNames: Record<string, string> = {};
  products.forEach((p) => {
    productNames[p.id] = language === 'hi' ? p.nameHi : p.nameEn;
  });

  async function handleSharePdf() {
    if (!bill || !customer || !settings) return;
    try {
      setSharingPdf(true);
      await generateAndShareBillPdf({
        bill,
        customer,
        settings,
        productNames,
      });
    } catch (error) {
      Alert.alert('Unable to share PDF', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSharingPdf(false);
    }
  }

  async function handleShareWhatsApp() {
    if (!bill || !customer || !settings) return;
    try {
      await shareBillViaWhatsApp({ bill, customer, settings });
    } catch (error) {
      Alert.alert('Unable to open WhatsApp', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  if (billLoading || customerLoading || settingsLoading || productsLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (!bill || !customer || !settings) {
    const hasError = billError || customerError || settingsError;

    function retry() {
      if (billError) void refetchBill();
      if (customerError) void refetchCustomer();
      if (settingsError) void refetchSettings();
    }

    return (
      <SafeAreaView style={styles.center}>
        <Text>{hasError ? 'Could not load bill details.' : 'Bill details are unavailable.'}</Text>
        {hasError && <Text onPress={retry}>{t('retry')}</Text>}
        <Text onPress={() => router.back()}>{t('back')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Bill #{bill.id}</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Bill Overview Card */}
        <View style={styles.card}>
          <Text style={styles.shopName}>🥛 {settings.shopName}</Text>
          <Text style={styles.periodText}>
            Billing Period: {formatDate(bill.periodStart)} to {formatDate(bill.periodEnd)}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.customerName}>{customer.name}</Text>
          <Text style={styles.customerMeta}>📍 {customer.address}</Text>
          <Text style={styles.customerMeta}>📞 {customer.phone}</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.shareButtons}>
          <TouchableOpacity
            style={[styles.shareBtn, styles.pdfBtn]}
            onPress={handleSharePdf}
            disabled={sharingPdf}
          >
            {sharingPdf ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.shareBtnText}>Share PDF</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shareBtn, styles.waBtn]}
            onPress={handleShareWhatsApp}
          >
            <Text style={styles.shareBtnText}>Share on WhatsApp</Text>
          </TouchableOpacity>
        </View>

        {/* Itemised Table */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Itemised Deliveries ({bill.items.length})</Text>

          {bill.items.map((it, idx) => {
            const prod = productMap.get(it.productId);
            const name = language === 'hi' ? prod?.nameHi : prod?.nameEn;

            return (
              <View key={`${it.date}-${it.shift}-${idx}`} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemDate}>
                    {formatDate(it.date)} • <Text style={{ textTransform: 'capitalize' }}>{it.shift}</Text>
                  </Text>
                  <Text style={styles.itemName}>
                    {it.quantity} {prod?.unit} {name ?? it.productId}
                  </Text>
                </View>
                <Text style={styles.itemPrice}>{formatINR(it.lineTotalPaise)}</Text>
              </View>
            );
          })}
        </View>

        {/* Totals Summary */}
        <View style={styles.card}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal (Delivered items):</Text>
            <Text style={styles.totalValue}>{formatINR(bill.subtotalPaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Previous Balance Carried Forward:</Text>
            <Text style={styles.totalValue}>{formatINR(bill.openingBalancePaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Payments Received in Period:</Text>
            <Text style={[styles.totalValue, { color: '#059669' }]}>
              - {formatINR(bill.paymentsDuringPeriodPaise)}
            </Text>
          </View>

          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>Total Amount Due:</Text>
            <Text style={styles.grandTotalValue}>{formatINR(bill.totalDuePaise)}</Text>
          </View>

          {/* UPI Payment Box */}
          <View style={styles.upiBox}>
            <Text style={styles.upiLabel}>Pay via UPI ID:</Text>
            <Text style={styles.upiValue}>{settings.upiId}</Text>
          </View>
        </View>
      </ScrollView>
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
  shopName: { fontSize: 18, fontWeight: '800', color: '#1E3A8A' },
  periodText: { fontSize: 13, color: '#64748B', marginTop: 4 },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 12 },
  customerName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  customerMeta: { fontSize: 13, color: '#64748B', marginTop: 2 },
  shareButtons: { flexDirection: 'row', gap: 10 },
  shareBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  pdfBtn: { backgroundColor: '#2563EB' },
  waBtn: { backgroundColor: '#059669' },
  shareBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  itemRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  itemDate: { fontSize: 12, color: '#64748B' },
  itemName: { fontSize: 14, fontWeight: '600', color: '#0F172A', marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  totalLabel: { fontSize: 13, color: '#64748B' },
  totalValue: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  grandTotalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 12, marginTop: 8, borderTopWidth: 2, borderTopColor: '#2563EB',
  },
  grandTotalLabel: { fontSize: 16, fontWeight: '800', color: '#1E3A8A' },
  grandTotalValue: { fontSize: 20, fontWeight: '800', color: '#1E3A8A' },
  upiBox: {
    marginTop: 14, backgroundColor: '#EFF6FF', borderRadius: 8, padding: 12,
    alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE',
  },
  upiLabel: { fontSize: 12, color: '#1E40AF', fontWeight: '600' },
  upiValue: { fontSize: 16, color: '#1E40AF', fontWeight: '800', marginTop: 2 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
