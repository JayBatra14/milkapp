import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../../../src/components/ActionIcon';
import { buildAgentBillSummary } from '../../../src/domain/agentBillSummary';
import { endOfMonth, formatDate, formatMonthYear, nextMonthStart, prevMonthStart, startOfMonth, today } from '../../../src/domain/dates';
import { formatINR } from '../../../src/domain/money';
import { useAgents } from '../../../src/hooks/useAgents';
import { useBills, useGenerateAllBills } from '../../../src/hooks/useBills';
import { useCustomers } from '../../../src/hooks/useCustomers';
import { useAllPayments } from '../../../src/hooks/usePayments';
import { useSettings } from '../../../src/hooks/useSettings';
import { useTranslation } from '../../../src/i18n';
import { agentBillStatusKeys, renderAgentBillSummaryHtml } from '../../../src/utils/agentBillSummaryHtml';
import { sharePdfDocument } from '../../../src/utils/pdf';

export default function AgentBillSummaryScreen() {
  const { t, text } = useTranslation();
  const params = useLocalSearchParams<{ month?: string }>();
  const currentDate = today();
  const currentMonth = startOfMonth(currentDate);
  const [month, setMonth] = useState(() => {
    if (!params.month || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(params.month)) return currentMonth;
    return params.month >= currentMonth ? currentMonth : startOfMonth(params.month);
  });
  const [agentId, setAgentId] = useState<string>();
  const [sharing, setSharing] = useState(false);
  const busy = useRef(false);
  const agents = useAgents();
  const customers = useCustomers();
  const bills = useBills();
  const payments = useAllPayments();
  const settings = useSettings();
  const generate = useGenerateAllBills();
  const queries = [agents, customers, bills, payments, settings];
  const cutoff = month === currentMonth ? currentDate : endOfMonth(month);
  const assignedIds = new Set(customers.data?.map((customer) => customer.agentId));
  const choices = (agents.data ?? []).filter((agent) => assignedIds.has(agent.id) || (agent.isActive && !agent.isArchived));
  const agent = choices.find((choice) => choice.id === agentId) ?? choices[0];
  const summary = agent && customers.data && bills.data && payments.data
    ? buildAgentBillSummary(agent.id, cutoff, customers.data, bills.data, payments.data) : undefined;
  const billedThisMonth = new Set(bills.data?.filter((bill) => bill.periodStart === month).map((bill) => bill.customerId));
  const missing = summary?.rows.filter(({ customer }) => customer.status === 'active' && !billedThisMonth.has(customer.id)) ?? [];

  function generateMissing() {
    if (!agent || !missing.length || generate.isPending) return;
    Alert.alert(t('generate_agent_bills'), `${agent.name} · ${formatMonthYear(month)} · ${missing.length}`, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('generate_bill'), onPress: () => generate.mutate({
        monthDate: month, customerIds: missing.map(({ customer }) => customer.id),
      }, { onError: (error) => Alert.alert(t('error'), error.message) }) },
    ]);
  }

  async function share() {
    if (busy.current || !summary || !agent || !settings.data) return;
    busy.current = true;
    setSharing(true);
    try {
      const html = renderAgentBillSummaryHtml(summary, settings.data, agent.name, cutoff, t);
      await sharePdfDocument(html, t('invoice_select_whatsapp'), {
        invoice_sharing_unavailable: t('invoice_sharing_unavailable'),
        invoice_pdf_failed: t('invoice_pdf_failed'),
      });
    } catch (error) {
      Alert.alert(t('error'), error instanceof Error ? error.message : t('retry'));
    } finally {
      busy.current = false;
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} style={styles.control}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(owner)/billing')}><Text style={styles.link}>‹</Text></Pressable>
        <Text accessibilityRole="header" style={[styles.title, styles.grow]}>{t('agent_bill_summary')}</Text>
        {sharing && <ActivityIndicator color="#145C62" />}
        <IconButton name="whatsapp" tone="whatsapp" label={t('invoice_share_whatsapp')}
          disabled={!settings.data || !summary?.rows.length || sharing || generate.isPending} onPress={() => void share()} />
      </View>
      {queries.some((query) => query.isLoading) ? <ActivityIndicator style={styles.message} color="#2563EB" /> :
        queries.some((query) => query.isError && !query.data) ? (
          <Pressable accessibilityRole="button" style={styles.message} onPress={() => void Promise.all(queries.filter((query) => query.isError).map((query) => query.refetch()))}>
            <Text style={styles.link}>{t('error')} · {t('retry')}</Text>
          </Pressable>
        ) : (
          <FlatList data={summary?.rows ?? []} keyExtractor={(row) => row.customer.id} contentContainerStyle={styles.list}
            ListHeaderComponent={(
              <View style={styles.controls}>
                <View style={styles.row}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('previous_month')} style={styles.control}
                    disabled={generate.isPending} onPress={() => setMonth(prevMonthStart(month))}><Text style={styles.link}>‹</Text></Pressable>
                  <Text style={styles.name}>{formatMonthYear(month)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('next_month')} style={styles.control}
                    disabled={month >= currentMonth || generate.isPending} onPress={() => setMonth(nextMonthStart(month))}>
                    <Text style={month >= currentMonth ? styles.meta : styles.link}>›</Text>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.agents}>
                  {choices.map((choice) => (
                    <Pressable key={choice.id} accessibilityRole="button" accessibilityState={{ selected: agent?.id === choice.id }}
                      disabled={generate.isPending} style={[styles.chip, agent?.id === choice.id && styles.chipSelected]}
                      onPress={() => setAgentId(choice.id)}><Text style={styles.link}>{text(choice.name, choice.nameHi)}</Text></Pressable>
                  ))}
                </ScrollView>
                <Text style={styles.meta}>{t('summary_as_of')} {formatDate(cutoff)}</Text>
                {summary && (
                  <View style={styles.total}>
                    <Text style={styles.name}>{t('summary_bills')} · {summary.count}</Text>
                    <Text style={styles.name}>{t('bill_total')} · {formatINR(summary.pendingPaise)}</Text>
                  </View>
                )}
                {missing.length > 0 && (
                  <Pressable accessibilityRole="button" style={styles.generate} disabled={generate.isPending} onPress={generateMissing}>
                    {generate.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.generateText}>{t('generate_agent_bills')} ({missing.length})</Text>}
                  </Pressable>
                )}
              </View>
            )}
            ListEmptyComponent={<Text style={styles.message}>{t('empty_state')}</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={[styles.name, styles.grow]}>{text(item.customer.name)}</Text>
                  <Text style={styles.name}>{item.bill ? formatINR(item.pendingPaise) : '-'}</Text>
                </View>
                <Text style={styles.meta}>{t(agentBillStatusKeys[item.status])}</Text>
                {item.bill && (
                  <Text style={styles.meta}>{formatMonthYear(item.bill.periodStart)} · {item.bill.id} · {t('invoice_delivery_days')} {item.days}</Text>
                )}
                {item.lastPayment && <Text style={styles.meta}>{t('last_payment')} · {formatDate(item.lastPayment)}</Text>}
              </View>
            )}
          />
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  control: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  link: { color: '#1D4ED8', fontWeight: '700' },
  grow: { flex: 1 },
  message: { margin: 15, alignSelf: 'center', color: '#475569' },
  list: { padding: 12, gap: 8 },
  controls: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  agents: { gap: 7 },
  chip: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, borderRadius: 20 },
  chipSelected: { backgroundColor: '#DBEAFE', borderColor: '#60A5FA' },
  name: { color: '#0F172A', fontWeight: '700', fontSize: 15 },
  meta: { color: '#475569', fontSize: 13 },
  total: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', padding: 10, backgroundColor: '#E4EFEF', borderRadius: 8 },
  generate: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1D4ED8', borderRadius: 8 },
  generateText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', padding: 10, gap: 4, borderRadius: 8 },
});
