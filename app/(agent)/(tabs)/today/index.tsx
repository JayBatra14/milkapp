import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '../../../../src/store/authStore';
import { useOrdersByAgent } from '../../../../src/hooks/useOrders';
import { useCustomers } from '../../../../src/hooks/useCustomers';
import { useProducts } from '../../../../src/hooks/useProducts';
import { today, formatDate } from '../../../../src/domain/dates';
import { openDialer, openMapAddress } from '../../../../src/utils/whatsapp';
import { Order, Shift } from '../../../../src/domain/types';
import { useTranslation } from '../../../../src/i18n';

export default function AgentTodayScreen() {
  const { t, language } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const agentId = user?.agentId ?? 'agent-1';
  const currentDate = today();

  const [activeShift, setActiveShift] = useState<Shift>('morning');

  const { data: orders = [], isLoading: ordersLoading, refetch, isRefetching } = useOrdersByAgent(agentId, currentDate);
  const { data: customers = [] } = useCustomers();
  const { data: products = [] } = useProducts();

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  // Orders for current agent and substitute assignment
  const totalOrders = orders.length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const progressPercent = totalOrders > 0 ? (deliveredCount / totalOrders) * 100 : 0;

  const filteredOrders = orders.filter((o) => o.shift === activeShift);

  function getStatusBadge(status: Order['status']) {
    switch (status) {
      case 'delivered':
        return { text: t('status_delivered'), bg: '#D1FAE5', color: '#065F46' };
      case 'not_delivered':
        return { text: t('status_not_delivered'), bg: '#FEE2E2', color: '#991B1B' };
      default:
        return { text: t('status_pending'), bg: '#FEF3C7', color: '#92400E' };
    }
  }

  function renderOrderItem({ item }: { item: Order }) {
    const cust = customerMap.get(item.customerId);
    const badge = getStatusBadge(item.status);

    const itemsSummary = item.items
      .map((it) => {
        const p = productMap.get(it.productId);
        const name = language === 'hi' ? p?.nameHi : p?.nameEn;
        return `${it.quantity} ${p?.unit ?? ''} ${name ?? it.productId}`;
      })
      .join(', ');

    return (
      <View style={[styles.card, item.status === 'delivered' && styles.cardDelivered]}>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.8}
          onPress={() => router.push({ pathname: '/(agent)/today/[orderId]', params: { orderId: item.id } })}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{cust?.name ?? 'Customer'}</Text>
              <Text style={styles.address}>
                📍 {cust?.address} {cust?.landmark ? `(${cust.landmark})` : ''}
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.badgeText, { color: badge.color }]}>{badge.text}</Text>
            </View>
          </View>

          <View style={styles.itemsBox}>
            <Text style={styles.itemsText} numberOfLines={2}>
              📦 {itemsSummary}
            </Text>
            {item.cashCollectedPaise ? (
              <Text style={styles.cashCollectedText}>
                💵 Cash collected: Rs {(item.cashCollectedPaise / 100).toFixed(0)}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => {
              if (cust?.phone) openDialer(cust.phone);
            }}
          >
            <Text style={styles.actionBtnText}>📞 {t('call_customer')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.mapBtn]}
            onPress={() => {
              if (cust?.address) openMapAddress(cust.address, cust.landmark);
            }}
          >
            <Text style={styles.actionBtnText}>🗺️ {t('open_maps')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{t('today_title')}</Text>
          <Text style={styles.headerDate}>{formatDate(currentDate)} • {user?.name}</Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressLabelRow}>
          <Text style={styles.progressText}>
            {t('progress', { delivered: deliveredCount, total: totalOrders })}
          </Text>
          <Text style={styles.progressPercent}>{Math.round(progressPercent)}%</Text>
        </View>
        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {/* Shift Toggle */}
      <View style={styles.shiftSelector}>
        <TouchableOpacity
          style={[styles.shiftBtn, activeShift === 'morning' && styles.shiftBtnActive]}
          onPress={() => setActiveShift('morning')}
        >
          <Text style={[styles.shiftBtnText, activeShift === 'morning' && styles.shiftBtnTextActive]}>
            🌅 {t('shift_morning')} ({orders.filter((o) => o.shift === 'morning').length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.shiftBtn, activeShift === 'evening' && styles.shiftBtnActive]}
          onPress={() => setActiveShift('evening')}
        >
          <Text style={[styles.shiftBtnText, activeShift === 'evening' && styles.shiftBtnTextActive]}>
            🌇 {t('shift_evening')} ({orders.filter((o) => o.shift === 'evening').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Order List */}
      {ordersLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 48, marginBottom: 12 }}>🎉</Text>
              <Text style={styles.emptyText}>{t('empty_state')}</Text>
              <Text style={styles.emptySubText}>No deliveries scheduled for this shift.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  headerDate: { fontSize: 14, color: '#64748B', marginTop: 2 },
  progressContainer: { paddingHorizontal: 20, marginVertical: 8 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  progressPercent: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
  progressBarTrack: { height: 8, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
  shiftSelector: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 10, gap: 10 },
  shiftBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#E2E8F0', alignItems: 'center' },
  shiftBtnActive: { backgroundColor: '#2563EB' },
  shiftBtnText: { fontSize: 14, fontWeight: '600', color: '#475569' },
  shiftBtnTextActive: { color: '#FFFFFF' },
  list: { padding: 20, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: '#E2E8F0',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardDelivered: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  customerName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  address: { fontSize: 13, color: '#64748B', marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  itemsBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  itemsText: { fontSize: 14, color: '#1E293B', fontWeight: '500' },
  cashCollectedText: { fontSize: 13, color: '#059669', fontWeight: '600', marginTop: 4 },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actionBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 8,
    backgroundColor: '#EFF6FF', alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE',
  },
  mapBtn: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: '#1E40AF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySubText: { fontSize: 13, color: '#64748B', marginTop: 4 },
});
