import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useAuthStore } from '../../../src/store/authStore';
import { useOrdersByCustomer } from '../../../src/hooks/useOrders';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { today, formatDate, startOfMonth, endOfMonth } from '../../../src/domain/dates';
import { useTranslation } from '../../../src/i18n';
import { Order } from '../../../src/domain/types';

export default function AgentCalendarScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const agentId = user?.agentId ?? 'agent-1';

  const [selectedDate, setSelectedDate] = useState(today());
  const [currentMonth, setCurrentMonth] = useState(today());

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);

  // We query orders for the month and filter by agent
  const { data: allOrders = [], isLoading } = useOrdersByCustomer('', monthStart, monthEnd);
  // Actually let's query via mock repo or store: orders where agentId === agentId
  // In our custom hooks, let's load all orders in the month range
  // We can filter the orders by agentId
  const agentMonthOrders = useMemo(
    () => allOrders.filter((o) => o.agentId === agentId),
    [allOrders, agentId],
  );

  // Marked dates map
  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};

    agentMonthOrders.forEach((o) => {
      if (!marks[o.date]) {
        marks[o.date] = { orders: [] };
      }
      marks[o.date].orders.push(o);
    });

    const result: Record<string, any> = {};
    for (const [date, val] of Object.entries(marks)) {
      const orders = val.orders as Order[];
      const hasPending = orders.some((o) => o.status === 'pending');
      const hasNotDelivered = orders.some((o) => o.status === 'not_delivered');
      const allDelivered = orders.every((o) => o.status === 'delivered');

      let dotColor = '#10B981'; // green
      if (hasNotDelivered) dotColor = '#EF4444'; // red
      else if (hasPending) dotColor = '#F59E0B'; // yellow

      result[date] = {
        marked: true,
        dotColor,
        selected: date === selectedDate,
        selectedColor: '#2563EB',
      };
    }

    if (!result[selectedDate]) {
      result[selectedDate] = { selected: true, selectedColor: '#2563EB' };
    }

    return result;
  }, [agentMonthOrders, selectedDate]);

  const selectedDateOrders = agentMonthOrders.filter((o) => o.date === selectedDate);
  const { data: customers = [] } = useCustomers();
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('calendar_title')}</Text>
        <Text style={styles.subtitle}>{t('tap_day')}</Text>
      </View>

      <Calendar
        current={currentMonth}
        onMonthChange={(m: any) => setCurrentMonth(m.dateString)}
        onDayPress={(day: any) => setSelectedDate(day.dateString)}
        markedDates={markedDates}
        theme={{
          todayTextColor: '#2563EB',
          selectedDayBackgroundColor: '#2563EB',
          selectedDayTextColor: '#FFFFFF',
          arrowColor: '#2563EB',
        }}
      />

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
          <Text style={styles.legendText}>{t('status_delivered')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.legendText}>{t('status_not_delivered')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
          <Text style={styles.legendText}>{t('status_pending')}</Text>
        </View>
      </View>

      <View style={styles.dayHeader}>
        <Text style={styles.dayTitle}>Orders on {formatDate(selectedDate)}</Text>
        <Text style={styles.dayCount}>{selectedDateOrders.length} orders</Text>
      </View>

      <FlatList
        data={selectedDateOrders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const cust = customerMap.get(item.customerId);
          return (
            <View style={styles.orderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.custName}>{cust?.name ?? 'Customer'}</Text>
                <Text style={styles.custAddress}>
                  {cust?.address} • <Text style={{ textTransform: 'capitalize' }}>{item.shift}</Text>
                </Text>
              </View>
              <Text
                style={[
                  styles.statusText,
                  item.status === 'delivered' && { color: '#059669' },
                  item.status === 'not_delivered' && { color: '#DC2626' },
                  item.status === 'pending' && { color: '#D97706' },
                ]}
              >
                {t(`status_${item.status}` as any)}
              </Text>
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No deliveries found on this date.</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  legend: {
    flexDirection: 'row', justifyContent: 'center', gap: 16,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: '#475569' },
  dayHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6,
  },
  dayTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  dayCount: { fontSize: 13, color: '#64748B' },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  orderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  custName: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  custAddress: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusText: { fontSize: 13, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 24, fontSize: 14 },
});
