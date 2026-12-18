import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../../../src/components/ActionIcon';
import { OwnerAbsenceSheet } from '../../../src/components/OwnerAbsenceSheet';
import { today, formatDate } from '../../../src/domain/dates';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useDeleteHoliday, useHolidays } from '../../../src/hooks/useHolidays';
import { useTranslation } from '../../../src/i18n';

export default function CustomerHolidaysScreen() {
  const { t } = useTranslation();
  const customers = useCustomers();
  const holidays = useHolidays();
  const removeHoliday = useDeleteHoliday();
  const [adding, setAdding] = useState(false);
  const [history, setHistory] = useState(false);
  const date = today();
  const names = new Map(customers.data?.map((customer) => [customer.id, customer.name]));
  const entries = (holidays.data ?? []).filter((holiday) => history || holiday.endDate >= date)
    .sort((a, b) => history ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate));
  const loading = customers.isLoading || holidays.isLoading;
  const failed = customers.isError || holidays.isError;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(owner)/dashboard')}>
          <Text style={styles.link}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, styles.grow]}>{t('customer_holidays')}</Text>
        <IconButton name="add" label={t('add_customer_holiday')} onPress={() => setAdding(true)}
          prominent disabled={!customers.data?.length} />
      </View>
      <View style={styles.filters}>
        {([false, true] as const).map((all) => (
          <Pressable key={String(all)} accessibilityRole="button" accessibilityState={{ selected: history === all }}
            style={[styles.filter, history === all && styles.selected]} onPress={() => setHistory(all)}>
            <Text style={styles.link}>{t(all ? 'absence_all' : 'absence_current_upcoming')}</Text>
          </Pressable>
        ))}
      </View>
      {loading ? <ActivityIndicator style={styles.message} color="#2563EB" /> : failed ? (
        <Pressable accessibilityRole="button" style={styles.message} onPress={() => void Promise.all([holidays.refetch(), customers.refetch()])}>
          <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : (
        <FlatList data={entries} keyExtractor={(holiday) => holiday.id} contentContainerStyle={styles.list}
          refreshing={holidays.isRefetching} onRefresh={() => void holidays.refetch()}
          ListEmptyComponent={<Text style={styles.message}>{t('no_customer_holidays')}</Text>}
          renderItem={({ item }) => {
            const name = names.get(item.customerId) ?? item.customerId;
            const status = item.endDate < date ? 'absence_past' : item.startDate > date ? 'absence_upcoming' : 'absence_current';
            return (
              <View style={styles.card}>
                <View style={styles.grow}>
                  <Text style={styles.name}>{name}</Text>
                  <Text style={styles.meta}>{formatDate(item.startDate)} – {formatDate(item.endDate)}</Text>
                  <Text style={styles.link}>{t(status)}</Text>
                  {!!item.note && <Text style={styles.meta}>{item.note}</Text>}
                </View>
                <IconButton name="delete" tone="danger" label={`${t('delete')} · ${name}`} disabled={removeHoliday.isPending}
                  onPress={() => Alert.alert(t('delete_customer_holiday'), name, [
                    { text: t('cancel'), style: 'cancel' },
                    { text: t('delete'), style: 'destructive', onPress: () => removeHoliday.mutate(item.id, {
                      onError: (error) => Alert.alert(t('error'), error.message),
                    }) },
                  ])} />
              </View>
            );
          }} />
      )}
      {adding && <OwnerAbsenceSheet kind="customer" customers={customers.data ?? []} onClose={() => setAdding(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderBottomWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  back: { width: 44, height: 48, justifyContent: 'center', alignItems: 'center' },
  title: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  grow: { flex: 1 },
  filters: { flexDirection: 'row', gap: 8, padding: 12 },
  filter: { flex: 1, minHeight: 44, borderRadius: 8, backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center', padding: 5 },
  selected: { backgroundColor: '#DBEAFE' },
  list: { paddingHorizontal: 12, gap: 8 },
  card: { padding: 12, gap: 8, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center' },
  name: { color: '#0F172A', fontSize: 15, fontWeight: '700' },
  meta: { color: '#475569', fontSize: 13, marginTop: 3 },
  link: { color: '#1D4ED8', fontWeight: '700', marginTop: 3 },
  message: { alignSelf: 'center', margin: 20, color: '#475569' },
});
