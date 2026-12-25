import React from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useNotifications, useMarkNotifRead, useMarkAllNotifsRead } from '../../../src/hooks/useNotifications';
import { toISTDateString } from '../../../src/domain/dates';
import type { AppNotification } from '../../../src/domain/types';
import { useTranslation } from '../../../src/i18n';

export default function OwnerNotificationsScreen() {
  const { t, text, language, dateLabel } = useTranslation();
  const { data: notifications = [], isLoading } = useNotifications();
  const { mutate: markRead } = useMarkNotifRead();
  const { mutate: markAllRead } = useMarkAllNotifsRead();

  function notificationBody(item: AppNotification) {
    if (language !== 'hi') return item.body;
    const [name, detail, shift] = item.body.split(' · ');
    if (item.type === 'delivery_not_delivered' && detail && (shift === 'morning' || shift === 'evening') &&
      /^\d{4}-\d{2}-\d{2}$/.test(detail)) {
      return `${text(name)} · ${dateLabel(detail)} · ${t(`shift_${shift}`)}`;
    }
    const dates = detail?.match(/^(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})$/);
    if (item.type === 'leave_request' && dates) {
      return t('notification_leave_dates', { name: text(name), start: dateLabel(dates[1]), end: dateLabel(dates[2]) });
    }
    const absent = item.body.match(/^(.+) was not home on (\d{4}-\d{2}-\d{2})\.$/);
    if (item.type === 'delivery_not_delivered' && absent) {
      return t('notification_customer_absent', { name: text(absent[1]), date: dateLabel(absent[2]) });
    }
    const request = item.body.match(/^(.+) requested leave\.$/);
    if (item.type === 'leave_request' && request) return t('notification_agent_requested', { name: text(request[1]) });
    return item.body;
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={{ width: 60 }}>
          <Text style={styles.backBtnText}>← {t('back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('notifications_title')}</Text>
        <TouchableOpacity onPress={() => markAllRead()}>
          <Text style={styles.markAllText}>{t('mark_all_read')}</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, !item.isRead && styles.cardUnread]}
              activeOpacity={0.8}
              onPress={() => markRead(item.id)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.notifTitle}>
                  {!item.isRead ? '🔵 ' : ''}{t(`notification_${item.type}`)}
                </Text>
                <Text style={styles.notifDate}>
                  {dateLabel(toISTDateString(new Date(item.createdAt)))}
                </Text>
              </View>
              <Text style={styles.notifBody}>{notificationBody(item)}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{t('notification_empty')}</Text>
          }
        />
      )}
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
  markAllText: { fontSize: 12, color: '#2563EB', fontWeight: '600' },
  list: { padding: 16, gap: 10 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  cardUnread: { borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notifTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  notifDate: { fontSize: 11, color: '#64748B' },
  notifBody: { fontSize: 13, color: '#334155', marginTop: 4, lineHeight: 18 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 30, fontSize: 14 },
});
