import { Pressable, StyleSheet, Text, View } from 'react-native';
import { nextMonthStart, prevMonthStart, startOfMonth, today } from '../domain/dates';
import type { DateString } from '../domain/types';
import { useTranslation } from '../i18n';

export function MonthNavigator({ month, onChange }: { month: DateString; onChange: (month: DateString) => void }) {
  const { t, monthLabel } = useTranslation();
  const latest = month >= startOfMonth(today());
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.button}
        onPress={() => onChange(prevMonthStart(month))}><Text style={styles.arrow}>‹</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.month}>{monthLabel(month)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.button}
        disabled={latest} onPress={() => onChange(nextMonthStart(month))}>
        <Text style={[styles.arrow, latest && styles.disabled]}>›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  button: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF', borderRadius: 8 },
  month: { flex: 1, color: '#0F172A', fontWeight: '700', textAlign: 'center' },
  arrow: { color: '#1D4ED8', fontSize: 24 },
  disabled: { color: '#94A3B8' },
});
