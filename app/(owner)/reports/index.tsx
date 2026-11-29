import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useDashboard } from '../../../src/hooks/useDashboard';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useAgents } from '../../../src/hooks/useAgents';
import { useProducts } from '../../../src/hooks/useProducts';
import { useAllPayments } from '../../../src/hooks/usePayments';
import { useBills } from '../../../src/hooks/useBills';
import { today, formatDate } from '../../../src/domain/dates';
import { formatINR } from '../../../src/domain/money';
import { exportCsvFile } from '../../../src/utils/csv';
import { useTranslation } from '../../../src/i18n';

export default function OwnerReportsScreen() {
  const { t, language } = useTranslation();
  const currentDate = today();

  const { data: stats, isLoading: statsLoading } = useDashboard(currentDate);
  const { data: customers = [] } = useCustomers();
  const { data: agents = [] } = useAgents();
  const { data: products = [] } = useProducts();
  const { data: payments = [] } = useAllPayments();
  const { data: bills = [] } = useBills();

  const [exporting, setExporting] = useState(false);

  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  async function handleExportDeliveriesCsv() {
    try {
      setExporting(true);
      let csv = 'Product ID,Product Name,Quantity,Unit\n';
      if (stats?.productTotals) {
        for (const [prodId, qty] of Object.entries(stats.productTotals)) {
          const p = productMap.get(prodId);
          csv += `"${prodId}","${p?.nameEn ?? prodId}",${qty},"${p?.unit ?? ''}"\n`;
        }
      }
      await exportCsvFile(`daily_deliveries_${currentDate}.csv`, csv);
    } catch (e: any) {
      Alert.alert('Export Error', e.message);
    } finally {
      setExporting(false);
    }
  }

  async function handleExportOutstandingCsv() {
    try {
      setExporting(true);
      let csv = 'Customer ID,Customer Name,Phone,Address,Agent\n';
      customers
        .filter((c) => c.status === 'active')
        .forEach((c) => {
          csv += `"${c.id}","${c.name}","${c.phone}","${c.address}","${agentMap.get(c.agentId)?.name ?? c.agentId}"\n`;
        });
      await exportCsvFile(`customers_list_${currentDate}.csv`, csv);
    } catch (e: any) {
      Alert.alert('Export Error', e.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('reports_title')}</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Daily Summary Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>📊 {t('report_daily')} ({formatDate(currentDate)})</Text>
          <View style={styles.kpiRow}>
            <View style={styles.kpiItem}>
              <Text style={styles.kpiLabel}>Total Orders</Text>
              <Text style={styles.kpiValue}>{stats?.totalOrders ?? 0}</Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={styles.kpiLabel}>Delivered</Text>
              <Text style={[styles.kpiValue, { color: '#10B981' }]}>{stats?.deliveredOrders ?? 0}</Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={styles.kpiLabel}>Cash Today</Text>
              <Text style={[styles.kpiValue, { color: '#047857' }]}>{formatINR(stats?.cashCollectedPaise ?? 0)}</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.exportBtn} onPress={handleExportDeliveriesCsv} disabled={exporting}>
            <Text style={styles.exportBtnText}>📥 Export Today's Products (CSV)</Text>
          </TouchableOpacity>
        </View>

        {/* Outstanding Dues Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>⏳ {t('report_outstanding')}</Text>
          <Text style={styles.outstandingAmount}>
            {formatINR(stats?.totalOutstandingPaise ?? 0)}
          </Text>
          <Text style={styles.subText}>Across {customers.filter((c) => c.status === 'active').length} active customers</Text>

          <TouchableOpacity style={[styles.exportBtn, { marginTop: 12 }]} onPress={handleExportOutstandingCsv} disabled={exporting}>
            <Text style={styles.exportBtnText}>📥 Export Customer Ledger (CSV)</Text>
          </TouchableOpacity>
        </View>

        {/* Agent Delivery Counts */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🛵 {t('report_agent')}</Text>
          {stats?.perAgent.map((ag) => {
            const agent = agentMap.get(ag.agentId);
            return (
              <View key={ag.agentId} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{agent?.name ?? ag.agentId}</Text>
                  <Text style={styles.rowSub}>📍 {agent?.area}</Text>
                </View>
                <Text style={styles.rowStat}>
                  {ag.delivered} / {ag.total} delivered
                </Text>
              </View>
            );
          })}
        </View>

        {/* Product Breakdown */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🥛 {t('report_product')}</Text>
          {stats?.productTotals &&
            Object.entries(stats.productTotals).map(([pId, qty]) => {
              const p = productMap.get(pId);
              const name = language === 'hi' ? p?.nameHi : p?.nameEn;
              return (
                <View key={pId} style={styles.row}>
                  <Text style={styles.rowTitle}>{name ?? pId}</Text>
                  <Text style={styles.rowStat}>
                    {qty} {p?.unit}
                  </Text>
                </View>
              );
            })}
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
  title: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  scroll: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  kpiItem: {
    flex: 1, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10,
    alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  kpiValue: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  exportBtn: {
    backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE',
    borderRadius: 10, paddingVertical: 12, alignItems: 'center',
  },
  exportBtnText: { fontSize: 13, fontWeight: '700', color: '#1E40AF' },
  outstandingAmount: { fontSize: 26, fontWeight: '800', color: '#DC2626' },
  subText: { fontSize: 13, color: '#64748B', marginTop: 4 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  rowSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  rowStat: { fontSize: 14, fontWeight: '700', color: '#2563EB' },
});
