import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { summarizeCashFlow } from '../domain/cashFlow';
import { endOfMonth, startOfMonth } from '../domain/dates';
import { formatINR } from '../domain/money';
import type { DateString } from '../domain/types';
import { agentPayoutsEnabled, useAgentPayoutsPaidInRange } from '../hooks/useAgentPayouts';
import { useAllPayments } from '../hooks/usePayments';
import { suppliersEnabled, useSuppliers } from '../hooks/useSuppliers';
import { useTranslation } from '../i18n';
import { MonthNavigator } from './MonthNavigator';

export function DashboardCashFlow({ date }: { date: DateString }) {
  const { t } = useTranslation();
  const [selectedMonth, setMonth] = useState<DateString>();
  const month = selectedMonth ?? startOfMonth(date);
  const payments = useAllPayments();
  const payouts = useAgentPayoutsPaidInRange(month, date);
  const suppliers = useSuppliers();
  const spendingAvailable = agentPayoutsEnabled && suppliersEnabled;
  const queries = spendingAvailable ? [payments, payouts, suppliers] : [payments];
  const failed = queries.some((query) => query.isError && !query.data);
  const loading = queries.some((query) => !query.data);

  const daily = summarizeCashFlow(date, date, payments.data ?? [], payouts.data ?? [], suppliers.data?.transactions ?? []);
  const monthly = summarizeCashFlow(month, month === startOfMonth(date) ? date : endOfMonth(month),
    payments.data ?? [], payouts.data ?? [], suppliers.data?.transactions ?? []);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{t('cash_flow_title')}</Text>
      <Text style={styles.hint}>{t(spendingAvailable ? 'cash_flow_basis' : 'cash_flow_spending_unavailable')}</Text>
      {failed ? (
        <Pressable accessibilityRole="button" style={styles.retry} onPress={() => {
          void Promise.all(queries.map((query) => query.refetch()));
        }}><Text style={styles.retryText}>{t('error')} · {t('retry')}</Text></Pressable>
      ) : loading ? <ActivityIndicator color="#2563EB" /> : (
        <>
          <Text style={styles.title}>{t('tab_today')}</Text>
          <CashFlowTotals totals={daily} spendingAvailable={spendingAvailable} />
          <View style={styles.month}><MonthNavigator month={month} onChange={setMonth} /></View>
          <CashFlowTotals totals={monthly} spendingAvailable={spendingAvailable} />
        </>
      )}
    </View>
  );
}

function CashFlowTotals({ totals, spendingAvailable }: {
  totals: ReturnType<typeof summarizeCashFlow>; spendingAvailable: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {([
        ['cash_flow_received', totals.received, styles.received],
        ['cash_flow_spent', spendingAvailable ? totals.spent : undefined, styles.spent],
        ['cash_flow_profit', spendingAvailable ? totals.profit : undefined,
          totals.profit > 0 ? styles.positive : totals.profit < 0 ? styles.negative : undefined],
      ] as const).map(([label, value, tone]) => (
        <View key={label} style={[styles.metric, tone]}>
          <Text style={styles.label}>{t(label)}</Text>
          <Text style={[styles.amount, label === 'cash_flow_profit' &&
            (value === undefined ? undefined : value > 0 ? styles.green : value < 0 ? styles.red : undefined)]}>
            {value === undefined ? '—' : formatINR(value)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 9, padding: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14 },
  title: { color: '#0F172A', fontSize: 15, fontWeight: '800' },
  hint: { color: '#475569', fontSize: 12 },
  row: { flexDirection: 'row', gap: 6 },
  metric: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: 4, padding: 8, borderRadius: 8, backgroundColor: '#F1F5F9' },
  label: { color: '#334155', fontSize: 12, fontWeight: '700' },
  amount: { color: '#0F172A', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  received: { backgroundColor: '#EFF6FF' },
  spent: { backgroundColor: '#FFF7ED' },
  positive: { backgroundColor: '#ECFDF5' },
  negative: { backgroundColor: '#FEF2F2' },
  green: { color: '#047857' },
  red: { color: '#B91C1C' },
  month: { marginTop: 3, paddingTop: 9, borderTopWidth: 1, borderColor: '#E2E8F0' },
  retry: { minHeight: 44, justifyContent: 'center' },
  retryText: { color: '#1D4ED8', fontWeight: '700' },
});
