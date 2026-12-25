import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { IconButton } from '../../../../src/components/ActionIcon';
import { useAgents } from '../../../../src/hooks/useAgents';
import { useBills, useGenerateBill, useGenerateAllBills } from '../../../../src/hooks/useBills';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { useProducts } from '../../../../src/hooks/useProducts';
import { useSettings } from '../../../../src/hooks/useSettings';
import { useShareInvoice } from '../../../../src/hooks/useShareInvoice';
import { today, prevMonthStart, nextMonthStart } from '../../../../src/domain/dates';
import { formatINR } from '../../../../src/domain/money';
import { useTranslation } from '../../../../src/i18n';
import { buildInvoice } from '../../../../src/utils/invoice';

export default function OwnerBillingScreen() {
  const { t, language, text, monthLabel } = useTranslation();
  const [selectedMonth, setSelectedMonth] = useState(today());

  const { data: bills = [], isLoading: billsLoading } = useBills();
  const { data: customers = [] } = useCustomers();
  const { data: settings } = useSettings();
  const { data: products } = useProducts();
  const { data: agents = [] } = useAgents();
  const { share, sharingBillId } = useShareInvoice();
  const { mutate: generateBill, isPending: generatingSingle } = useGenerateBill();
  const { mutate: generateAll, isPending: generatingAll } = useGenerateAllBills();

  const monthBills = bills.filter(
    (b) => b.periodStart.slice(0, 7) === selectedMonth.slice(0, 7),
  );
  const billMap = new Map(monthBills.map((b) => [b.customerId, b]));
  const activeCustomers = customers.filter((c) => c.status === 'active');

  function handleGenerateSingle(customerId: string) {
    generateBill(
      { customerId, monthDate: selectedMonth },
      {
        onError: (error) => Alert.alert(t('billing_generation_error'), error.message),
        onSuccess: (savedBill) => {
          Alert.alert(t('billing_generated'), monthLabel(selectedMonth), [
            { text: t('view_bill'), onPress: () => router.push({ pathname: '/(owner)/billing/[billId]', params: { billId: savedBill.id } }) },
            { text: 'OK' },
          ]);
        },
      },
    );
  }

  function handleGenerateAll() {
    Alert.alert(
      t('generate_all_bills'),
      t('billing_generation_confirm', { count: activeCustomers.length, month: monthLabel(selectedMonth) }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('generate_all_bills'),
          onPress: () => {
            generateAll(
              { monthDate: selectedMonth },
              {
                onError: (error) => Alert.alert(t('billing_generation_error'), error.message),
                onSuccess: (res) => {
                  Alert.alert(t('billing_generated'), t('billing_generation_result', { count: res.length, month: monthLabel(selectedMonth) }));
                },
              },
            );
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t('billing_title')}</Text>
          <Text style={styles.subtitle}>{t('billing_subtitle')}</Text>
        </View>
        <TouchableOpacity
          style={styles.genAllBtn}
          onPress={handleGenerateAll}
          disabled={generatingAll}
        >
          {generatingAll ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.genAllBtnText}>⚡ {t('generate_all_bills')}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Month Selector Bar */}
      <View style={styles.monthSelector}>
        <TouchableOpacity
          style={styles.monthNavBtn}
          onPress={() => setSelectedMonth(prevMonthStart(selectedMonth))}
        >
          <Text style={styles.monthNavText}>‹ {t('previous_month')}</Text>
        </TouchableOpacity>
        <Text style={styles.monthDisplay}>{monthLabel(selectedMonth)}</Text>
        <TouchableOpacity
          style={styles.monthNavBtn}
          onPress={() => setSelectedMonth(nextMonthStart(selectedMonth))}
        >
          <Text style={styles.monthNavText}>{t('next_month')} ›</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity accessibilityRole="button" style={styles.agentSummaryLink}
        onPress={() => router.push({ pathname: '/(owner)/billing/agent-summary', params: { month: selectedMonth } })}>
        <Text style={styles.monthNavText}>{t('agent_bill_summary')} ›</Text>
      </TouchableOpacity>

      {/* Summary KPI Row */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>{t('billing_generated_count')}</Text>
          <Text style={styles.kpiValue}>
            {monthBills.length} / {activeCustomers.length}
          </Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>{t('billing_total_billed')}</Text>
          <Text style={[styles.kpiValue, { color: '#2563EB' }]}>
            {formatINR(monthBills.reduce((s, b) => s + b.subtotalPaise, 0))}
          </Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>{t('bill_total')}</Text>
          <Text style={[styles.kpiValue, { color: '#DC2626' }]}>
            {formatINR(monthBills.reduce((s, b) => s + b.totalDuePaise, 0))}
          </Text>
        </View>
      </View>

      {/* Customer List with Bill Status */}
      {billsLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={activeCustomers}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const bill = billMap.get(item.id);

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.custName}>{text(item.name)}</Text>
                    <Text style={styles.custPhone}>📞 {item.phone}</Text>
                  </View>
                  {bill ? (
                    <View
                      style={[
                        styles.statusBadge,
                        bill.status === 'paid' && { backgroundColor: '#D1FAE5' },
                        bill.status === 'partially_paid' && { backgroundColor: '#FEF3C7' },
                        bill.status === 'issued' && { backgroundColor: '#EFF6FF' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          bill.status === 'paid' && { color: '#065F46' },
                          bill.status === 'partially_paid' && { color: '#92400E' },
                          bill.status === 'issued' && { color: '#1E40AF' },
                        ]}
                      >
                        {t(`bill_status_${bill.status}`)}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.generateGroup}>
                      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${t('generate_bill')} · ${text(item.name)}`}
                        style={styles.generateSmall} onPress={() => handleGenerateSingle(item.id)} disabled={generatingSingle}>
                        <Text style={styles.generateBtnText}>{t('bill_generate_short')}</Text>
                      </TouchableOpacity>
                      <View style={[styles.statusBadge, { backgroundColor: '#F1F5F9' }]}>
                        <Text style={[styles.statusText, { color: '#64748B' }]}>{t('bill_not_generated')}</Text>
                      </View>
                    </View>
                  )}
                </View>

                {bill ? (
                  <View style={styles.billDetails}>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>{t('bill_subtotal')}</Text>
                      <Text style={styles.detailValue}>{formatINR(bill.subtotalPaise)}</Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>{t('bill_opening')}</Text>
                      <Text style={styles.detailValue}>{formatINR(bill.openingBalancePaise)}</Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>{t('bill_status_paid')}</Text>
                      <Text style={[styles.detailValue, { color: '#059669' }]}>
                        {formatINR(bill.paymentsDuringPeriodPaise)}
                      </Text>
                    </View>
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>{t('bill_total')}</Text>
                      <Text style={[styles.detailValue, { color: '#DC2626', fontWeight: '800' }]}>
                        {formatINR(bill.totalDuePaise)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {bill && (
                  <View style={styles.cardActions}>
                      <IconButton
                        name="view"
                        label={`${t('view_bill')} · ${text(item.name)}`}
                        onPress={() => router.push({ pathname: '/(owner)/billing/[billId]', params: { billId: bill.id } })}
                      />
                      <IconButton
                        name="whatsapp"
                        tone="whatsapp"
                        label={`${t('invoice_share_whatsapp')} · ${text(item.name)}`}
                        disabled={!settings || !products || !!sharingBillId}
                        onPress={() => {
                          if (!settings || !products) return;
                          const agent = agents.find((entry) => entry.id === item.agentId);
                          void share(buildInvoice({ bill, customer: item, settings, products, language,
                            agentName: text(agent?.name, agent?.nameHi) }));
                        }}
                      />
                      {sharingBillId === bill.id && <ActivityIndicator color="#145C62" />}
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.regenBtn]}
                        onPress={() => handleGenerateSingle(item.id)}
                        disabled={generatingSingle}
                      >
                        <Text style={styles.regenBtnText}>{t('billing_update')}</Text>
                      </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  genAllBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  genAllBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  monthSelector: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  monthNavBtn: { padding: 6 },
  monthNavText: { color: '#2563EB', fontWeight: '700', fontSize: 14 },
  monthDisplay: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  kpiRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  kpiBox: {
    flex: 1, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 10,
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center',
  },
  kpiLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  custName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  custPhone: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusText: { fontSize: 10, fontWeight: '800' },
  billDetails: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  detailItem: { alignItems: 'center' },
  detailLabel: { fontSize: 11, color: '#64748B' },
  detailValue: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  agentSummaryLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  generateGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  generateSmall: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#2563EB' },
  generateBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  regenBtn: { backgroundColor: '#F1F5F9', maxWidth: 80, marginLeft: 'auto' },
  regenBtnText: { color: '#475569', fontWeight: '600', fontSize: 13 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
