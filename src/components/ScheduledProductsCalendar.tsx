import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { formatDate, today } from '../domain/dates';
import { summarizeDeliveries } from '../domain/deliveries';
import type { Product } from '../domain/types';
import { useScheduledOrders } from '../hooks/useOrders';
import { useTranslation } from '../i18n';

const quantities = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });

export function ScheduledProductsCalendar({ products }: { products: ReadonlyMap<string, Product> }) {
  const { t, language } = useTranslation();
  const [date, setDate] = useState(today);
  const schedule = useScheduledOrders(date);
  const { quantities: productTotals } = summarizeDeliveries(schedule.data ?? []);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('scheduled_products')}</Text>
      <Calendar
        onDayPress={(day) => setDate(day.dateString)}
        markedDates={{ [date]: { selected: true } }}
        hideExtraDays
        theme={{ selectedDayBackgroundColor: '#2563EB', todayTextColor: '#2563EB', arrowColor: '#2563EB' }}
      />
      <View style={styles.heading}>
        <Text style={styles.date}>{formatDate(date)}</Text>
        {date > today() && <Text style={styles.forecast}>{t('schedule_forecast')}</Text>}
      </View>
      {schedule.isPending ? <ActivityIndicator color="#2563EB" /> : schedule.isError && !schedule.data ? (
        <Pressable accessibilityRole="button" onPress={() => void schedule.refetch()}>
          <Text style={styles.forecast}>{t('error')} · {t('retry')}</Text>
        </Pressable>
      ) : !productTotals.size ? <Text style={styles.empty}>{t('nothing_scheduled_on_date')}</Text> :
        [...productTotals].map(([id, quantity]) => {
          const product = products.get(id);
          const name = language === 'hi' ? product?.nameHi : product?.nameEn;
          return (
            <View style={styles.row} key={id}>
              <Text style={styles.product}>{name ?? id}</Text>
              <Text style={styles.date}>{quantities.format(quantity.pending + quantity.delivered)}{product ? ` ${t(`unit_${product.unit}`)}` : ''}</Text>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 14, gap: 8, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  title: { fontSize: 16, color: '#0F172A', fontWeight: '800' },
  heading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingTop: 6 },
  date: { fontSize: 14, color: '#0F172A', fontWeight: '700' },
  forecast: { fontSize: 13, color: '#1E40AF', fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 7, borderTopWidth: 1, borderColor: '#E2E8F0' },
  product: { flex: 1, color: '#334155', fontSize: 14 },
  empty: { color: '#475569', paddingVertical: 8 },
});
