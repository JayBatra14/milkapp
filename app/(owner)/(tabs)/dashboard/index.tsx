import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { DashboardBottleCard } from '../../../../src/components/DashboardBottleCard';
import { ScheduledProductsCalendar } from '../../../../src/components/ScheduledProductsCalendar';
import { AgentDeliveries } from '../../../../src/components/AgentDeliveries';
import { ActionIcon } from '../../../../src/components/ActionIcon';
import { bottleTrackingEnabled } from '../../../../src/hooks/useBottles';
import { useDashboard } from '../../../../src/hooks/useDashboard';
import { useAgents } from '../../../../src/hooks/useAgents';
import { useProducts } from '../../../../src/hooks/useProducts';
import { useLeaves } from '../../../../src/hooks/useLeaves';
import { useHolidays } from '../../../../src/hooks/useHolidays';
import { useNotifications } from '../../../../src/hooks/useNotifications';
import { today, formatDate } from '../../../../src/domain/dates';
import { formatINR } from '../../../../src/domain/money';
import { useTranslation } from '../../../../src/i18n';

export default function OwnerDashboardScreen() {
  const { t } = useTranslation();
  const currentDate = today();

  const { data: stats, isLoading, refetch, isRefetching } = useDashboard(currentDate);
  const { data: agents = [] } = useAgents();
  const { data: products = [] } = useProducts();
  const leaves = useLeaves();
  const holidays = useHolidays();
  const { data: notifications = [] } = useNotifications();

  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const approvedLeaves = (leaves.data ?? []).filter((leave) => leave.status === 'approved');
  const agentsAway = new Set(approvedLeaves.filter((leave) => leave.startDate <= currentDate && leave.endDate >= currentDate).map((leave) => leave.agentId)).size;
  const agentsUpcoming = new Set(approvedLeaves.filter((leave) => leave.startDate > currentDate).map((leave) => leave.agentId)).size;
  const customersAway = new Set((holidays.data ?? []).filter((holiday) => holiday.startDate <= currentDate && holiday.endDate >= currentDate).map((holiday) => holiday.customerId)).size;
  const customersUpcoming = new Set((holidays.data ?? []).filter((holiday) => holiday.startDate > currentDate).map((holiday) => holiday.customerId)).size;

  if (isLoading || !stats) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shree Dairy 🥛</Text>
          <Text style={styles.subtitle}>{formatDate(currentDate)} • Live Dashboard</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/(owner)/notifications' as any)}
          >
            <Text style={{ fontSize: 20 }}>🔔</Text>
            {unreadCount > 0 ? (
              <View style={styles.badgeCircle}>
                <Text style={styles.badgeCircleText}>{unreadCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching || leaves.isRefetching || holidays.isRefetching}
          onRefresh={() => void Promise.all([refetch(), leaves.refetch(), holidays.refetch()])} />}
      >
        {/* Quick Nav Row */}
        <View style={styles.quickNav}>
          <TouchableOpacity style={styles.quickBtn} onPress={() => router.push('/(owner)/agents' as any)}>
            <Text style={styles.quickBtnIcon}>🛵</Text>
            <Text style={styles.quickBtnText}>Agents</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickBtn} onPress={() => router.push('/(owner)/products' as any)}>
            <Text style={styles.quickBtnIcon}>🥛</Text>
            <Text style={styles.quickBtnText}>Products</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickBtn} onPress={() => router.push('/(owner)/payments' as any)}>
            <Text style={styles.quickBtnIcon}>💵</Text>
            <Text style={styles.quickBtnText}>Payments</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={[styles.quickBtn, styles.supplierQuickBtn]} onPress={() => router.push('/(owner)/suppliers')}>
            <View style={styles.quickActionIcon}><ActionIcon name="supplier" size={22} /></View>
            <Text style={styles.quickBtnText}>{t('suppliers_title')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickBtn} onPress={() => router.push('/(owner)/calendar' as any)}>
            <Text style={styles.quickBtnIcon}>📅</Text>
            <Text style={styles.quickBtnText}>Calendar</Text>
          </TouchableOpacity>
        </View>

        {/* 4 Delivery Counts Cards (Tappable) */}
        <Text style={styles.sectionTitle}>Today's Delivery Status</Text>
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            style={[styles.kpiCard, filterStatus === 'total' && styles.kpiCardSelected]}
            onPress={() => setFilterStatus(filterStatus === 'total' ? null : 'total')}
          >
            <Text style={styles.kpiLabel}>{t('total_deliveries')}</Text>
            <Text style={[styles.kpiValue, { color: '#2563EB' }]}>{stats.totalOrders}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, filterStatus === 'delivered' && styles.kpiCardSelected]}
            onPress={() => setFilterStatus(filterStatus === 'delivered' ? null : 'delivered')}
          >
            <Text style={styles.kpiLabel}>{t('delivered')}</Text>
            <Text style={[styles.kpiValue, { color: '#10B981' }]}>{stats.deliveredOrders}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, filterStatus === 'pending' && styles.kpiCardSelected]}
            onPress={() => setFilterStatus(filterStatus === 'pending' ? null : 'pending')}
          >
            <Text style={styles.kpiLabel}>{t('pending')}</Text>
            <Text style={[styles.kpiValue, { color: '#F59E0B' }]}>{stats.pendingOrders}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, filterStatus === 'not_delivered' && styles.kpiCardSelected]}
            onPress={() => setFilterStatus(filterStatus === 'not_delivered' ? null : 'not_delivered')}
          >
            <Text style={styles.kpiLabel}>{t('not_delivered')}</Text>
            <Text style={[styles.kpiValue, { color: '#EF4444' }]}>{stats.notDeliveredOrders}</Text>
          </TouchableOpacity>
        </View>

        {/* Financial Highlights */}
        <View style={styles.financeRow}>
          <View style={[styles.financeCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
            <Text style={[styles.financeLabel, { color: '#065F46' }]}>💵 {t('cash_today')}</Text>
            <Text style={[styles.financeValue, { color: '#047857' }]}>
              {formatINR(stats.cashCollectedPaise)}
            </Text>
          </View>
          <View style={[styles.financeCard, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
            <Text style={[styles.financeLabel, { color: '#991B1B' }]}>⏳ {t('total_outstanding')}</Text>
            <Text style={[styles.financeValue, { color: '#B91C1C' }]}>
              {formatINR(stats.totalOutstandingPaise)}
            </Text>
          </View>
        </View>

        {bottleTrackingEnabled && <DashboardBottleCard agents={agentMap} />}

        <View style={styles.alertRow}>
          <TouchableOpacity accessibilityRole="button" style={styles.alertCard} onPress={() => router.push('/(owner)/agent-leave')}>
            <Text style={styles.alertLabel}>{t('agent_leave_schedule')} ›</Text>
            {leaves.data ? (
              <>
                <Text style={styles.alertValue}>{t('absence_today_count', { count: agentsAway })}</Text>
                <Text style={styles.alertSub}>{t('absence_upcoming_count', { count: agentsUpcoming })}</Text>
              </>
            ) : <Text style={styles.alertSub}>{t(leaves.isError ? 'error' : 'loading')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={styles.alertCard} onPress={() => router.push('/(owner)/customer-holidays')}>
            <Text style={styles.alertLabel}>{t('customer_holidays')} ›</Text>
            {holidays.data ? (
              <>
                <Text style={styles.alertValue}>{t('absence_today_count', { count: customersAway })}</Text>
                <Text style={styles.alertSub}>{t('absence_upcoming_count', { count: customersUpcoming })}</Text>
              </>
            ) : <Text style={styles.alertSub}>{t(holidays.isError ? 'error' : 'loading')}</Text>}
          </TouchableOpacity>
        </View>

        {/* Progress per Agent */}
        <Text style={styles.sectionTitle}>Agent Progress Today</Text>
        <View style={styles.card}>
          {stats.perAgent.map((ag) => {
            const agent = agentMap.get(ag.agentId);
            const percent = ag.total > 0 ? Math.round((ag.delivered / ag.total) * 100) : 0;
            return (
              <View key={ag.agentId} style={styles.agentProgressRow}>
                <View style={styles.agentMeta}>
                  <Text style={styles.agentName}>{agent?.name ?? ag.agentId}</Text>
                  <Text style={styles.agentArea}>{agent?.area}</Text>
                </View>
                <View style={styles.agentBarBox}>
                  <View style={styles.progressBarTrack}>
                    <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
                  </View>
                  <Text style={styles.agentStatsText}>
                    {ag.delivered}/{ag.total} ({percent}%)
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <ScheduledProductsCalendar products={productMap} />
        <AgentDeliveries agents={agents} products={productMap} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  notifBtn: { padding: 6, position: 'relative' },
  badgeCircle: {
    position: 'absolute', top: 2, right: 2, backgroundColor: '#EF4444',
    width: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center',
  },
  badgeCircleText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  scroll: { padding: 16, gap: 14 },
  quickNav: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  quickBtn: {
    backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12,
    alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', minWidth: 64,
  },
  quickBtnIcon: { fontSize: 20, marginBottom: 2 },
  quickActionIcon: { height: 26, justifyContent: 'center', marginBottom: 2 },
  supplierQuickBtn: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  quickBtnText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginTop: 4 },
  kpiGrid: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center',
  },
  kpiCardSelected: { borderColor: '#2563EB', borderWidth: 2 },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  kpiValue: { fontSize: 22, fontWeight: '800' },
  financeRow: { flexDirection: 'row', gap: 10 },
  financeCard: { flex: 1, borderRadius: 12, padding: 14, borderWidth: 1 },
  financeLabel: { fontSize: 13, fontWeight: '700' },
  financeValue: { fontSize: 19, fontWeight: '800', marginTop: 4 },
  alertRow: { flexDirection: 'row', gap: 10 },
  alertCard: {
    flex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  alertLabel: { fontSize: 13, fontWeight: '600', color: '#475569' },
  alertValue: { fontSize: 20, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  alertSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  agentProgressRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  agentMeta: { width: 120 },
  agentName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  agentArea: { fontSize: 11, color: '#64748B', marginTop: 2 },
  agentBarBox: { flex: 1, marginLeft: 10 },
  progressBarTrack: { height: 7, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
  agentStatsText: { fontSize: 12, color: '#64748B', marginTop: 3, textAlign: 'right' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
